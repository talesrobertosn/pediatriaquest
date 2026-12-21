import { avisarSeloFolha } from '../casca/Movel'
import { circuloPorRaios, recortarCinza } from '../nucleo/visao'
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type PointerEvent as RPE } from 'react'
import { ajustarCirculo, anguloEntreRetas, dist, inverter, sub, unit, vec, type Vec } from '../nucleo/geometria'
import { estadoDosPassos, proximoPasso } from './passos'
import { Areas } from './areas'
import { calibrarPorDicom, calibrarPorDistancia, calibrarPorEsfera, SEM_CALIBRACAO, NOME_METODO } from '../nucleo/calibracao'
import { carregarDicom } from './dicom'
import { CATALOGO, cupula as modeloCupula, haste as modeloHaste, tamanhoVizinho } from '../nucleo/implantes'
import {
  avaliar, contornoHasteImg, faceCupula, implanteForaDaImagem, planoVazio, textoForaDaImagem, sugerirCupula, sugerirHaste, trocarTamanhoHaste,
  type Avaliacao, type Lado, type Plano,
} from '../nucleo/plano'
import { bordaEsferaPx, FANTOMA, marcosDoFantoma, larguraPx, alturaPx } from '../nucleo/fantoma'
import { desfazer, iniciar, refazer, registrar, serializar, desserializar, type Historico } from '../nucleo/historico'
import { Relatorio } from './Relatorio'
import { aoCarregarSprite } from './sprites'
import { MenuAcoes } from './MenuAcoes'
import { desenhar, matrizVista, NOME_ESTILO, type Camada, type EstiloImplante, type Vista } from './desenho'
import { gerarImagemFantoma } from './imagemFantoma'
import { CASOS, CASO_PADRAO, type Caso } from './casos'
import { AVISO_AUTOMATICO, aplicarLeitura, detectorClassico, nivelConfianca, type ItemRelatorio } from '../nucleo/autoMarcos'

type IdPlano = 'A' | 'B' | 'C'
type Ferramenta =
  | 'mover' | 'esfera' | 'distancia' | 'lagrima' | 'cabeca' | 'trocanter' | 'eixo' | 'colo' | 'borda' | 'canal'

interface Imagem { fonte: CanvasImageSource; w: number; h: number; nome: string; fotografada: boolean; sintetica: boolean }

/**
 * As 12 etapas guiadas da ATQ, escritas para o R1: "como" diz o que fazer na tela, "oQue" explica o
 * termo e "porque" diz para que serve. Só reescreve o texto: nenhum alvo, faixa ou cálculo novo.
 */
const PASSOS: { titulo: string; dica: string; oQue?: string; porque?: string; ferramenta?: Ferramenta }[] = [
  { titulo: 'Importar radiografia', dica: 'Use o caso de exemplo, o fantoma sintético ou abra a sua radiografia (DICOM, JPEG, PNG ou WEBP). A imagem fica só neste aparelho; os dados do paciente no cabeçalho do DICOM não são lidos.',
    porque: 'Tudo o que vem depois é medido sobre esta imagem: ela precisa ser uma AP de bacia.' },
  { titulo: 'Lado operado', dica: 'Escolha o quadril que será operado em "Lado operado". Na AP padrão, o lado direito do paciente aparece à esquerda da tela (procure o R ou o D na imagem).',
    porque: 'O outro lado vira a referência: o plano tenta devolver ao operado o comprimento e o offset do lado sadio.' },
  { titulo: 'Calibrar', dica: 'Toque em pelo menos 6 pontos na borda da esfera de calibração e informe o diâmetro real dela. Sem esfera, use "Distância conhecida" ou o DICOM. A faixa acima da imagem mostra a escala (mm por pixel) e a confiança.', ferramenta: 'esfera',
    oQue: 'A radiografia aumenta o tamanho real. Calibrar é ensinar ao programa quantos milímetros vale cada pixel.',
    porque: 'Sem calibração os tamanhos de cúpula e haste e as distâncias em mm ficam errados; os ângulos não mudam.' },
  { titulo: 'Qualidade da incidência', dica: 'Olhe a imagem: os dois forames obturatórios devem ter tamanho parecido, o cóccix deve apontar para a sínfise e o trocânter menor deve aparecer pouco.',
    porque: 'Bacia girada ou fêmur rodado mudam o offset e o comprimento medidos. Se a incidência for ruim, desconfie dos números.' },
  { titulo: 'Referências anatômicas', dica: 'Marque nesta ordem, com a ferramenta de cada marco: as duas lágrimas, pelo menos 3 pontos na borda da cabeça femoral, o trocânter menor, 2 pontos no eixo do fêmur, o meio do colo e a borda lateral do teto. Os 8 pontos do canal só são precisos para o CFI e o Dorr.',
    oQue: 'A linha que une as lágrimas é a régua horizontal da bacia; o trocânter menor é o ponto fixo do fêmur para comparar comprimento.',
    porque: 'Todas as medidas da direita (offset, altura do centro, discrepância) saem destes pontos.' },
  { titulo: 'Medidas pré-operatórias', dica: 'Leia a tabela da direita comparando o lado operado com o outro: offset femoral, offset acetabular, altura do centro e discrepância. Passe o mouse ou toque numa sigla para ver o nome.',
    oQue: 'Offset femoral é a distância do centro da cabeça ao eixo do fêmur; offset acetabular, do centro da cabeça à lágrima. Discrepância é a diferença de comprimento entre os membros.',
    porque: 'É o "antes": o plano será julgado pelo quanto chega perto do lado sadio.' },
  { titulo: 'Componente acetabular', dica: 'Toque em "Posicionar cúpula e haste" (em Medidas › Implantes). Arraste o centro da cúpula até o centro de rotação, gire pela alça e troque o tamanho com − e + (ou [ e ]). Inclinação de referência 30–50°, sem garantia de estabilidade.',
    oQue: 'A cúpula é a "taça" metálica que vai no acetábulo. O tamanho é o diâmetro externo, em mm.',
    porque: 'A posição da cúpula define o novo centro de rotação do quadril; tamanho errado sobra ou falta osso.' },
  { titulo: 'Osteotomia e haste', dica: 'Escolha o tamanho da haste com − e + até ela preencher o canal. Ela entra alinhada ao eixo do fêmur; ↑ e ↓ afundam ou sobem 0,5 mm, Q e E giram. A linha vermelha é o corte do colo, medido a partir do trocânter menor.',
    oQue: 'A haste é a peça que entra no canal do fêmur. Antes dela, corta-se o colo femoral (osteotomia).',
    porque: 'A altura em que a haste assenta e o nível do corte mudam o comprimento final do membro.' },
  { titulo: 'Cabeça e colo', dica: 'Em Implantes, escolha o diâmetro da cabeça e o comprimento do colo (P, M, L, XL) e a haste Standard ou High offset. Veja o comprimento e o offset mudarem ao vivo.',
    oQue: 'A cabeça é a "bola" que se encaixa na cúpula; colo mais longo empurra a cabeça para fora e para cima.',
    porque: 'É o ajuste fino: corrige offset e comprimento sem mudar a haste.' },
  { titulo: 'Redução virtual', dica: 'Use a camada "Reconstrução": o fêmur desliza até a cabeça protética coincidir com o centro da cúpula, como na cirurgia ao reduzir o quadril.',
    porque: 'Mostra o resultado previsto: a discrepância e o offset depois da prótese.' },
  { titulo: 'Comparar estratégias', dica: 'Toque em "Copiar para o Plano B", mude uma coisa (colo, haste ou cúpula) e alterne entre os planos A, B e C no topo. O número em cada plano é a diferença de comprimento prevista.',
    oQue: 'Cada plano é uma versão completa do planejamento sobre a mesma imagem.',
    porque: 'Ver duas estratégias lado a lado ajuda a escolher e a explicar a escolha.' },
  { titulo: 'Exportar', dica: 'Em "Salvar e exportar", gere o PNG ou o relatório (com escala e avisos) e salve o plano (JSON) para abrir depois. Recarregar a página abre o caso padrão e não guarda imagens: para retomar, use "Abrir plano salvo" (o fantoma e os casos do acervo reabrem sozinhos).',
    porque: 'O plano salvo reabre igual; o PNG e o relatório servem para discutir o caso.' },
]

/** Arredonda antes de decidir o sinal: −0,04 vira "0,0", nunca "−0,0". */
const arred = (v: number, casas: number) => { const r = Number(v.toFixed(casas)); return Object.is(r, -0) ? 0 : r }
const CANAL_ORDEM = ['canalAcimaM', 'canalAcimaL', 'canalTmM', 'canalTmL', 'canalIstmoM', 'canalIstmoL', 'canalAbaixoM', 'canalAbaixoL'] as const

const fmt = (v: number | undefined, casas = 1, sufixo = '') =>
  v === undefined || Number.isNaN(v) ? '—' : `${arred(v, casas) < 0 ? '−' : ''}${Math.abs(arred(v, casas)).toFixed(casas).replace('.', ',')}${sufixo}`
const fmtSinal = (v: number | undefined, casas = 1, sufixo = ' mm') =>
  v === undefined || Number.isNaN(v) ? '—' : `${arred(v, casas) > 0 ? '+' : arred(v, casas) < 0 ? '−' : ''}${Math.abs(arred(v, casas)).toFixed(casas).replace('.', ',')}${sufixo}`

function carregarSalvo(): Record<IdPlano, Plano> | null {
  try {
    const t = localStorage.getItem('oq-sp-quadril-planos')
    return t ? JSON.parse(t) : null
  } catch {
    return null
  }
}

export function App({ marca }: { marca: React.ReactNode }) {
  const [imagem, setImagem] = useState<Imagem | null>(null)
  // redesenha quando chega a imagem renderizada de um implante
  const [, setSpritesProntos] = useState(0)
  useEffect(() => aoCarregarSprite(() => setSpritesProntos((n) => n + 1)), [])
  const [hist, setHist] = useState<Record<IdPlano, Historico>>(() => {
    const s = carregarSalvo()
    return { A: iniciar(s?.A ?? planoVazio('A', 'Plano A')), B: iniciar(s?.B ?? planoVazio('B', 'Plano B')), C: iniciar(s?.C ?? planoVazio('C', 'Plano C')) }
  })
  const [ativo, setAtivo] = useState<IdPlano>('A')
  const [rascunho, setRascunho] = useState<Plano | null>(null)
  const [vista, setVista] = useState<Vista>({ zoom: 0.3, panX: 400, panY: 380, rotacaoGraus: 0, espelhar: false, brilho: 1, contraste: 1 })
  const [ferramenta, setFerramenta] = useState<Ferramenta>('mover')
  const [ladoMarcacao, setLadoMarcacao] = useState<Lado>('D')
  const [temp, setTemp] = useState<Vec[]>([])
  const [diamEsfera, setDiamEsfera] = useState(25)
  const [distReal, setDistReal] = useState(100)
  const [camada, setCamada] = useState<Camada>('plano')
  const [opacidade, setOpacidade] = useState(0.9)
  const [selecionado, setSelecionado] = useState<string | undefined>()
  const [passo, setPasso] = useState(0)
  const [verConcluidos, setVerConcluidos] = useState(false)
  const [modo, setModo] = useState<'guiado' | 'livre'>('guiado')
  const [ancora, setAncora] = useState<'corte' | 'cabeca'>('corte')
  // "Vista limpa": tira só os rótulos de medida do visor (reversível, lembrado na sessão). Alertas,
  // calibração, pontos, medidas do painel e a exportação (sempre com rótulos) não mudam.
  const [mostrarMedidas, setMostrarMedidasEstado] = useState(() => { try { return sessionStorage.getItem('oq-sp-quadril-vista-limpa') !== '1' } catch { return true } })
  const setMostrarMedidas = (v: boolean | ((x: boolean) => boolean)) => setMostrarMedidasEstado((x) => {
    const n = typeof v === 'function' ? v(x) : v
    try { sessionStorage.setItem('oq-sp-quadril-vista-limpa', n ? '0' : '1') } catch { /* sem sessão */ }
    return n
  })
  const [ocultos, setOcultos] = useState(0)
  const ocultosRef = useRef(0)
  // no celular, a contagem vai para o botão Medidas (fora do desenho)
  useEffect(() => {
    const n = mostrarMedidas ? ocultos : 0
    avisarSeloFolha('dir', n > 0 ? `+${n}` : null, n > 0 ? `${n === 1 ? '1 medida' : `${n} medidas`} sem espaço no visor` : undefined)
    return () => avisarSeloFolha('dir', null)
  }, [ocultos, mostrarMedidas])
  const entradaPlano = useRef<HTMLInputElement>(null)
  const [relatorio, setRelatorio] = useState<string | null | false>(false)
  // Tales, 13/12/2026: "nunca mostrar de cara a haste em 3D; sempre em molde primeiro". Todo carregamento abre
  // em Molde (contorno, como a transparência do fabricante); Metal e Radiográfico valem só durante o uso.
  const [estiloImplante, setEstiloImplante] = useState<EstiloImplante>('molde')
  const cvRef = useRef<HTMLCanvasElement>(null)
  const caixaRef = useRef<HTMLDivElement>(null)
  const arrasto = useRef<{ alvo: string; inicio: Vec; plano0: Plano; vista0: Vista; tela0: Vec } | null>(null)

  const plano = rascunho ?? hist[ativo].presente
  const dims = imagem ? { w: imagem.w, h: imagem.h } : { w: larguraPx, h: alturaPx }
  // Implante que passa da radiografia: medido e avisado (tela, painel, PNG e relatório); o desenho para na borda da imagem, nunca é movido ou redimensionado
  const comFora = (p: Plano, a: Avaliacao): Avaliacao => {
    const f = imagem ? implanteForaDaImagem(p, imagem.w, imagem.h) : []
    return f.length ? { ...a, alertas: [...a.alertas, ...f.map((x) => textoForaDaImagem(x, a.unidade))] } : a
  }
  // o aviso fica sempre logo abaixo do de calibração, que cresce com o texto ampliado ou em telas estreitas
  const refFora = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = refFora.current, cal = el?.parentElement?.querySelector<HTMLElement>(':scope > .calib')
    if (!el || !cal) return
    const pos = () => { el.style.top = `${cal.offsetTop + cal.offsetHeight + 6}px` }
    pos(); const ro = new ResizeObserver(pos); ro.observe(cal); return () => ro.disconnect()
  })
  const fora = useMemo(() => (imagem ? implanteForaDaImagem(plano, imagem.w, imagem.h) : []), [plano, imagem])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const av: Avaliacao = useMemo(() => comFora(plano, avaliar(plano)), [plano, imagem])
  const M = useMemo(() => matrizVista(vista.zoom > 1e-6 ? vista : { ...vista, zoom: 0.3 }, dims.w, dims.h), [vista, dims.w, dims.h])
  const Minv = useMemo(() => inverter(M), [M])

  const confirmar = useCallback(
    (novo: Plano) => {
      setRascunho(null)
      setHist((h) => ({ ...h, [ativo]: registrar(h[ativo], novo) }))
    },
    [ativo],
  )

  // salvamento automático
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem('oq-sp-quadril-planos', JSON.stringify({ A: hist.A.presente, B: hist.B.presente, C: hist.C.presente }))
      } catch {
        /* cota cheia ou armazenamento bloqueado: segue sem salvar */
      }
    }, 400)
    return () => clearTimeout(t)
  }, [hist])

  // fantoma ao abrir
  useEffect(() => {
    const cv = gerarImagemFantoma()
    setImagem({ fonte: cv, w: cv.width, h: cv.height, nome: 'fantoma-sintetico', fotografada: false, sintetica: true })
  }, [])

  // ajustar à tela
  const ajustar = useCallback(() => {
    const cx = caixaRef.current
    if (!cx || cx.clientWidth < 10 || cx.clientHeight < 10) return
    const z = Math.min(cx.clientWidth / dims.w, cx.clientHeight / dims.h) * 0.95
    setVista((v) => ({ ...v, zoom: z, panX: cx.clientWidth / 2, panY: cx.clientHeight / 2, rotacaoGraus: 0, espelhar: false }))
  }, [dims.w, dims.h])
  useEffect(() => {
    ajustar()
  }, [imagem, ajustar])
  // Celular girado ou janela muito redimensionada: reenquadra a imagem.
  useEffect(() => {
    const cx = caixaRef.current
    if (!cx || typeof ResizeObserver === 'undefined') return
    let largura = cx.clientWidth
    let altura = cx.clientHeight
    const ro = new ResizeObserver(() => {
      const w = cx.clientWidth, h = cx.clientHeight
      if (largura < 10 || Math.abs(w - largura) / largura > 0.25) ajustar()
      else if (altura >= 10 && h >= 10 && Math.abs(h - altura) / altura > 0.15) {
        // a folha inferior abriu ou fechou: encolhe/amplia a vista junto, mantendo o que o usuário via.
        // Razão entre os encaixes novo e antigo: reversível (abrir e fechar volta ao mesmo zoom).
        const encaixe = (a: number, b: number) => Math.min(a / dims.w, b / dims.h)
        const f = encaixe(w, h) / encaixe(largura, altura)
        const c0 = vec(largura / 2, altura / 2), c1 = vec(w / 2, h / 2)
        setVista((v) => ({ ...v, zoom: v.zoom * f, panX: c1.x + (v.panX - c0.x) * f, panY: c1.y + (v.panY - c0.y) * f }))
      }
      largura = w; altura = h
    })
    ro.observe(cx)
    return () => ro.disconnect()
  }, [ajustar])

  // desenho
  useEffect(() => {
    const cv = cvRef.current
    const cx = caixaRef.current
    if (!cv || !cx) return
    const dpr = window.devicePixelRatio || 1
    const W = cx.clientWidth, H = cx.clientHeight
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr)
      cv.height = Math.round(H * dpr)
      cv.style.width = `${W}px`
      cv.style.height = `${H}px`
    }
    const ctx = cv.getContext('2d')!
    // visor útil, medido depois do layout: o que cobre o canvas por fora (aviso de calibração, zoom,
    // botões e aviso da folha inferior) vira área reservada, onde nenhum rótulo é pintado
    const rc = cv.getBoundingClientRect()
    const reservas = Array.from(document.querySelectorAll<HTMLElement>('.centro > .calib, .centro > .fora-imagem, .centro > .zoom, .sp-folha, .sp-aviso-celular, .rotulos-ocultos'))
      .map((el) => el.getBoundingClientRect())
      .filter((b) => b.width > 0 && b.height > 0 && b.right > rc.left && b.left < rc.right && b.bottom > rc.top && b.top < rc.bottom)
      .map((b) => ({ x: b.left - rc.left - 4, y: b.top - rc.top - 4, w: b.width + 8, h: b.height + 8 }))
    const rr = desenhar(ctx, imagem?.fonte ?? null, dims, M, dpr, plano, av, { camada, opacidadeImplantes: opacidade, selecionado, ladoOperado: plano.lado, mostrarMedidas, estiloImplante, reservas, foraDaImagem: fora }, vista)
    cv.dataset.rotulos = JSON.stringify(rr.caixas.map((c) => [Math.round(c.x), Math.round(c.y), Math.round(c.w), Math.round(c.h)]))
    { const cs = [[0, 0], [dims.w, 0], [0, dims.h], [dims.w, dims.h]].map(([x, y]) => [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f])
      cv.dataset.imagem = JSON.stringify([Math.min(...cs.map((c) => c[0])), Math.min(...cs.map((c) => c[1])), Math.max(...cs.map((c) => c[0])), Math.max(...cs.map((c) => c[1]))].map(Math.round)) }
    cv.dataset.fora = JSON.stringify(fora.map((f) => [f.peca, ...f.bordas, Math.round(f.mm)]))
    cv.dataset.reservas = JSON.stringify(reservas.map((c) => [Math.round(c.x), Math.round(c.y), Math.round(c.w), Math.round(c.h)]))
    if (rr.ocultos !== ocultosRef.current) { ocultosRef.current = rr.ocultos; setOcultos(rr.ocultos) }
    // pontos temporários (esfera/distância/eixo)
    ctx.setTransform(M.a * dpr, M.b * dpr, M.c * dpr, M.d * dpr, M.e * dpr, M.f * dpr)
    for (const p of temp) {
      ctx.beginPath()
      ctx.arc(p.x, p.y, 4 / vista.zoom, 0, Math.PI * 2)
      ctx.fillStyle = '#8bf5a0'
      ctx.fill()
    }
  })

  useEffect(() => {
    const r = () => setVista((v) => ({ ...v }))
    window.addEventListener('resize', r)
    return () => window.removeEventListener('resize', r)
  }, [])

  // ------------------------------------------------------------- edição
  const editar = (f: (p: Plano) => Plano) => confirmar(f(structuredClone(hist[ativo].presente)))

  const pontosEditaveis = (p: Plano): { id: string; v: Vec }[] => {
    const out: { id: string; v: Vec }[] = []
    if (p.marcos.lagrimaD) out.push({ id: 'lagrimaD', v: p.marcos.lagrimaD })
    if (p.marcos.lagrimaE) out.push({ id: 'lagrimaE', v: p.marcos.lagrimaE })
    for (const l of ['D', 'E'] as const) {
      const q = p.marcos[l]
      q.bordaCabeca.forEach((v, i) => out.push({ id: `${l}.bordaCabeca.${i}`, v }))
      for (const k of ['trocanterMenor', 'eixoProximal', 'eixoDistal', 'meioColo', 'bordaLateralAcetabulo', ...CANAL_ORDEM] as const) {
        const v = q[k]
        if (v) out.push({ id: `${l}.${k}`, v })
      }
    }
    return out
  }

  function moverPonto(p: Plano, id: string, v: Vec): Plano {
    const n = structuredClone(p)
    if (id === 'lagrimaD' || id === 'lagrimaE') n.marcos[id] = v
    else {
      const [l, k, i] = id.split('.') as [Lado, string, string?]
      if (k === 'bordaCabeca') n.marcos[l].bordaCabeca[Number(i)] = v
      else (n.marcos[l] as unknown as Record<string, Vec>)[k] = v
    }
    return n
  }

  const acertar = (pi: Vec, raioTela = 10): string | undefined => {
    const tol = raioTela / vista.zoom
    let melhor: { id: string; d: number } | undefined
    const considerar = (id: string, v: Vec) => {
      const d = dist(v, pi)
      if (d < tol && (!melhor || d < melhor.d)) melhor = { id, d }
    }
    for (const e of pontosEditaveis(plano)) considerar(e.id, e.v)
    const f = faceCupula(plano)
    if (f) considerar('cupula.alca', f.a)
    if (plano.cupula) considerar('cupula', plano.cupula.centro)
    if (plano.haste && camada !== 'reconstrucao') {
      const c = contornoHasteImg(plano)
      considerar('haste.alca', c[6])
      if (!melhor && dentro(pi, c)) melhor = { id: 'haste', d: 0 }
    }
    if (!melhor && plano.cupula && dist(pi, plano.cupula.centro) < (modeloCupula(plano.cupula.modelo).tamanhos.find((t) => t.rotulo === plano.cupula!.tamanho)!.diametroExternoMm / 2) / plano.calibracao.mmPorPx)
      melhor = { id: 'cupula', d: 0 }
    return melhor?.id
  }

  const marcar = (pi: Vec) => {
    const l = ladoMarcacao
    switch (ferramenta) {
      case 'esfera':
      case 'distancia':
        setTemp((t) => (ferramenta === 'distancia' && t.length >= 2 ? [pi] : [...t, pi]))
        return
      case 'lagrima':
        editar((p) => ({ ...p, marcos: { ...p.marcos, [l === 'D' ? 'lagrimaD' : 'lagrimaE']: pi } }))
        return
      case 'cabeca':
        editar((p) => { p.marcos[l].bordaCabeca.push(pi); return p })
        return
      case 'trocanter':
        editar((p) => { p.marcos[l].trocanterMenor = pi; return p })
        return
      case 'colo':
        editar((p) => { p.marcos[l].meioColo = pi; return p })
        return
      case 'borda':
        editar((p) => { p.marcos[l].bordaLateralAcetabulo = pi; return p })
        return
      case 'canal': {
        // preenche o próximo ponto vazio da ordem; com os 8 marcados, recomeça pelo primeiro
        editar((p) => {
          const q = p.marcos[l]
          const livre = CANAL_ORDEM.find((k) => !q[k])
          if (!livre) for (const k of CANAL_ORDEM) q[k] = undefined
          q[livre ?? CANAL_ORDEM[0]] = pi
          return p
        })
        return
      }
      case 'eixo': {
        const q = plano.marcos[l]
        editar((p) => {
          if (!q.eixoProximal || q.eixoDistal) { p.marcos[l].eixoProximal = pi; p.marcos[l].eixoDistal = undefined }
          else p.marcos[l].eixoDistal = pi
          return p
        })
        return
      }
    }
  }

  // Pinça com dois dedos: zoom em torno do ponto médio e arrasto da vista ao mesmo tempo.
  const dedos = useRef(new Map<number, Vec>())
  const pinca = useRef<{ d0: number; m0: Vec; vista0: Vista } | null>(null)
  const meio = () => { const [a, b] = [...dedos.current.values()]; return { m: vec((a.x + b.x) / 2, (a.y + b.y) / 2), d: Math.hypot(a.x - b.x, a.y - b.y) } }

  const aoPressionar = (e: RPE<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const tela = vec(e.clientX - r.left, e.clientY - r.top)
    if (e.pointerType === 'touch') {
      dedos.current.set(e.pointerId, tela)
      if (dedos.current.size === 2) {
        // o segundo dedo cancela o arrasto do primeiro (sem gravar no histórico)
        arrasto.current = null; setRascunho(null)
        const { m, d } = meio()
        pinca.current = { d0: Math.max(d, 1), m0: m, vista0: vista }
        e.currentTarget.setPointerCapture(e.pointerId)
        return
      }
      if (dedos.current.size > 2) return
    }
    const pi = Minv && { x: Minv.a * tela.x + Minv.c * tela.y + Minv.e, y: Minv.b * tela.x + Minv.d * tela.y + Minv.f }
    e.currentTarget.setPointerCapture(e.pointerId)
    if (ferramenta !== 'mover' && e.button === 0 && !e.altKey) {
      marcar(pi)
      return
    }
    const alvo = e.button === 0 && !e.altKey ? acertar(pi, e.pointerType === 'touch' ? 24 : 10) : undefined
    const bloqueado = (alvo?.startsWith('cupula') && plano.bloqueios.cupula) || (alvo?.startsWith('haste') && plano.bloqueios.haste)
    setSelecionado(alvo && !bloqueado ? alvo.replace('.alca', '').replace(/\.cabeca$/, '') : undefined)
    arrasto.current = { alvo: bloqueado ? 'pan' : alvo ?? 'pan', inicio: pi, plano0: plano, vista0: vista, tela0: tela }
  }

  const aoMover = (e: RPE<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const tela = vec(e.clientX - r.left, e.clientY - r.top)
    if (e.pointerType === 'touch' && dedos.current.has(e.pointerId)) dedos.current.set(e.pointerId, tela)
    const pc = pinca.current
    if (pc && dedos.current.size >= 2) {
      const { m, d } = meio()
      const z = Math.max(0.05, Math.min(20, pc.vista0.zoom * d / pc.d0))
      const k = z / pc.vista0.zoom
      setVista({ ...pc.vista0, zoom: z, panX: m.x - (pc.m0.x - pc.vista0.panX) * k, panY: m.y - (pc.m0.y - pc.vista0.panY) * k })
      return
    }
    const a = arrasto.current
    if (!a) return
    if (a.alvo === 'pan') {
      setVista({ ...a.vista0, panX: a.vista0.panX + tela.x - a.tela0.x, panY: a.vista0.panY + tela.y - a.tela0.y })
      return
    }
    const pi = { x: Minv.a * tela.x + Minv.c * tela.y + Minv.e, y: Minv.b * tela.x + Minv.d * tela.y + Minv.f }
    const d = sub(pi, a.inicio)
    const p0 = a.plano0
    let n: Plano
    if (a.alvo === 'cupula' && p0.cupula) n = { ...p0, cupula: { ...p0.cupula, centro: { x: p0.cupula.centro.x + d.x, y: p0.cupula.centro.y + d.y } } }
    else if (a.alvo === 'cupula.alca' && p0.cupula) {
      const face = sub(pi, p0.cupula.centro)
      const linha = p0.marcos.lagrimaD && p0.marcos.lagrimaE ? sub(p0.marcos.lagrimaE, p0.marcos.lagrimaD) : vec(1, 0)
      n = { ...p0, cupula: { ...p0.cupula, inclinacao: Math.round(anguloEntreRetas(face, linha) * 2) / 2 } }
    } else if (a.alvo === 'haste' && p0.haste) n = { ...p0, haste: { ...p0.haste, origem: { x: p0.haste.origem.x + d.x, y: p0.haste.origem.y + d.y } } }
    else if (a.alvo === 'haste.alca' && p0.haste) {
      const v = unit(sub(pi, p0.haste.origem))
      n = { ...p0, haste: { ...p0.haste, angulo: Math.round(((Math.atan2(-v.x, v.y) * 180) / Math.PI) * 4) / 4 } }
    } else if (a.alvo.startsWith('haste') || a.alvo.startsWith('cupula')) return
    else n = moverPonto(p0, a.alvo, pi)
    setRascunho(n)
  }

  const aoSoltar = (e?: RPE<HTMLCanvasElement>) => {
    if (e?.pointerType === 'touch') {
      dedos.current.delete(e.pointerId)
      if (pinca.current) { if (dedos.current.size < 2) { pinca.current = null; arrasto.current = null } return }
    }
    if (rascunho) confirmar(rascunho)
    arrasto.current = null
  }

  const aoRolar = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const tx = e.clientX - r.left, ty = e.clientY - r.top
    const f = Math.exp(-e.deltaY * 0.0015)
    setVista((v) => {
      const z = Math.max(0.05, Math.min(20, v.zoom * f))
      const k = z / v.zoom
      return { ...v, zoom: z, panX: tx - (tx - v.panX) * k, panY: ty - (ty - v.panY) * k }
    })
  }

  // ------------------------------------------------------------- teclado
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'SELECT') return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); setHist((h) => ({ ...h, [ativo]: e.shiftKey ? refazer(h[ativo]) : desfazer(h[ativo]) })); return }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); setHist((h) => ({ ...h, [ativo]: refazer(h[ativo]) })); return }
      if (e.key === 'Escape') { setFerramenta('mover'); setTemp([]); setSelecionado(undefined); return }
      if (e.key === 'f') { ajustar(); return }
      const p = hist[ativo].presente
      const passoMm = e.shiftKey ? 2 : 0.5
      const mmPx = passoMm / p.calibracao.mmPorPx
      if (selecionado === 'haste' && p.haste && !p.bloqueios.haste) {
        const h = p.haste
        const ang = (h.angulo * Math.PI) / 180
        const dAx = { x: -Math.sin(ang), y: Math.cos(ang) }
        const dMed = { x: Math.cos(ang) * (p.lado === 'D' ? 1 : -1), y: Math.sin(ang) * (p.lado === 'D' ? 1 : -1) }
        const mover = (v: Vec, s: number) => editar((q) => { q.haste!.origem = { x: h.origem.x + v.x * s * mmPx, y: h.origem.y + v.y * s * mmPx }; return q })
        if (e.key === 'ArrowDown') { e.preventDefault(); mover(dAx, 1) }
        else if (e.key === 'ArrowUp') { e.preventDefault(); mover(dAx, -1) }
        else if (e.key === 'ArrowRight') { e.preventDefault(); mover(dMed, p.lado === 'D' ? 1 : -1) }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); mover(dMed, p.lado === 'D' ? -1 : 1) }
        else if (e.key === '+' || e.key === '=') trocarHaste(+1)
        else if (e.key === '-') trocarHaste(-1)
        else if (e.key === 'q') editar((q) => { q.haste!.angulo -= 0.5; return q })
        else if (e.key === 'e') editar((q) => { q.haste!.angulo += 0.5; return q })
      } else if (selecionado === 'cupula' && p.cupula && !p.bloqueios.cupula) {
        const c = p.cupula.centro
        const mover = (dx: number, dy: number) => editar((q) => { q.cupula!.centro = { x: c.x + dx * mmPx, y: c.y + dy * mmPx }; return q })
        if (e.key.startsWith('Arrow')) e.preventDefault()
        if (e.key === 'ArrowDown') mover(0, 1)
        else if (e.key === 'ArrowUp') mover(0, -1)
        else if (e.key === 'ArrowRight') mover(1, 0)
        else if (e.key === 'ArrowLeft') mover(-1, 0)
        else if (e.key === ']' || e.key === '+' || e.key === '=') trocarCupula(+1)
        else if (e.key === '[' || e.key === '-') trocarCupula(-1)
        else if (e.key === 'q') editar((q) => { q.cupula!.inclinacao -= 1; return q })
        else if (e.key === 'e') editar((q) => { q.cupula!.inclinacao += 1; return q })
      } else if (e.key === ']') trocarCupula(+1)
      else if (e.key === '[') trocarCupula(-1)
      else if (e.key === '+' || e.key === '=') trocarHaste(+1)
      else if (e.key === '-') trocarHaste(-1)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  const trocarHaste = (passo: number) => {
    const p = hist[ativo].presente
    if (!p.haste || p.bloqueios.haste) return
    const novo = tamanhoVizinho(modeloHaste(p.haste.modelo).tamanhos, p.haste.tamanho, passo)
    confirmar({ ...p, haste: trocarTamanhoHaste(p, novo, ancora) })
  }
  const trocarCupula = (passo: number) => {
    const p = hist[ativo].presente
    if (!p.cupula || p.bloqueios.cupula) return
    confirmar({ ...p, cupula: { ...p.cupula, tamanho: tamanhoVizinho(modeloCupula(p.cupula.modelo).tamanhos, p.cupula.tamanho, passo) } })
  }

  // ------------------------------------------------------------- ações
  const aplicarEsfera = () => {
    if (temp.length < 3) return
    editar((p) => ({ ...p, calibracao: calibrarPorEsfera(temp, diamEsfera) }))
    setTemp([])
    setFerramenta('mover')
  }
  const aplicarDistancia = () => {
    if (temp.length < 2) return
    editar((p) => ({ ...p, calibracao: calibrarPorDistancia(temp[0], temp[1], distReal) }))
    setTemp([])
    setFerramenta('mover')
  }
  const demoMarcos = () => {
    editar((p) => ({ ...p, lado: 'D', marcos: marcosDoFantoma(), calibracao: calibrarPorEsfera(bordaEsferaPx(10), FANTOMA.esferaDiametroMm) }))
  }
  const posicionarImplantes = () => {
    try {
      const p = structuredClone(hist[ativo].presente)
      p.cupula = sugerirCupula(p)
      p.haste = sugerirHaste(p, { modelo: CATALOGO.hastes[0].id, tamanho: '6', variante: 'std', colo: 0, cabecaMm: 32 })
      confirmar(p)
      setSelecionado('haste')
    } catch (err) {
      alert((err as Error).message)
    }
  }
  // Posicionamento automático (experimental): lê a imagem, sugere marcos e implantes, e entra como UM passo
  // do histórico (Desfazer volta tudo). Aviso antes de aplicar; confiança por marco depois.
  const [auto, setAuto] = useState<null | { fase: 'confirmar' } | { fase: 'lendo' } | { fase: 'resultado'; itens: ItemRelatorio[]; avisos: string[]; aplicado: Plano | null; ms: number }>(null)
  const lerAutomatico = async () => {
    if (!imagem) return
    setAuto({ fase: 'lendo' })
    await new Promise((r) => setTimeout(r, 30)) // deixa o "Lendo a imagem…" aparecer
    const t0 = performance.now()
    try {
      const esc = Math.min(1, 900 / Math.max(imagem.w, imagem.h))
      const im = recortarCinza(imagem.fonte, 0, 0, Math.round(imagem.w * esc), Math.round(imagem.h * esc), esc)
      const leitura = await detectorClassico.detectar({ imagem: im, escala: esc })
      const r = aplicarLeitura(hist[ativo].presente, leitura)
      const ms = Math.round(performance.now() - t0)
      if (!r.mudou) { setAuto({ fase: 'resultado', itens: r.itens, avisos: ['A leitura não achou marcos com confiança suficiente nesta imagem; nada foi mudado. Marque à mão pelo passo a passo.', ...r.avisos], aplicado: null, ms }); return }
      confirmar(r.plano)
      if (r.plano.haste) setSelecionado('haste')
      setAuto({ fase: 'resultado', itens: r.itens, avisos: r.avisos, aplicado: r.plano, ms })
    } catch (e) {
      setAuto({ fase: 'resultado', itens: [], avisos: [`A leitura falhou: ${(e as Error).message}. Nada foi mudado.`], aplicado: null, ms: Math.round(performance.now() - t0) })
    }
  }
  const duplicarPara = (destino: IdPlano) => {
    const p = structuredClone(hist[ativo].presente)
    p.id = destino
    p.nome = `Plano ${destino}`
    setHist((h) => ({ ...h, [destino]: registrar(h[destino], p) }))
    setAtivo(destino)
  }

  // Uma área de trabalho por imagem: trocar de imagem guarda a área atual e abre a da nova (guardada ou vazia).
  // Planos, marcos, implantes e escala de uma imagem nunca passam para outra; voltar traz o trabalho de antes.
  const areas = useRef(new Areas<{ hist: Record<IdPlano, Historico>; ativo: IdPlano }>())
  const [outrasAreas, setOutrasAreas] = useState<string[]>([])
  const histRef = useRef(hist); histRef.current = hist
  const ativoRef = useRef(ativo); ativoRef.current = ativo
  const imagemRef = useRef(imagem); imagemRef.current = imagem
  // Alterações não salvas: recarregar abre o caso padrão e não guarda imagens nem o trabalho das outras
  // imagens. Guarda-se, por imagem, a assinatura do que foi aberto ou salvo por último (sem imagem
  // nenhuma: só os planos, na memória da aba); o que difere dela some ao recarregar e pede aviso.
  const assinar = (h: Record<IdPlano, Historico>) => JSON.stringify([h.A.presente, h.B.presente, h.C.presente])
  const chaveAtual = useRef('inicial')
  const salvos = useRef(new Map<string, string>())
  const sujas = useRef(new Set<string>())
  const [, marcarSalvo] = useReducer((n: number) => n + 1, 0)
  if (!salvos.current.has('inicial')) salvos.current.set('inicial', assinar(hist))
  const haNaoSalvo = () => assinar(histRef.current) !== salvos.current.get(chaveAtual.current) || sujas.current.size > 0
  useEffect(() => {
    const antesDeSair = (e: BeforeUnloadEvent) => { if (haNaoSalvo()) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', antesDeSair)
    return () => window.removeEventListener('beforeunload', antesDeSair)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const planosVazios = (): Record<IdPlano, Historico> => ({ A: iniciar(planoVazio('A', 'Plano A')), B: iniciar(planoVazio('B', 'Plano B')), C: iniciar(planoVazio('C', 'Plano C')) })
  const abrirArea = (chave: string, nome: string, img: Imagem, criar: () => { hist: Record<IdPlano, Historico>; ativo: IdPlano }) => {
    if (assinar(histRef.current) !== salvos.current.get(chaveAtual.current)) sujas.current.add(chaveAtual.current); else sujas.current.delete(chaveAtual.current)
    const r = areas.current.trocar(chave, nome, imagemRef.current ? { hist: histRef.current, ativo: ativoRef.current } : null, criar)
    chaveAtual.current = chave; sujas.current.delete(chave)
    if (!salvos.current.has(chave)) salvos.current.set(chave, assinar(r.estado.hist))
    setImagem(img)
    setHist(r.estado.hist)
    setAtivo(r.estado.ativo)
    setRascunho(null)
    setTemp([])
    setCasoAtual(chave.startsWith('caso:') ? chave.slice(5) : '')
    setOutrasAreas(areas.current.outras())
    setPasso(proximoPasso(estadoDosPassos(r.estado.hist[r.estado.ativo].presente, true)))
  }

  const abrirArquivo = async (f: File) => {
    if (f.size > 200 * 1024 * 1024) { alert('Arquivo acima de 200 MB'); return }
    const cabeca = new Uint8Array(await f.slice(128, 132).arrayBuffer())
    const ehDicom = /\.(dcm|dicom|ima)$/i.test(f.name) || String.fromCharCode(...cabeca) === 'DICM' || f.type === 'application/dicom'
    if (ehDicom) {
      try {
        const d = await carregarDicom(await f.arrayBuffer())
        const cal = calibrarPorDicom(d.metadados)
        abrirArea(`arquivo:${f.name}:${f.size}:${f.lastModified}`, f.name, { fonte: d.canvas, w: d.canvas.width, h: d.canvas.height, nome: f.name, fotografada: false, sintetica: false }, () => {
          const a = ativoRef.current, v = planosVazios(), p = planoVazio(a, `Plano ${a}`)
          p.calibracao = { ...cal, avisos: [...cal.avisos, ...d.avisos] }
          return { hist: { ...v, [a]: iniciar(p) }, ativo: a }
        })
      } catch (e) {
        alert((e as Error).message)
      }
      return
    }
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { alert('Formatos aceitos: DICOM, PNG, JPEG ou WEBP.'); return }
    const bmp = await createImageBitmap(f)
    const fotografada = confirm('Esta imagem é uma FOTO de radiografia (tirada do monitor ou do filme)? Fotos têm distorção de perspectiva e não podem ser calibradas com precisão.')
    abrirArea(`arquivo:${f.name}:${f.size}:${f.lastModified}`, f.name, { fonte: bmp, w: bmp.width, h: bmp.height, nome: f.name, fotografada, sintetica: false }, () => ({ hist: planosVazios(), ativo: ativoRef.current }))
  }

  const [casoAtual, setCasoAtual] = useState<string>('')
  const abrirCaso = async (c: Caso) => {
    const bmp = await createImageBitmap(await (await fetch(`${import.meta.env.BASE_URL}casos/${c.arquivo}`)).blob())
    let planos: (Plano | undefined)[] = []
    if (c.plano) planos = desserializar(await (await fetch(`${import.meta.env.BASE_URL}casos/${c.plano}`)).text()).planos
    abrirArea(`caso:${c.id}`, c.titulo, { fonte: bmp, w: bmp.width, h: bmp.height, nome: c.arquivo, fotografada: false, sintetica: false }, () => ({
      hist: {
        A: iniciar(planos[0] ?? planoVazio('A', 'Plano A')),
        B: iniciar(planos[1] ?? planoVazio('B', 'Plano B')),
        C: iniciar(planos[2] ?? planoVazio('C', 'Plano C')),
      },
      ativo: 'A',
    }))
  }
  useEffect(() => {
    const c = CASOS.find((x) => x.id === CASO_PADRAO)
    if (c) void abrirCaso(c)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (import.meta.env.DEV) (window as unknown as { __abrir: typeof abrirArquivo }).__abrir = abrirArquivo
  if (import.meta.env.DEV) (window as unknown as { __abrirJSON: (f: File) => Promise<void> }).__abrirJSON = (f) => abrirJSON(f)

  /** A imagem com o plano desenhado, em resolução cheia (sem rodapé). */
  const imagemDoPlano = () => {
    if (!imagem) return null
    const cv = document.createElement('canvas')
    cv.width = imagem.w; cv.height = imagem.h
    const ctx = cv.getContext('2d')!
    desenhar(ctx, imagem.fonte, { w: imagem.w, h: imagem.h }, { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, 1, plano, av, { camada, opacidadeImplantes: opacidade, ladoOperado: plano.lado, mostrarMedidas: true, estiloImplante, foraDaImagem: fora }, vista)
    return cv.toDataURL('image/jpeg', 0.9)
  }
  const exportarPNG = () => {
    if (!imagem) return
    // rodapé: as linhas quebram na largura da imagem (nada sai cortado) e a altura acompanha
    const fs = Math.round(imagem.h * 0.16 / 9)
    const linhas = [
      `OrtoQuestões Surgical Planner · ATQ · uso educacional, sem validação clínica · ${plano.nome} · lado ${plano.lado === 'D' ? 'direito' : 'esquerdo'}`,
      `Calibração: ${plano.calibracao.descricao}`,
      `Cúpula: ${plano.cupula ? `${plano.cupula.tamanho}, ${plano.cupula.inclinacao}°` : '—'} · Haste: ${plano.haste ? `${modeloHaste(plano.haste.modelo).nome} tam. ${plano.haste.tamanho} ${plano.haste.variante.toUpperCase()}, colo ${fmtSinal(plano.haste.colo)}, cabeça ${plano.haste.cabecaMm} mm` : '—'}`,
      `Discrepância pré ${fmtSinal(av.discrepanciaPreMm)} → residual ${fmtSinal(av.reducao?.discrepanciaResidualMm)} · Offset global ${fmt(av.pre[plano.lado].offsetGlobalMm, 1, ' mm')} → ${fmt(av.reducao?.offsetGlobalMm, 1, ' mm')} (contralateral ${fmt(av.pre[plano.lado === 'D' ? 'E' : 'D'].offsetGlobalMm, 1, ' mm')})`,
      `Implantes genéricos educacionais (sem fabricante). Simulação 2D: não prevê estabilidade, tensão de partes moles, impacto ou resultado funcional.`,
      ...fora.map((f) => `⚠ ${textoForaDaImagem(f, av.unidade)}`),
    ]
    const medir = document.createElement('canvas').getContext('2d')!
    const quebrar = (t: string, peso: number) => {
      medir.font = `${peso} ${fs}px system-ui`
      const r: string[] = []; let atual = ''
      for (const p of t.split(' ')) { const tent = atual ? `${atual} ${p}` : p; if (atual && medir.measureText(tent).width > imagem.w - 2 * fs) { r.push(atual); atual = p } else atual = tent }
      return [...r, atual].map((x) => ({ x, peso }))
    }
    const quebradas = linhas.flatMap((t, i) => quebrar(t, i === 0 ? 700 : 500))
    const rodape = Math.max(Math.round(imagem.h * 0.16), Math.ceil(fs * 1.6 + quebradas.length * fs * 1.5))
    const cv = document.createElement('canvas')
    cv.width = imagem.w
    cv.height = imagem.h + rodape
    const ctx = cv.getContext('2d')!
    desenhar(ctx, imagem.fonte, { w: imagem.w, h: imagem.h }, { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, 1, plano, av, { camada, opacidadeImplantes: opacidade, ladoOperado: plano.lado, mostrarMedidas: true, estiloImplante, foraDaImagem: fora }, vista)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#0b3a35'
    ctx.fillRect(0, imagem.h, imagem.w, rodape)
    ctx.fillStyle = '#f1f3f2'
    quebradas.forEach((l, i) => {
      ctx.font = `${l.peso} ${fs}px system-ui`
      ctx.fillText(l.x, fs, imagem.h + fs * 1.6 + i * fs * 1.5)
    })
    const a = document.createElement('a')
    a.download = `planejamento-${plano.id}.png`
    a.href = cv.toDataURL('image/png')
    a.click()
  }

  const salvarJSON = () => {
    const blob = new Blob([serializar({ formato: 'ortoquestoes.planejamento', versaoEsquema: 1, criadoEm: new Date().toISOString(), imagem: { nome: imagem?.nome ?? '', larguraPx: dims.w, alturaPx: dims.h }, planos: [hist.A.presente, hist.B.presente, hist.C.presente] })], { type: 'application/json' })
    const a = document.createElement('a')
    a.download = 'planejamento.json'
    a.href = URL.createObjectURL(blob)
    a.click()
    salvos.current.set(chaveAtual.current, assinar(hist)); marcarSalvo()
  }
  const abrirJSON = async (f: File) => {
    try {
      const arq = desserializar(await f.text())
      const [a, b, c] = arq.planos
      // o plano só vale sobre a imagem em que foi feito: o fantoma e os casos do acervo reabrem sozinhos;
      // uma radiografia do aparelho precisa ser aberta antes, e outra imagem pede confirmação
      const nome = arq.imagem?.nome ?? ''
      const atual = imagemRef.current
      const mesma = !nome || (atual && atual.nome === nome && (!arq.imagem?.larguraPx || (atual.w === arq.imagem.larguraPx && atual.h === arq.imagem.alturaPx)))
      if (!mesma) {
        const caso = CASOS.find((x) => x.arquivo === nome)
        if (nome === 'fantoma-sintetico') { const cv = gerarImagemFantoma(); abrirArea('fantoma', 'Fantoma sintético', { fonte: cv, w: cv.width, h: cv.height, nome: 'fantoma-sintetico', fotografada: false, sintetica: true }, () => ({ hist: planosVazios(), ativo: 'A' })) }
        else if (caso) await abrirCaso(caso)
        else if (!window.confirm(`Este plano foi salvo sobre "${nome}" (${arq.imagem?.larguraPx ?? '?'} × ${arq.imagem?.alturaPx ?? '?'} px), e a imagem aberta é "${atual?.nome ?? 'nenhuma'}"${atual ? ` (${atual.w} × ${atual.h} px)` : ''}. Os pontos podem não coincidir com a anatomia. Abra antes a mesma imagem em "Abrir radiografia". Abrir o plano assim mesmo?`)) return
      }
      const novo = { A: iniciar(a ?? planoVazio('A', 'Plano A')), B: iniciar(b ?? planoVazio('B', 'Plano B')), C: iniciar(c ?? planoVazio('C', 'Plano C')) }
      setHist(novo); setAtivo('A'); setRascunho(null)
      salvos.current.set(chaveAtual.current, assinar(novo)); marcarSalvo()
    } catch (e) {
      alert((e as Error).message)
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const avs = useMemo(() => ({ A: comFora(hist.A.presente, avaliar(hist.A.presente)), B: comFora(hist.B.presente, avaliar(hist.B.presente)), C: comFora(hist.C.presente, avaliar(hist.C.presente)) }), [hist, imagem])
  const lo = plano.lado
  const lc: Lado = lo === 'D' ? 'E' : 'D'
  const u = av.unidade
  const conf = plano.calibracao.confianca
  const estados = useMemo(() => estadoDosPassos(plano, !!imagem), [plano, imagem])
  const proximo = proximoPasso(estados, passo)
  const concluidos = estados.map((e, i) => (e === 'feito' && i !== passo ? i : -1)).filter((i) => i >= 0)
  // ao abrir um caso ou imagem, o guia vai direto para a primeira etapa que falta
  const ultimaImagem = useRef<Imagem | null>(null)
  useEffect(() => { if (imagem && imagem !== ultimaImagem.current) { ultimaImagem.current = imagem; setPasso(proximoPasso(estadoDosPassos(plano, true))) } }, [imagem, plano])

  const [msgVisao, setMsgVisao] = useState('')
  const sugerirCabeca = () => {
    if (!imagem) return
    const l = ladoMarcacao, q = plano.marcos[l].bordaCabeca
    // 1–2 cliques: a média; 3 ou mais pontos de borda: o centro do círculo que eles já desenham
    const semente = q.length >= 3 ? ajustarCirculo(q).centro : { x: q.reduce((a, p) => a + p.x, 0) / q.length, y: q.reduce((a, p) => a + p.y, 0) / q.length }
    const cal = plano.calibracao.metodo !== 'nenhuma'
    // raio da cabeça na imagem: 17–32 mm já com magnificação; sem calibração, 2–8% da largura
    const rMin = cal ? 17 / plano.calibracao.mmPorPx : imagem.w * 0.02, rMax = cal ? 32 / plano.calibracao.mmPorPx : imagem.w * 0.08
    const meio = rMax * 1.7
    const esc = Math.min(1, 220 / (2 * meio))
    const x0 = semente.x - meio, y0 = semente.y - meio, lado = Math.round(2 * meio * esc)
    const t0 = performance.now()
    const im = recortarCinza(imagem.fonte, x0, y0, lado, lado, esc)
    const c = circuloPorRaios(im, { x: meio * esc, y: meio * esc }, Math.max(4, rMin * esc), rMax * esc)
    if (!c) { setMsgVisao('Não achei uma borda circular em volta do clique.'); return }
    // até 10 pontos de borda REAIS (inliers), espalhados pelo ângulo
    const ord = [...c.pontos].sort((a, b) => Math.atan2(a.y - c.cy, a.x - c.cx) - Math.atan2(b.y - c.cy, b.x - c.cx))
    const passo = Math.max(1, ord.length / 10)
    const pts = Array.from({ length: Math.min(10, ord.length) }, (_, k) => ord[Math.floor(k * passo)]).map((p) => vec(x0 + p.x / esc, y0 + p.y / esc))
    editar((p) => { p.marcos[l].bordaCabeca = pts; return p })
    const raioMm = cal ? (c.r / esc) * plano.calibracao.mmPorPx : undefined
    setMsgVisao(`Círculo sugerido${raioMm ? ` com Ø ${(2 * raioMm).toFixed(1).replace('.', ',')} mm` : ''}; ${Math.round(c.confianca * 100)}% dos raios com borda no círculo${c.confianca < 0.5 ? ' (baixa: confira com cuidado)' : ''}. ${Math.round(performance.now() - t0)} ms, sem rede neural. Confira os pontos.`)
  }

  const ferramentas: { id: Ferramenta; rotulo: string; tecla: string }[] = [
    { id: 'mover', rotulo: 'Selecionar / mover', tecla: 'V' },
    { id: 'esfera', rotulo: 'Esfera de calibração', tecla: '' },
    { id: 'distancia', rotulo: 'Distância conhecida', tecla: '' },
    { id: 'lagrima', rotulo: 'Lágrima', tecla: '' },
    { id: 'cabeca', rotulo: 'Borda da cabeça', tecla: '' },
    { id: 'trocanter', rotulo: 'Trocânter menor', tecla: '' },
    { id: 'eixo', rotulo: 'Eixo femoral (2 pts)', tecla: '' },
    { id: 'colo', rotulo: 'Meio do colo', tecla: '' },
    { id: 'borda', rotulo: 'Borda lateral do teto', tecla: '' },
    { id: 'canal', rotulo: 'Canal femoral (8 pts)', tecla: '' },
  ]

  const proximoPlano: IdPlano = ativo === 'A' ? 'B' : ativo === 'B' ? 'C' : 'A'

  return (
    <div className="app">
      <header className="topo">
        {marca}
        <div className="abas" role="group" aria-label="Planos para comparar (A, B e C)">
          <span className="rotulo-planos" title="Cada plano é uma versão completa do planejamento sobre a mesma imagem. O número é a diferença de comprimento prevista depois da redução (+ = operado mais longo).">Planos</span>
          {(['A', 'B', 'C'] as IdPlano[]).map((id) => (
            <button key={id} className={ativo === id ? 'aba ativa' : 'aba'} aria-pressed={ativo === id} onClick={() => { setAtivo(id); setRascunho(null) }}
              title={avs[id].reducao ? `Plano ${id}: diferença de comprimento prevista ${fmtSinal(avs[id].reducao!.discrepanciaResidualMm)} (+ = operado mais longo)` : `Plano ${id}`}>
              <span className="palavra-plano">Plano </span>{id}
              {avs[id].reducao && <small><span className="so-leitor">, comprimento </span>{fmtSinal(avs[id].reducao!.discrepanciaResidualMm)}</small>}
            </button>
          ))}
          <button className="aba fantasma acao-larga" onClick={() => duplicarPara(proximoPlano)} title={`Copia o plano ${ativo} para o plano ${proximoPlano}, para mudar uma coisa e comparar`}>
            Copiar para {proximoPlano} →
          </button>
        </div>
        <div className="acoes">
          <button type="button" className={`vista-limpa ${mostrarMedidas ? '' : 'on'}`} aria-pressed={!mostrarMedidas} onClick={() => setMostrarMedidas((v) => !v)}
            title={mostrarMedidas ? 'Vista limpa: esconde os rótulos de medida da imagem (as medidas seguem no painel e no PNG)' : 'Voltar a mostrar os rótulos de medida na imagem'}>
            <span className="vl-longo">Vista limpa</span><span className="vl-curto" aria-hidden="true">◐</span>
          </button>
          <button className="acao-icone" onClick={() => setHist((h) => ({ ...h, [ativo]: desfazer(h[ativo]) }))} disabled={!hist[ativo].passado.length} title="Desfazer (Ctrl+Z)" aria-label="Desfazer"><span aria-hidden="true">↶</span><span className="rotulo-acao" aria-hidden="true">Desfazer</span></button>
          <button className="acao-icone" onClick={() => setHist((h) => ({ ...h, [ativo]: refazer(h[ativo]) }))} disabled={!hist[ativo].futuro.length} title="Refazer (Ctrl+Y)" aria-label="Refazer"><span aria-hidden="true">↷</span><span className="rotulo-acao" aria-hidden="true">Refazer</span></button>
          <input ref={entradaPlano} type="file" accept="application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) abrirJSON(f) }} />
          <MenuAcoes rotulo="Salvar e exportar" rotuloCurto="Plano" className="menu-plano" itens={[
            ...(hist[ativo].passado.length ? [{ rotulo: '↶ Desfazer', acao: () => setHist((h) => ({ ...h, [ativo]: desfazer(h[ativo]) })) }] : []),
            ...(hist[ativo].futuro.length ? [{ rotulo: '↷ Refazer', acao: () => setHist((h) => ({ ...h, [ativo]: refazer(h[ativo]) })) }] : []),
            haNaoSalvo()
              ? { rotulo: 'Salvar plano (arquivo) ●', acao: salvarJSON, dica: 'Há alterações não salvas: recarregar ou fechar a aba as perde. Baixa o plano em JSON para abrir depois' }
              : { rotulo: 'Salvar plano (arquivo)', acao: salvarJSON, dica: 'Baixa o plano em JSON para abrir depois' },
            { rotulo: 'Abrir plano salvo', acao: () => entradaPlano.current?.click() },
            { rotulo: `Copiar para o Plano ${proximoPlano}`, acao: () => duplicarPara(proximoPlano), dica: 'Copia o plano ativo para mudar uma coisa e comparar' },
            { rotulo: 'Exportar PNG', acao: exportarPNG },
            { rotulo: 'Relatório', acao: () => setRelatorio(imagemDoPlano()) },
            { rotulo: mostrarMedidas ? 'Vista limpa (ocultar rótulos de medida)' : 'Mostrar rótulos de medida', acao: () => setMostrarMedidas((v) => !v) },
          ]} />
        </div>
      </header>

      <aside className="esquerda">
        <div className="modo">
          <button className={modo === 'guiado' ? 'on' : ''} onClick={() => setModo('guiado')}>Guiado</button>
          <button className={modo === 'livre' ? 'on' : ''} onClick={() => setModo('livre')}>Livre</button>
        </div>
        {modo === 'guiado' && (
          <>
            {concluidos.length > 0 && (
              <button className="passos-resumo" aria-expanded={verConcluidos} onClick={() => setVerConcluidos((v) => !v)}>
                ✓ {concluidos.length} {concluidos.length === 1 ? 'etapa concluída' : 'etapas concluídas'} · {verConcluidos ? 'ocultar' : 'mostrar'}
              </button>
            )}
            <ol className="passos">
              {PASSOS.map((p, i) => {
                if (i !== passo && estados[i] === 'feito' && !verConcluidos) return null
                const titulo = i === 0 && imagem ? (imagem.sintetica ? 'Fantoma sintético carregado' : 'Radiografia carregada') : p.titulo
                const dica = i === 0 && imagem ? 'O exemplo já está aberto: siga para a próxima etapa. Para usar a sua radiografia, toque em "Abrir radiografia" no grupo Imagem.' : p.dica
                return (
                  <li key={p.titulo} className={[i === passo ? 'atual' : '', estados[i] === 'feito' ? 'feito' : '', i === proximo && i !== passo ? 'proxima' : ''].join(' ')}>
                    <button aria-current={i === passo ? 'step' : undefined} onClick={() => { setPasso(i); if (p.ferramenta) setFerramenta(p.ferramenta) }}>
                      <span className="num">{estados[i] === 'feito' ? '✓' : i + 1}</span>
                      {titulo}
                      {i === proximo && i !== passo && <em className="tag-proxima">próxima</em>}
                    </button>
                    {i === passo && <p>{dica}</p>}
                    {i === passo && p.oQue && <p className="passo-explica"><b>O que é:</b> {p.oQue}</p>}
                    {i === passo && p.porque && <p className="passo-explica"><b>Por quê:</b> {p.porque}</p>}
                    {i === passo && proximo > passo && (
                      <button className="ir-proxima" onClick={() => { setPasso(proximo); const f = PASSOS[proximo].ferramenta; if (f) setFerramenta(f) }}>Ir para a próxima: {PASSOS[proximo].titulo} →</button>
                    )}
                  </li>
                )
              })}
            </ol>
          </>
        )}
        <div className="grupo">
          <h4>Casos</h4>
          <select className="casos" value={casoAtual} onChange={(e) => { const c = CASOS.find((x) => x.id === e.target.value); if (c) void abrirCaso(c) }}>
            <option value="" disabled>Escolha um caso…</option>
            {(['Quadril'] as const).map((g) => (
              <optgroup key={g} label={g}>
                {CASOS.filter((c) => c.grupo === g).map((c) => <option key={c.id} value={c.id}>{c.titulo}</option>)}
              </optgroup>
            ))}
          </select>
          {CASOS.find((c) => c.id === casoAtual)?.nota && <p className="nota-caso">{CASOS.find((c) => c.id === casoAtual)?.nota}</p>}
        </div>
        <div className="grupo">
          <h4>Imagem</h4>
          <button onClick={() => { const cv = gerarImagemFantoma(); abrirArea('fantoma', 'Fantoma sintético', { fonte: cv, w: cv.width, h: cv.height, nome: 'fantoma-sintetico', fotografada: false, sintetica: true }, () => ({ hist: planosVazios(), ativo: 'A' })) }}>Fantoma sintético</button>
          <label className="botao">Abrir radiografia<input type="file" accept=".dcm,.dicom,.ima,application/dicom,image/png,image/jpeg,image/webp" hidden onChange={(e) => e.target.files?.[0] && abrirArquivo(e.target.files[0])} /></label>
          {outrasAreas.length > 0 && <p className="nota-caso nota-areas">Guardado nesta aba: {outrasAreas.join(', ')}. Para voltar, escolha de novo o caso, o fantoma ou o mesmo arquivo; os planos de uma imagem não passam para outra. Só até recarregar ou fechar a aba: salve o plano de cada imagem antes.</p>}
          {imagem?.sintetica && <button onClick={demoMarcos} className="demo">Preencher marcos do fantoma (demo)</button>}
        </div>
        <div className="grupo">
          <h4>Lado operado</h4>
          <div className="seg">
            {(['D', 'E'] as Lado[]).map((l) => (
              <button key={l} className={plano.lado === l ? 'on' : ''} onClick={() => editar((p) => ({ ...p, lado: l }))}>
                {l === 'D' ? 'Direito' : 'Esquerdo'}
              </button>
            ))}
          </div>
        </div>
        <div className="grupo">
          <h4>Ferramentas</h4>
          <div className="seg pequeno">
            <span>Marcar no lado</span>
            {(['D', 'E'] as Lado[]).map((l) => (
              <button key={l} className={ladoMarcacao === l ? 'on' : ''} onClick={() => setLadoMarcacao(l)}>{l}</button>
            ))}
          </div>
          {ferramentas.map((f) => (
            <button key={f.id} className={ferramenta === f.id ? 'ferr on' : 'ferr'} onClick={() => { setFerramenta(f.id); setTemp([]) }}>
              {f.rotulo}
            </button>
          ))}
          {ferramenta === 'esfera' && (
            <div className="sub">
              <label>Diâmetro real <input type="number" value={diamEsfera} step={0.5} onChange={(e) => setDiamEsfera(+e.target.value)} /> mm</label>
              <p>{temp.length} ponto(s) na borda {temp.length < 6 && '· marque ao menos 6'}</p>
              <button onClick={aplicarEsfera} disabled={temp.length < 3}>Aplicar calibração</button>
            </div>
          )}
          {ferramenta === 'cabeca' && (
            <div className="sub">
              <p>{plano.marcos[ladoMarcacao].bordaCabeca.length} ponto(s) na borda ({ladoMarcacao})</p>
              <button onClick={sugerirCabeca} disabled={!imagem || !plano.marcos[ladoMarcacao].bordaCabeca.length}>Sugerir a borda (visão clássica)</button>
              <p className="nota">{msgVisao || 'Clique uma vez sobre a cabeça e peça a sugestão: o programa acha o círculo e põe pontos na borda, longe do colo. Confira e arraste o que estiver errado.'}</p>
            </div>
          )}
          {ferramenta === 'distancia' && (
            <div className="sub">
              <label>Distância real <input type="number" value={distReal} onChange={(e) => setDistReal(+e.target.value)} /> mm</label>
              <button onClick={aplicarDistancia} disabled={temp.length < 2}>Aplicar calibração</button>
            </div>
          )}
        </div>
        <div className="grupo">
          <h4>Visualização</h4>
          <div className="seg">
            {(['original', 'plano', 'reconstrucao'] as Camada[]).map((c) => (
              <button key={c} className={camada === c ? 'on' : ''} onClick={() => setCamada(c)}>
                {c === 'original' ? 'Original' : c === 'plano' ? 'Plano' : 'Reconstrução'}
              </button>
            ))}
          </div>
          <label>Implantes <input type="range" min={0.1} max={1} step={0.05} value={opacidade} onChange={(e) => setOpacidade(+e.target.value)} /></label>
          <label>Brilho <input type="range" min={0.4} max={2} step={0.05} value={vista.brilho} onChange={(e) => setVista({ ...vista, brilho: +e.target.value })} /></label>
          <label>Contraste <input type="range" min={0.4} max={3} step={0.05} value={vista.contraste} onChange={(e) => setVista({ ...vista, contraste: +e.target.value })} /></label>
          <div className="seg">
            <button onClick={() => setVista({ ...vista, rotacaoGraus: (vista.rotacaoGraus + 90) % 360 })}>Girar 90°</button>
            <button onClick={() => setVista({ ...vista, espelhar: !vista.espelhar })}>Espelhar</button>
            <button onClick={ajustar}>Ajustar (F)</button>
          </div>
          <label className="check"><input type="checkbox" checked={mostrarMedidas} onChange={(e) => setMostrarMedidas(e.target.checked)} /> Rótulos de medida na imagem</label>
        </div>
      </aside>

      <main className="centro" ref={caixaRef}>
        <canvas
          ref={cvRef}
          role="img"
          aria-label={`Radiografia ${imagem?.nome ?? ''} com o plano ${plano.nome}. As medidas estão no painel ao lado.`}
          onPointerDown={aoPressionar}
          onPointerMove={aoMover}
          onPointerUp={aoSoltar}
          onPointerCancel={aoSoltar}
          onWheel={aoRolar}
          onContextMenu={(e) => e.preventDefault()}
          style={{ cursor: ferramenta === 'mover' ? 'grab' : 'crosshair', touchAction: 'none' }}
        />
        {fora.length > 0 && (
          <div className="fora-imagem" role="status" ref={refFora}>⚠ {fora.map((f) => `${f.peca === 'haste' ? 'A haste continua' : 'A cúpula continua'} fora da imagem (≈ ${av.unidade === 'mm' ? `${f.mm.toFixed(0)} mm` : `${f.px.toFixed(0)} px`})`).join(' · ')}: esse trecho não aparece e não pode ser avaliado.</div>
        )}
        <div className={`calib calib-${conf}`}>
          {plano.calibracao.metodo === 'nenhuma' ? 'SEM CALIBRAÇÃO · medidas em px' : <>Calibrada<span className="calib-metodo"> por {NOME_METODO[plano.calibracao.metodo]}</span> · {plano.calibracao.mmPorPx.toFixed(3).replace('.', ',')} mm/px · confiança {conf}</>}
          {imagem?.fotografada && ' · FOTO DE RADIOGRAFIA: precisão limitada'}
        </div>
        <div className="zoom">{Math.round(vista.zoom * 100)}%</div>
        {!mostrarMedidas && <div className="rotulos-ocultos" role="status">Vista limpa<span className="vl-detalhe">: medidas no painel</span></div>}
      </main>

      <aside className="direita">
        <section>
          <h3>Medidas pré-operatórias</h3>
          {mostrarMedidas && ocultos > 0 && <p className="nota rotulos-so-aqui" role="status">{ocultos === 1 ? '1 medida não coube' : `${ocultos} medidas não couberam`} no visor como rótulo: os valores estão aqui.</p>}
          <table className="medidas">
            <thead><tr><th /><th>{lo === 'D' ? 'Direito' : 'Esquerdo'} <small>operado</small></th><th>{lc === 'D' ? 'Direito' : 'Esquerdo'}</th></tr></thead>
            <tbody>
              <tr><td>Offset femoral</td><td>{fmt(av.pre[lo].offsetFemoralMm)}</td><td>{fmt(av.pre[lc].offsetFemoralMm)}</td></tr>
              <tr><td>Offset acetabular</td><td>{fmt(av.pre[lo].offsetAcetabularMm)}</td><td>{fmt(av.pre[lc].offsetAcetabularMm)}</td></tr>
              <tr className="forte"><td>Offset global</td><td>{fmt(av.pre[lo].offsetGlobalMm)}</td><td>{fmt(av.pre[lc].offsetGlobalMm)}</td></tr>
              <tr><td>Altura do centro ↑ linha</td><td>{fmt(av.pre[lo].alturaCentroMm)}</td><td>{fmt(av.pre[lc].alturaCentroMm)}</td></tr>
              <tr><td>Centro → lágrima (horizontal)</td><td>{fmt(av.pre[lo].offsetAcetabularMm)}</td><td>{fmt(av.pre[lc].offsetAcetabularMm)}</td></tr>
              <tr><td>Diâmetro da cabeça</td><td>{fmt(av.pre[lo].raioMm !== undefined ? av.pre[lo].raioMm! * 2 : undefined)}</td><td>{fmt(av.pre[lc].raioMm !== undefined ? av.pre[lc].raioMm! * 2 : undefined)}</td></tr>
              <tr><td>Trocânter menor ↓ linha</td><td>{fmt(av.pre[lo].alturaTrocanterMm)}</td><td>{fmt(av.pre[lc].alturaTrocanterMm)}</td></tr>
              <tr><td>Cervicodiafisário</td><td>{fmt(av.pre[lo].ccdGraus, 0, '°')}</td><td>{fmt(av.pre[lc].ccdGraus, 0, '°')}</td></tr>
              <tr><td>Sharp</td><td>{fmt(av.pre[lo].sharpGraus, 0, '°')}</td><td>{fmt(av.pre[lc].sharpGraus, 0, '°')}</td></tr>
              <tr><td>Centro-borda (Wiberg)</td><td>{fmt(av.pre[lo].wibergGraus, 0, '°')}</td><td>{fmt(av.pre[lc].wibergGraus, 0, '°')}</td></tr>
              <tr title="Noble 1988: largura do canal 20 mm acima do trocânter menor ÷ largura no istmo"><td>Canal Flare Index</td><td>{fmt(av.pre[lo].canal?.cfi, 1)}</td><td>{fmt(av.pre[lc].canal?.cfi, 1)}</td></tr>
              <tr title="Dorr 1993: largura do canal 10 cm abaixo do trocânter menor ÷ largura no trocânter menor"><td>Razão canal-calcar</td><td>{fmt(av.pre[lo].canal?.razaoCanalCalcar, 2)}</td><td>{fmt(av.pre[lc].canal?.razaoCanalCalcar, 2)}</td></tr>
              <tr title="Classificação educacional; faixas em Glossário"><td>Dorr (educacional)</td><td>{av.pre[lo].canal?.dorr ?? '—'}</td><td>{av.pre[lc].canal?.dorr ?? '—'}</td></tr>
            </tbody>
          </table>
          <p className="destaque">Discrepância pré: <b>{fmtSinal(av.discrepanciaPreMm, 1, ` ${u}`)}</b> <small>(+ = operado mais longo; {av.discrepanciaReferencia === 'centro-cabeca' ? 'pelo centro da cabeça' : 'pelo trocânter menor'})</small></p>
          {av.discrepanciaCentroMm !== undefined && av.discrepanciaReferencia === 'trocanter-menor' && <p className="nota">Pelo centro da cabeça: {fmtSinal(av.discrepanciaCentroMm, 1, ` ${u}`)} (marco mais reprodutível segundo Meermans 2011). Diferença grande entre as duas sugere rotação ou deformidade femoral.</p>}
        </section>

        <section>
          <h3>Implantes <small className="edu">genéricos educacionais</small></h3>
          <div className="seg pequeno" role="group" aria-label="Aparência dos implantes">
            <span>Ver como</span>
            {(['molde', 'metal', 'radiografico'] as EstiloImplante[]).map((e) => (
              <button key={e} className={estiloImplante === e ? 'on' : ''} aria-pressed={estiloImplante === e} onClick={() => setEstiloImplante(e)}
                title={e === 'molde' ? 'Contorno, como o molde transparente sobre a radiografia' : e === 'metal' ? 'Implante com volume, revestimento poroso e cabeça polida' : 'Branco, como o implante aparece na radiografia pós-operatória'}>{NOME_ESTILO[e]}</button>
            ))}
          </div>
          <PainelAutomatico auto={auto} temImagem={!!imagem}
            aoPedir={() => setAuto({ fase: 'confirmar' })} aoConfirmar={() => void lerAutomatico()} aoFechar={() => setAuto(null)}
            podeDesfazer={auto?.fase === 'resultado' && !!auto.aplicado && hist[ativo].presente === auto.aplicado}
            aoDesfazer={() => { setHist((h) => ({ ...h, [ativo]: desfazer(h[ativo]) })); setAuto(null) }} />
          {!plano.cupula || !plano.haste ? (
            <button className="primario" onClick={posicionarImplantes}>Posicionar cúpula e haste</button>
          ) : (
            <>
              <div className="linha-impl">
                <span>Cúpula</span>
                <button onClick={() => trocarCupula(-1)}>−</button>
                <b>{plano.cupula.tamanho}</b><small title="Templating acerta ±1 tamanho em ~73–89% (Smith 2021)">faixa {tamanhoVizinho(modeloCupula(plano.cupula.modelo).tamanhos, plano.cupula.tamanho, -1).replace(" mm", "")}–{tamanhoVizinho(modeloCupula(plano.cupula.modelo).tamanhos, plano.cupula.tamanho, 1)}</small>
                <button onClick={() => trocarCupula(+1)}>+</button>
                <label className="check"><input type="checkbox" checked={plano.bloqueios.cupula} onChange={(e) => editar((p) => { p.bloqueios.cupula = e.target.checked; return p })} />🔒</label>
              </div>
              <label>Inclinação {plano.cupula.inclinacao}° <input type="range" min={20} max={65} step={0.5} value={plano.cupula.inclinacao} onChange={(e) => setRascunho({ ...plano, cupula: { ...plano.cupula!, inclinacao: +e.target.value } })} onPointerUp={() => rascunho && confirmar(rascunho)} /></label>
              <div className="linha-impl">
                <span>Haste</span>
                <button onClick={() => trocarHaste(-1)}>−</button>
                <b>{plano.haste.tamanho}</b><small title="Templating acerta ±1 tamanho em ~73–89% (Smith 2021)">faixa {tamanhoVizinho(modeloHaste(plano.haste.modelo).tamanhos, plano.haste.tamanho, -1)}–{tamanhoVizinho(modeloHaste(plano.haste.modelo).tamanhos, plano.haste.tamanho, 1)}</small>
                <button onClick={() => trocarHaste(+1)}>+</button>
                <label className="check"><input type="checkbox" checked={plano.bloqueios.haste} onChange={(e) => editar((p) => { p.bloqueios.haste = e.target.checked; return p })} />🔒</label>
              </div>
              <select value={plano.haste.modelo} onChange={(e) => editar((p) => { p.haste = { ...p.haste!, modelo: e.target.value }; return p })}>
                {CATALOGO.hastes.map((h) => <option key={h.id} value={h.id}>{h.nome}</option>)}
              </select>
              <div className="seg">
                {(['std', 'ho'] as const).map((v) => (
                  <button key={v} className={plano.haste!.variante === v ? 'on' : ''} onClick={() => editar((p) => { p.haste!.variante = v; return p })}>{v === 'std' ? 'Standard' : 'High offset'}</button>
                ))}
              </div>
              <div className="seg">
                {modeloHaste(plano.haste.modelo).comprimentosColo.map((c) => (
                  <button key={c.mm} className={plano.haste!.colo === c.mm ? 'on' : ''} onClick={() => editar((p) => { p.haste!.colo = c.mm; return p })}>{c.rotulo}</button>
                ))}
              </div>
              <div className="seg">
                <span>Cabeça</span>
                {CATALOGO.cabecasMm.map((c) => (
                  <button key={c} className={plano.haste!.cabecaMm === c ? 'on' : ''} onClick={() => editar((p) => { p.haste!.cabecaMm = c; return p })}>{c}</button>
                ))}
              </div>
              <div className="seg pequeno">
                <span>Ao trocar tamanho, manter</span>
                <button className={ancora === 'corte' ? 'on' : ''} onClick={() => setAncora('corte')}>nível do corte</button>
                <button className={ancora === 'cabeca' ? 'on' : ''} onClick={() => setAncora('cabeca')}>altura da cabeça</button>
              </div>
              <button className="fantasma" onClick={posicionarImplantes}>Reposicionar automaticamente</button>
            </>
          )}
        </section>

        {av.reducao && (
          <section>
            <h3>Redução virtual</h3>
            <table className="medidas">
              <tbody>
                <tr><td>Alteração do comprimento</td><td colSpan={2}><b>{fmtSinal(av.reducao.deltaComprimentoMm)}</b></td></tr>
                <tr className="forte"><td>Discrepância residual</td><td colSpan={2}><b>{fmtSinal(av.reducao.discrepanciaResidualMm)}</b></td></tr>
                <tr><td>Offset femoral</td><td>{fmt(av.pre[lo].offsetFemoralMm)}</td><td>→ {fmt(av.reducao.offsetFemoralMm)}</td></tr>
                <tr><td>Offset acetabular</td><td>{fmt(av.pre[lo].offsetAcetabularMm)}</td><td>→ {fmt(av.reducao.offsetAcetabularMm)}</td></tr>
                <tr className="forte"><td>Offset global</td><td>{fmt(av.pre[lo].offsetGlobalMm)}</td><td>→ {fmt(av.reducao.offsetGlobalMm)}</td></tr>
                <tr><td>vs. contralateral</td><td colSpan={2}>{fmtSinal(av.reducao.deltaOffsetGlobalVsContralateralMm)}</td></tr>
                <tr><td>Centro pós: altura ↑ linha</td><td colSpan={2}>{fmt(av.cupula?.alturaCentroMm)} <small>(antes {fmt(av.pre[lo].alturaCentroMm)})</small></td></tr>
                <tr><td>Centro pós → lágrima</td><td colSpan={2}>{fmt(av.cupula?.distanciaLagrimaMm)} <small>(antes {fmt(av.pre[lo].offsetAcetabularMm)})</small></td></tr>
                <tr><td>Centro: medialização</td><td colSpan={2}>{fmtSinal(av.cupula?.medializacaoMm)}</td></tr>
                <tr><td>Centro: superiorização</td><td colSpan={2}>{fmtSinal(av.cupula?.superiorizacaoMm)}</td></tr>
                <tr><td>Cobertura lateral (2D)</td><td colSpan={2}>{fmt(av.cupula?.coberturaLateralPct, 0, '%')}</td></tr>
                <tr><td>Corte → trocânter menor</td><td colSpan={2}>{fmt(av.haste?.distanciaCorteTrocanterMm)}</td></tr>
                <tr><td>Alinhamento da haste</td><td colSpan={2}>{av.haste?.alinhamentoGraus === undefined ? '—' : `${fmt(Math.abs(av.haste.alinhamentoGraus), 1, '°')} ${Math.abs(av.haste.alinhamentoGraus) < 0.05 ? 'neutro' : av.haste.alinhamentoGraus > 0 ? 'varo' : 'valgo'}`}</td></tr>
              </tbody>
            </table>
          </section>
        )}

        <section>
          <h3>Comparar planos</h3>
          <table className="medidas comparar">
            <thead><tr><th /><th>A</th><th>B</th><th>C</th></tr></thead>
            <tbody>
              {(
                [
                  ['Haste', (p: Plano) => (p.haste ? `${p.haste.tamanho} ${p.haste.variante.toUpperCase()}` : '—')],
                  ['Colo', (p: Plano) => (p.haste ? fmtSinal(p.haste.colo, 1, '') : '—')],
                  ['Cúpula', (p: Plano) => p.cupula?.tamanho.replace(' mm', '') ?? '—'],
                ] as [string, (p: Plano) => string][]
              ).map(([n, f]) => (
                <tr key={n}><td>{n}</td>{(['A', 'B', 'C'] as IdPlano[]).map((id) => <td key={id}>{f(hist[id].presente)}</td>)}</tr>
              ))}
              {(
                [
                  ['Δ comprimento', (a: Avaliacao) => fmtSinal(a.reducao?.deltaComprimentoMm, 1, '')],
                  ['Discrepância final', (a: Avaliacao) => fmtSinal(a.reducao?.discrepanciaResidualMm, 1, '')],
                  ['Offset global', (a: Avaliacao) => fmt(a.reducao?.offsetGlobalMm)],
                  ['Δ offset vs contra', (a: Avaliacao) => fmtSinal(a.reducao?.deltaOffsetGlobalVsContralateralMm, 1, '')],
                ] as [string, (a: Avaliacao) => string][]
              ).map(([n, f]) => (
                <tr key={n} className="forte"><td>{n}</td>{(['A', 'B', 'C'] as IdPlano[]).map((id) => <td key={id} className={id === ativo ? 'ativo' : ''}>{f(avs[id])}</td>)}</tr>
              ))}
            </tbody>
          </table>
          <small>Valores em mm. Diferenças geométricas 2D estimadas.</small>
        </section>

        {av.alertas.length > 0 && (
          <section className="alertas">
            <h3>Alertas</h3>
            <ul>{av.alertas.map((a) => <li key={a}>{a}</li>)}</ul>
          </section>
        )}
        <section className="limites">
          <p>
            Prova de conceito educacional. Implantes genéricos sem fabricante. Simulação bidimensional: não reproduz
            estabilidade, tensão de partes moles, impacto ou resultado funcional, e não foi validada clinicamente.
          </p>
          <p className="atalhos">
            Atalhos: arraste = mover · roda = zoom · Alt+arraste = mover a imagem · setas = 0,5 mm (Shift 2 mm) · + − tamanho da haste · [ ] cúpula · Q/E girar · Ctrl+Z/Y · F ajustar · Esc
          </p>
        </section>
      </aside>
      {relatorio !== false && (
        <Relatorio planos={(['A', 'B', 'C'] as IdPlano[]).map((id) => ({ id, plano: hist[id].presente, av: avs[id] }))} ativo={ativo} imagemUrl={relatorio} nomeImagem={imagem?.nome ?? ''} aoFechar={() => setRelatorio(false)} />
      )}
    </div>
  )
}

function dentro(p: Vec, poli: Vec[]): boolean {
  let c = false
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const a = poli[i], b = poli[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c
  }
  return c
}

void SEM_CALIBRACAO

/** Botão "Posicionar automaticamente", o aviso antes de aplicar e o relatório da leitura (confiança por marco). */
function PainelAutomatico({ auto, temImagem, aoPedir, aoConfirmar, aoFechar, podeDesfazer, aoDesfazer }: {
  auto: null | { fase: 'confirmar' } | { fase: 'lendo' } | { fase: 'resultado'; itens: ItemRelatorio[]; avisos: string[]; aplicado: Plano | null; ms: number }
  temImagem: boolean; aoPedir: () => void; aoConfirmar: () => void; aoFechar: () => void; podeDesfazer: boolean; aoDesfazer: () => void
}) {
  if (!auto) return (
    <button className="auto-botao" onClick={aoPedir} disabled={!temImagem} title="Lê a radiografia e sugere marcos, cúpula e haste. Experimental: confira tudo.">
      Posicionar automaticamente <small>experimental</small>
    </button>
  )
  if (auto.fase === 'confirmar') return (
    <div className="auto-caixa" role="alertdialog" aria-labelledby="auto-aviso">
      <p id="auto-aviso" className="auto-aviso"><b>⚠ {AVISO_AUTOMATICO}</b></p>
      <p className="nota">Lê a imagem aberta (sem rede neural, nada sai do aparelho): cabeças femorais, lágrimas, trocânter menor e eixo do canal; com a imagem calibrada, põe a cúpula no centro lido e a haste no eixo do canal, na altura do centro de rotação e no maior tamanho que cabe no canal. Substitui os marcos que achar com confiança; Desfazer volta tudo.</p>
      <div className="auto-botoes">
        <button onClick={aoFechar} autoFocus>Cancelar</button>
        <button className="on" onClick={aoConfirmar}>Posicionar assim mesmo</button>
      </div>
    </div>
  )
  if (auto.fase === 'lendo') return <div className="auto-caixa" role="status"><p className="nota">Lendo a imagem…</p></div>
  return (
    <div className="auto-caixa" role="status">
      <p className="auto-aviso"><b>⚠ {AVISO_AUTOMATICO}</b></p>
      {auto.itens.length > 0 && (
        <ul className="auto-itens">
          {auto.itens.map((i) => (
            <li key={i.marco} className={i.aplicado ? '' : 'fora'}>
              <span>{i.marco}</span>
              <b className={`conf-${nivelConfianca(i.confianca)}`}>{nivelConfianca(i.confianca)} · {Math.round(i.confianca * 100)}%</b>
              <small>{i.detalhe}{i.aplicado ? '' : ' · não aplicado (confiança baixa demais)'}</small>
            </li>
          ))}
        </ul>
      )}
      {auto.avisos.map((a) => <p key={a} className="nota auto-nota">{a}</p>)}
      <p className="nota">Confiança = quanto da imagem concorda com o marco (perfis válidos, borda no círculo); não é garantia de acerto. Leitura em {auto.ms} ms.</p>
      <div className="auto-botoes">
        {podeDesfazer && <button onClick={aoDesfazer}>↶ Desfazer a leitura</button>}
        <button onClick={aoFechar}>Fechar</button>
      </div>
    </div>
  )
}
