/**
 * Fratura transtrocantérica: leitura guiada de uma pelve em AP, para o R1 treinar o traçado.
 *
 * Abre com o EXEMPLO REAL: pelve em AP com fratura pertrocantérica não desviada à DIREITA (lado do título da
 * fonte; à esquerda da imagem), "Unverschobene pertrochantaere Femurfraktur rechts 79W - CR ap - 001"
 * (Hellerhoff, Wikimedia Commons, CC BY-SA 4.0). A imagem tem uma esfera de calibração, mas a fonte não diz o
 * diâmetro: o valor de partida (25 mm) é suposto e a escala é ESTIMADA. Ou abre uma radiografia da própria
 * pessoa (fica só na memória da aba; nada é enviado). O usuário calibra pela esfera e marca, à mão, a cabeça, o colo, o eixo
 * da diáfise, a cortical medial dos dois lados do traço e o próprio traço, e o mesmo no quadril do outro
 * lado. O núcleo só mede o que os pontos definem: escala, diâmetro da cabeça, ângulo entre o eixo do colo
 * e o eixo da diáfise (dos dois lados e a diferença) e a distância entre os dois pontos da cortical medial.
 *
 * Fora de propósito, até revisão clínica: classificação (AO/OTA 31A), estabilidade, metas de redução,
 * escolha ou posição de implante (haste cefalomedular, parafuso deslizante), distância ponta-ápice.
 * Nenhum valor tem faixa, alvo ou recomendação.
 */
import { BarraPlano } from '../ui/BarraPlano'
import { BarraExportar } from '../ui/BarraExportar'
import { useMemo, useRef, useState } from 'react'
import { anguloEntre, dist, esc, soma, sub, unit, vec, type Vec } from '../nucleo/geometria'
import { Alca, alcaMaisProxima, BarraDesfazer, DuasVistas, Linha, Painel, f1, useArraste, useNumeroSessao, LegendasDaImagem } from './ui'
import { ativo } from '../ativos'
import { chaveDaImagem } from './chaveImagem'
import { AVISO_LOCAL } from './ModuloFraturaRX'
import { dadosTranstrocanterica, type MedidasTranstrocanterica } from '../ui/dadosExportacao'
import { CreditoSobImagem, SobreImagem, URL_LICENCA_CC_BY_SA_4, infoExportacao, type ExemploReal } from './exemploReal'

export type ChTT = 'calA' | 'calB' | 'cabecaA' | 'cabecaB' | 'coloA' | 'coloB' | 'diafA' | 'diafB' | 'calcarA' | 'calcarB' | 'tracoA' | 'tracoB'
  | 'cabecaCA' | 'cabecaCB' | 'coloCA' | 'coloCB' | 'diafCA' | 'diafCB'

/**
 * Marcos de partida na radiografia real do exemplo (1434×1087). O quadril DIREITO (fraturado) fica à esquerda
 * da imagem e o esquerdo (íntegro) à direita. Leituras a olho, com grade e contraste realçado: o usuário confere
 * e corrige. Os pontos azuis vão às bordas da esfera de calibração da própria imagem (diâmetro não informado).
 */
export const INICIAL_TT: Record<ChTT, Vec> = {
  calA: vec(667, 1001), calB: vec(779, 1001),
  cabecaA: vec(240, 305), cabecaB: vec(360, 445), coloA: vec(215, 350), coloB: vec(228, 478),
  diafA: vec(116, 740), diafB: vec(90, 1000), calcarA: vec(212, 540), calcarB: vec(218, 582),
  tracoA: vec(108, 352), tracoB: vec(205, 560),
  cabecaCA: vec(1180, 295), cabecaCB: vec(1058, 420), coloCA: vec(1215, 370), coloCB: vec(1175, 468),
  diafCA: vec(1285, 740), diafCB: vec(1287, 1000),
}
const L0 = 1434, A0 = 1087
export const EXEMPLO_REAL_TT: ExemploReal = {
  lado: 'Direito', ladoNota: 'título da fonte; sem letra de lado na imagem, o quadril fraturado fica à esquerda dela',
  descricao: 'Radiografia real da pelve em AP com fratura pertrocantérica não desviada do fêmur direito, segundo o título da fonte (não há letra de lado na imagem; na AP padrão, o lado direito fica à esquerda de quem olha, e é ali que está o traço). O quadril esquerdo, íntegro, serve para comparar. Sem identificação (sem nome, data nem instituição). Há uma esfera de calibração, mas a fonte não informa o diâmetro: 25 mm é um valor suposto e a escala é estimada. Os pontos de partida são leituras aproximadas.',
  escala: 'pela esfera de calibração da imagem, com diâmetro suposto (a fonte não informa o diâmetro)',
  credito: {
    curto: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0',
    exportacao: 'Radiografia: Hellerhoff, "Unverschobene pertrochantaere Femurfraktur rechts 79W - CR ap - 001", Wikimedia Commons, CC BY-SA 4.0',
    url: 'https://commons.wikimedia.org/wiki/File:Unverschobene_pertrochantaere_Femurfraktur_rechts_79W_-_CR_ap_-_001.jpg',
    licenca: 'CC BY-SA 4.0', licencaUrl: URL_LICENCA_CC_BY_SA_4,
    autoria: 'Hellerhoff', obra: '"Unverschobene pertrochantaere Femurfraktur rechts 79W - CR ap - 001", Wikimedia Commons, imagem inteira',
  },
}
/** Primeira etapa no exemplo real: a esfera existe, mas o diâmetro não é informado pela fonte. */
const TEXTO_CALIBRAR_REAL = 'leve os dois pontos azuis às bordas opostas da esfera de calibração. A fonte desta radiografia não informa o diâmetro da esfera: 25 mm é um valor suposto, então a escala é estimada e os milímetros saem aproximados. Os ângulos não dependem dela.'

/** Etapas do exemplo guiado: cada uma diz o que marcar e quais pontos são dela. */
/** `acao`: frase curta que cabe inteira no "Próximo passo" mesmo a 200%; `lado`: qual quadril a vista ampliada mostra. */
export const ETAPAS_TT: { titulo: string; acao: string; lado: 'fraturado' | 'outro'; marcos: ChTT[]; texto: string }[] = [
  { titulo: 'Calibrar', acao: 'Calibre pela esfera.', lado: 'fraturado', marcos: ['calA', 'calB'], texto: 'leve os dois pontos azuis às bordas opostas da esfera de calibração e confira o diâmetro dela no painel (no exemplo, 25 mm).' },
  { titulo: 'Cabeça femoral', acao: 'Marque a cabeça.', lado: 'fraturado', marcos: ['cabecaA', 'cabecaB'], texto: 'no lado fraturado, ponha os dois pontos verdes em bordas opostas da cabeça: o meio deles é o centro.' },
  { titulo: 'Colo', acao: 'Marque as duas corticais à mesma distância do centro da cabeça.', lado: 'fraturado', marcos: ['coloA', 'coloB'], texto: 'marque as corticais superior e inferior do colo, à mesma distância do centro da cabeça. O meio delas e o centro da cabeça dão o eixo do colo.' },
  { titulo: 'Eixo da diáfise', acao: 'Marque a diáfise.', lado: 'fraturado', marcos: ['diafA', 'diafB'], texto: 'ponha os dois pontos no meio da diáfise do fragmento distal, um mais alto e outro mais baixo.' },
  { titulo: 'Cortical medial', acao: 'Marque as duas corticais.', lado: 'fraturado', marcos: ['calcarA', 'calcarB'], texto: 'marque a cortical medial do fragmento proximal e a do distal, uma de cada lado do traço: o painel mostra a distância entre elas.' },
  { titulo: 'Traço', acao: 'Siga o meio do traço da borda lateral à medial.', lado: 'fraturado', marcos: ['tracoA', 'tracoB'], texto: 'marque entre as bordas dos fragmentos, nas duas extremidades do traço. Confira se a reta acompanha o traço onde cruza a parede lateral.' },
  { titulo: 'Lado contralateral', acao: 'Marque o outro lado.', lado: 'outro', marcos: ['cabecaCA', 'cabecaCB', 'coloCA', 'coloCB', 'diafCA', 'diafCB'], texto: 'a vista ampliada passa para o outro quadril: repita cabeça, colo e diáfise ali para comparar os ângulos. "Ver o lado fraturado" alterna as vistas sem mexer nos pontos.' },
  { titulo: 'Conferir e exportar', acao: 'Confira e exporte.', lado: 'fraturado', marcos: [], texto: 'leia as medidas no painel, salve o plano e exporte o PNG ou o relatório. A classificação e a conduta são suas.' },
]
const ETAPA_DO: Partial<Record<ChTT, number>> = {}
ETAPAS_TT.forEach((e, i) => e.marcos.forEach((m) => { ETAPA_DO[m] = i }))

const ROT: Record<ChTT, string> = {
  calA: 'esfera, borda 1', calB: 'esfera, borda 2', cabecaA: 'cabeça, borda 1', cabecaB: 'cabeça, borda 2', coloA: 'colo superior', coloB: 'colo inferior', diafA: 'diáfise alta', diafB: 'diáfise baixa',
  calcarA: 'cortical proximal', calcarB: 'cortical distal', tracoA: 'traço, ponta lateral', tracoB: 'traço, ponta medial',
  cabecaCA: 'cabeça, borda 1 (outro lado)', cabecaCB: 'cabeça, borda 2 (outro lado)', coloCA: 'colo superior (outro lado)', coloCB: 'colo inferior (outro lado)', diafCA: 'diáfise alta (outro lado)', diafCB: 'diáfise baixa (outro lado)',
}
const COR = (c: ChTT) => c.startsWith('cal') && !c.startsWith('calcar') ? '#7fd3ff' : c.startsWith('traco') ? 'var(--erro)' : c.startsWith('calcar') ? 'var(--ouro)' : c.endsWith('CA') || c.endsWith('CB') ? '#9aa7b0' : 'var(--verdete-claro)'

const meio = (a: Vec, b: Vec) => vec((a.x + b.x) / 2, (a.y + b.y) / 2)
const vecDe = (q: { x: number; y: number }) => vec(q.x, q.y)

/** Medidas que os pontos definem (sem alvo, faixa ou recomendação). */
export function medirTranstrocanterica(p: Record<ChTT, Vec>, marcadorMm: number): MedidasTranstrocanterica {
  const dCal = dist(p.calA, p.calB)
  const mmPx = dCal > 0 ? marcadorMm / dCal : NaN
  const lado = (cA: Vec, cB: Vec, oA: Vec, oB: Vec, dA: Vec, dB: Vec) => {
    const centro = meio(cA, cB)
    return { centro, diametroMm: dist(cA, cB) * mmPx, cdGraus: anguloEntre(sub(centro, meio(oA, oB)), sub(dB, dA)) }
  }
  const f = lado(p.cabecaA, p.cabecaB, p.coloA, p.coloB, p.diafA, p.diafB)
  const c = lado(p.cabecaCA, p.cabecaCB, p.coloCA, p.coloCB, p.diafCA, p.diafCB)
  return {
    mmPx, marcadorMm,
    cabecaMm: f.diametroMm, cdGraus: f.cdGraus,
    cabecaContraMm: c.diametroMm, cdContraGraus: c.cdGraus,
    diferencaCdGraus: f.cdGraus - c.cdGraus,
    corticalMedialMm: dist(p.calcarA, p.calcarB) * mmPx,
  }
}

interface Imagem { url: string; largura: number; altura: number; nome: string; arquivo?: File; real?: ExemploReal; sessao: string }
export const EXEMPLO_TT: Imagem = { url: ativo('casos/transtrocanterica-direita-ap.jpg'), largura: L0, altura: A0, nome: 'exemplo real', real: EXEMPLO_REAL_TT, sessao: 'tt:real-v1' }
const CHAVE_EXEMPLO = 'oq-sp-tt:exemplo-aberto'
let ultimaImagem: Imagem | null = null

export function ModuloTranstrocanterica() {
  const [img, setImgEstado] = useState<Imagem | null>(() => {
    if (ultimaImagem) return ultimaImagem
    try { return sessionStorage.getItem(CHAVE_EXEMPLO) === '0' ? null : EXEMPLO_TT } catch { return EXEMPLO_TT }
  })
  const setImg = (i: Imagem) => {
    ultimaImagem = i; setImgEstado(i)
    try { sessionStorage.setItem(CHAVE_EXEMPLO, i.real ? '1' : '0') } catch { /* sem sessão */ }
  }
  const [erro, setErro] = useState<string | null>(null)
  const abrir = (f: File) => {
    const url = URL.createObjectURL(f); const el = new Image()
    el.onload = () => { void chaveDaImagem(f, el.naturalWidth, el.naturalHeight).then((k) => { setErro(null); setImg({ url, largura: el.naturalWidth, altura: el.naturalHeight, nome: f.name, arquivo: f, sessao: `tt:${k}` }) }) }
    el.onerror = () => { URL.revokeObjectURL(url); setErro('Não foi possível abrir este arquivo como imagem. Nada foi trocado.') }
    el.src = url
  }
  const botao = <label className="botao">{img && !img.real ? 'Trocar a radiografia' : 'Abrir radiografia da pelve (AP)'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) abrir(f) }} /></label>
  if (!img) return (
    <div className="modulo vazio">
      <div className="vazio-centro">
        <h2>Fratura transtrocantérica</h2>
        <button type="button" className="primario" onClick={() => setImg(EXEMPLO_TT)}>Abrir o exemplo (radiografia real, fratura à direita)</button>
        {botao}
        <p className="nota aviso-local">{AVISO_LOCAL}</p>
        {erro && <p className="aviso" role="alert">{erro}</p>}
      </div>
    </div>
  )
  return <ComImagem key={img.sessao} img={img} botao={botao} voltarAoExemplo={img.real ? null : <button type="button" onClick={() => setImg(EXEMPLO_TT)}>Usar o exemplo (RX real)</button>} erro={erro} />
}

function inicial(w: number, h: number): Record<ChTT, Vec> {
  const r = {} as Record<ChTT, Vec>
  for (const c of Object.keys(INICIAL_TT) as ChTT[]) r[c] = vec((INICIAL_TT[c].x / L0) * w, (INICIAL_TT[c].y / A0) * h)
  return r
}
const limitar = (v: number, a: number, b: number, padrao: number) => (Number.isFinite(v) && v >= a && v <= b ? v : padrao)

function ComImagem({ img, botao, voltarAoExemplo, erro }: { img: Imagem; botao: React.ReactNode; voltarAoExemplo: React.ReactNode; erro: string | null }) {
  const marcos0 = useMemo(() => inicial(img.largura, img.altura), [img.largura, img.altura])
  const a = useArraste<ChTT>(marcos0, img.sessao)
  const p = a.p
  const [marcadorBruto, setMarcador] = useNumeroSessao(`${img.sessao}:marcador`, 25)
  const marcadorMm = limitar(marcadorBruto, 5, 100, 25)
  const [etapaBruta, setEtapa] = useNumeroSessao(`${img.sessao}:etapa`, 0)
  const etapa = limitar(Math.round(etapaBruta), 0, ETAPAS_TT.length - 1, 0)
  const m = useMemo(() => medirTranstrocanterica(p, marcadorMm), [p, marcadorMm])
  const e = ETAPAS_TT[etapa]
  // quadril da vista ampliada: segue a etapa (7 = outro lado) e o usuário alterna; só muda o enquadramento
  const [ladoBruto, setLadoZoom] = useNumeroSessao(`${img.sessao}:lado-zoom`, e.lado === 'outro' ? 1 : 0)
  const ladoZoom: 'fraturado' | 'outro' = ladoBruto === 1 ? 'outro' : 'fraturado'
  const irEtapa = (i: number) => { setEtapa(i); setLadoZoom(ETAPAS_TT[i].lado === 'outro' ? 1 : 0) }
  // ponto ativo: o último tocado, focado ou escolhido no painel (os ajustes finos movem só ele)
  const [ativo, setAtivo] = useState<ChTT | null>(null)
  // o foco que vem logo depois de um toque ou clique não decide o ativo (quem decide é o ponto mais perto do dedo)
  const tocouEm = useRef(0)
  const ativoValido = ativo && (ETAPA_DO[ativo] === etapa) ? ativo : (e.marcos[0] ?? null)
  const dados = dadosTranstrocanterica({ m, real: img.real ? infoExportacao(img.real) : undefined, etapa: e.titulo })
  const textoEtapa = (i: number) => (img.real && i === 0 ? TEXTO_CALIBRAR_REAL : ETAPAS_TT[i].texto)

  const reta = (q: Vec, s: Vec, ext: number) => { const d = unit(sub(s, q)); const x = soma(q, esc(d, -ext)), y = soma(s, esc(d, ext)); return { x1: x.x, y1: x.y, x2: y.x, y2: y.y } }
  const cabeca = meio(p.cabecaA, p.cabecaB), cabecaC = meio(p.cabecaCA, p.cabecaCB)
  const colo = meio(p.coloA, p.coloB), coloC = meio(p.coloCA, p.coloCB)
  // no exemplo real, o lado vem do título da fonte (fratura à direita do paciente, à esquerda da imagem); numa imagem importada não se infere o lado:
  // a vista diz só se é o quadril à esquerda ou à direita da imagem
  const naEsquerda = ladoZoom === 'fraturado'
  // enquadramento da vista ampliada: na etapa (e no lado dela) cerca os pontos de partida da etapa, com folga;
  // fora disso, o quadril escolhido. Usa os pontos de partida, não os atuais: arrastar não faz a vista pular.
  const { zoom, meia } = useMemo(() => {
    // fora da etapa, enquadra o quadril escolhido pelos pontos de partida dele (cabeça, colo e início da diáfise)
    const doLado: ChTT[] = naEsquerda ? ['cabecaA', 'cabecaB', 'coloA', 'coloB', 'calcarB'] : ['cabecaCA', 'cabecaCB', 'coloCA', 'coloCB']
    const cx = doLado.reduce((t, c) => t + marcos0[c].x, 0) / doLado.length, cy = doLado.reduce((t, c) => t + marcos0[c].y, 0) / doLado.length
    const padrao = { zoom: vec(cx, cy + 0.06 * img.altura), meia: 0.2 * img.largura }
    if (!e.marcos.length || e.lado !== ladoZoom) return padrao
    const xs = e.marcos.map((c) => marcos0[c].x), ys = e.marcos.map((c) => marcos0[c].y)
    const folga = 0.07 * img.largura
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    const m = Math.min(0.32 * img.largura, Math.max(0.09 * img.largura, (x1 - x0) / 2 + folga, (y1 - y0 + 2 * folga) / 1.875))
    // o viewBox vai de y − 0.875·meia a y + meia: o centro fica um pouco abaixo do meio da caixa
    return { zoom: vec((x0 + x1) / 2, (y0 + y1) / 2 - 0.0625 * m), meia: m }
  }, [e, ladoZoom, naEsquerda, marcos0, img.largura, img.altura])
  const nomeZoom = img.real
    ? (naEsquerda ? 'Quadril direito (fraturado) ampliado' : 'Quadril esquerdo (outro lado) ampliado')
    : (naEsquerda ? 'Quadril à esquerda da imagem, ampliado' : 'Quadril à direita da imagem, ampliado')
  const curtoZoom = img.real ? (naEsquerda ? 'Quadril D' : 'Quadril E') : (naEsquerda ? 'Esquerda' : 'Direita')
  const alternarLado = <button type="button" className="alternar-lado" aria-pressed={!naEsquerda} onClick={() => setLadoZoom(naEsquerda ? 1 : 0)}>{img.real ? (naEsquerda ? 'Ampliar o outro lado (E)' : 'Ver o lado fraturado (D)') : (naEsquerda ? 'Ampliar o quadril à direita da imagem' : 'Ampliar o quadril à esquerda da imagem')}</button>
  const mover1 = (d: Vec) => { if (ativoValido) a.teclar(ativoValido)(d) }
  return (
    <div className="modulo">
      <DuasVistas mover={a.mover} soltar={a.soltar} cancelar={a.cancelar} joelho={zoom} geral={`0 0 ${img.largura} ${img.altura}`} meia={meia} kZoom={0.55} chave="trauma-transtrocanterica"
        nomeGeral="Pelve inteira" nomeZoom={nomeZoom} curtoGeral="Pelve" curtoZoom={curtoZoom}
        selo={img.real ? { curto: 'RX real', longo: 'radiografia real de fonte aberta (crédito sob a imagem), fratura do fêmur direito' } : undefined}
        rodape={img.real ? <CreditoSobImagem ex={img.real} /> : undefined}
        proximo={<><span className="acao-curta">{etapa + 1}/{ETAPAS_TT.length} · {e.acao}</span> {textoEtapa(etapa)}</>}
        cena={(k) => <>
          <image href={img.url} x={0} y={0} width={img.largura} height={img.altura} />
          <line className="regua" x1={p.calA.x} y1={p.calA.y} x2={p.calB.x} y2={p.calB.y} />
          <circle className="contorno-cabeca" cx={cabeca.x} cy={cabeca.y} r={dist(p.cabecaA, p.cabecaB) / 2} />
          <circle className="contorno-cabeca contra" cx={cabecaC.x} cy={cabecaC.y} r={dist(p.cabecaCA, p.cabecaCB) / 2} />
          <line className="eixo-f" {...reta(colo, cabeca, 40)} />
          <line className="eixo-f" {...reta(p.diafA, p.diafB, 120)} />
          <line className="eixo-f contra" {...reta(coloC, cabecaC, 40)} />
          <line className="eixo-f contra" {...reta(p.diafCA, p.diafCB, 120)} />
          <line className="corte" x1={p.tracoA.x} y1={p.tracoA.y} x2={p.tracoB.x} y2={p.tracoB.y} />
          <line className="articular" x1={p.calcarA.x} y1={p.calcarA.y} x2={p.calcarB.x} y2={p.calcarB.y} />
          {(Object.keys(p) as ChTT[]).map((c) => {
            const daEtapa = ETAPA_DO[c] === etapa
            const eAtivo = daEtapa && c === ativoValido
            // rótulo em todos os pontos da etapa que têm nome próprio (cortical proximal e distal, colo sup. e inf.)
            const comNome = daEtapa && (c.endsWith('A') || c === 'coloB' || c === 'calcarB' || c === 'coloCB')
            return <g key={c} className={[daEtapa ? 'alca-etapa' : ETAPA_DO[c] !== undefined && e.marcos.length ? 'alca-fora-etapa' : '', eAtivo ? 'alca-ativa' : ''].join(' ').trim() || undefined}
              data-marco={c}
              onFocus={() => { if (Date.now() - tocouEm.current > 400) setAtivo(c) }}
              onPointerDownCapture={(ev) => {
                // o mesmo critério do arraste: no toque, vence o ponto mais perto do dedo
                tocouEm.current = Date.now()
                const s = (ev.target as SVGElement).ownerSVGElement; const mtx = s?.getScreenCTM()
                if (ev.pointerType === 'mouse' || !s || !mtx) { setAtivo(c); return }
                const pt = s.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY
                setAtivo(alcaMaisProxima(c, vecDe(pt.matrixTransform(mtx.inverse())), p))
              }}>
              <Alca k={k} p={p[c]} onDown={a.pegar(c)} nome={`${ROT[c]}${eAtivo ? ', ponto ativo' : ''}`} aoTeclado={a.teclar(c)} cor={COR(c)} rotulo={comNome ? `${ROT[c].replace(" (outro lado)", "")}${eAtivo && e.marcos.length > 1 ? ' ●' : ''}` : undefined} />
            </g>
          })}
        </>} />
      <aside>
        <BarraExportar dados={dados} />
        <BarraPlano chaveSessao={img.sessao} esperado={{ modulo: 'fratura-transtrocanterica', nomeModulo: 'Fratura transtrocantérica', caso: img.real ? 'exemplo-real-tt-v1' : `imagem-local-${img.largura}x${img.altura}`, nomeCaso: img.real ? 'exemplo real (fêmur direito)' : 'sua radiografia', lado: null, marcos: Object.keys(marcos0), numeros: { marcador: [5, 100] }, opcoes: {}, imagem: { largura: img.largura, altura: img.altura }, imagemLocal: !img.real,
          segmentos: [['calA', 'calB'], ['diafA', 'diafB'], ['diafCA', 'diafCB'], ['cabecaA', 'cabecaB'], ['cabecaCA', 'cabecaCB']],
          ensaio: (mm, n) => medirTranstrocanterica(mm as Record<ChTT, Vec>, n.marcador).cdGraus }}
          valores={() => ({ marcos: a.p, numeros: { marcador: marcadorMm }, opcoes: {} })}
          padrao={{ marcos: marcos0, numeros: { marcador: 25 }, opcoes: {} }}
          marcos={a} bytesImagem={img.arquivo ? () => img.arquivo!.arrayBuffer() : undefined}
          aplicarValores={(v) => setMarcador(v.numeros.marcador)} />
        <BarraDesfazer a={a} />
        <Painel titulo="Exemplo guiado">
          {img.real && <p className="nota" role="note"><b>Radiografia real, fratura do fêmur direito</b> (à esquerda da imagem; lado do título da fonte), de fonte aberta; o crédito fica sob a imagem e sai no PNG e no relatório. Os pontos de partida são leituras aproximadas: confira e corrija. Os valores servem para treinar o traçado, não são referência clínica.</p>}
          {img.real && <SobreImagem ex={img.real} />}
          <ol className="etapas-tt">
            {ETAPAS_TT.map((x, i) => <li key={x.titulo} aria-current={i === etapa ? 'step' : undefined}><button type="button" className={i === etapa ? 'on' : ''} onClick={() => irEtapa(i)}>{i + 1}. {x.titulo}</button></li>)}
          </ol>
          <p className="nota" aria-live="polite"><b>Etapa {etapa + 1}:</b> {textoEtapa(etapa)}</p>
          <div className="barra-plano">
            <button type="button" disabled={etapa === 0} onClick={() => irEtapa(etapa - 1)}>← Etapa anterior</button>
            <button type="button" className="primario" disabled={etapa === ETAPAS_TT.length - 1} onClick={() => irEtapa(etapa + 1)}>Próxima etapa →</button>
          </div>
          <div className="barra-plano">{alternarLado}</div>
          {e.marcos.length > 0 && (
            <div className="ponto-ativo" role="group" aria-label="Ponto ativo e ajuste fino">
              <p className="nota" aria-live="polite">Ponto ativo: <b>{ativoValido ? ROT[ativoValido] : '—'}</b>. Toque no ponto, use Tab ou escolha abaixo; as setas movem só o ativo.</p>
              <div className="seg">
                {e.marcos.map((c) => <button key={c} type="button" aria-pressed={c === ativoValido} className={c === ativoValido ? 'on' : ''} onClick={() => setAtivo(c)}>{ROT[c]}</button>)}
              </div>
              <div className="ajuste-fino">
                <button type="button" aria-label="Mover o ponto ativo 1 px para a esquerda" onClick={() => mover1(vec(-1, 0))}>←</button>
                <button type="button" aria-label="Mover o ponto ativo 1 px para cima" onClick={() => mover1(vec(0, -1))}>↑</button>
                <button type="button" aria-label="Mover o ponto ativo 1 px para baixo" onClick={() => mover1(vec(0, 1))}>↓</button>
                <button type="button" aria-label="Mover o ponto ativo 1 px para a direita" onClick={() => mover1(vec(1, 0))}>→</button>
              </div>
            </div>
          )}
          <p className="nota">Os pontos começam numa posição de partida. Arraste com o dedo ou o mouse; no teclado, Tab até o ponto e as setas. Os pontos da etapa atual ficam destacados e com nome.</p>
        </Painel>
        <Painel titulo="Calibração">
          <label className="campo">Diâmetro da esfera <input type="number" min={5} max={100} step={0.5} value={marcadorMm} onChange={(ev) => setMarcador(+ev.target.value)} /> mm</label>
          <Linha k={img.real ? 'Escala estimada' : 'Escala'} v={Number.isFinite(m.mmPx) ? `${m.mmPx.toFixed(3).replace('.', ',')} mm/px` : '—'} nota="diâmetro informado ÷ distância entre os dois pontos azuis" />
          {img.real && <p className="aviso">A fonte desta radiografia não informa o diâmetro da esfera: 25 mm é um valor <b>suposto</b>, então a escala é estimada e todos os milímetros são aproximados. Os ângulos não dependem dela.</p>}
          <p className="nota">Sem esfera na sua imagem, use outro objeto de tamanho conhecido na mesma altura do osso. Os ângulos não dependem da escala; os milímetros dependem.</p>
        </Painel>
        <Painel titulo="Medidas (só o que os pontos definem)">
          <Linha k="Ângulo colo-diáfise, lado fraturado" v={`${f1(m.cdGraus)}°`} nota="entre o eixo do colo (meio do colo → centro da cabeça) e o eixo da diáfise do fragmento distal" />
          <Linha k="Ângulo colo-diáfise, outro lado" v={`${f1(m.cdContraGraus)}°`} />
          <Linha k="Diferença entre os lados" v={`${m.diferencaCdGraus >= 0 ? '+' : '−'}${f1(Math.abs(m.diferencaCdGraus))}°`} nota="lado fraturado menos o outro lado" />
          <Linha k="Diâmetro da cabeça" v={`${f1(m.cabecaMm)} mm`} nota={`outro lado: ${f1(m.cabecaContraMm)} mm`} />
          <Linha k="Distância na cortical medial" v={`${f1(m.corticalMedialMm)} mm`} nota="entre os dois pontos marcados, um de cada lado do traço" />
          <p className="nota">Nenhuma faixa, alvo ou recomendação: a classificação, a estabilidade e a escolha do implante não são feitas aqui e dependem de revisão clínica.</p>
        </Painel>
        <Painel titulo="Imagem">
          <div className="barra-plano">{botao}{voltarAoExemplo}</div>
          <p className="nota aviso-local">{AVISO_LOCAL}</p>
          {erro && <p className="aviso" role="alert">{erro}</p>}
        </Painel>
        <p className="nota">{img.real ? 'Radiografia real de fonte aberta (CC BY-SA 4.0), sem identificação.' : 'A imagem fica só neste aparelho.'} Educacional; não validado clinicamente.</p>
        <LegendasDaImagem />
      </aside>
    </div>
  )
}
