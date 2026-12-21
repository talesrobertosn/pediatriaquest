import { checklistPlaca } from '../checklist/placa'
import { comReferencia, linhasReferencia } from '../linhasReferencia'
import { useEscalaDoArquivo } from '../calibrarImagem'
import { medirNaCorticalMarcada, montarPlacaAnatomica } from '../../nucleo/placaAnatomica'
import { useCatalogoPlaca } from '../placa/CatalogoPlaca'
/**
 * Redução do planalto tibial. Os pontos de partida vêm de INICIAL_FX.
 * O desnível das pontas do fragmento e o degrau entre os lábios do traço são medidas distintas.
 * A placa é desenhada como molde (contorno com furos), nunca como linha.
 */
import { SEM_REFERENCIA } from '../laudo/referencias'
import { SugestoesPlanalto } from './SugestoesTamanho'
import { cartaoErro, incertezaDuasPontas } from '../calibracao'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { escalarPontos, lerRadiografia, type RxPropria } from '../arquivo'
import { AvisoMarcar, OPACIDADE_SUGESTAO, RESUMO_MARCAR, semMarcos } from '../sugestao'
import { exportarPng, type FormatoLaudo, exportarRelatorio } from '../exportar'
import { medidasEmTexto } from '../laudo/Laudo'
import { textoProntuarioGenerico } from '../laudo/prontuario'
import { dist, esc, ponto, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import { INICIAL_FX, type ChFX as ChFXBase } from '../../modulos/ModuloFraturaRX'
import { sugerirComprimento } from '../../nucleo/placas'
import { CASO_AFUNDAMENTO } from '../../modulos/casoPlanaltoAfundamento'
import { useArraste, useNumeroSessao } from '../../modulos/ui'
import { usePontosVoltar } from '../voltarMarcacao'
import { nomeMarco } from '../../modulos/nomesMarcos'
import { AnelAlvo, cap, RotulosMarcar } from './coresMarcar'
import { useMiraManual } from '../fraturas/MiraManual'
import { AvisoToque, PainelAlvo } from './PainelAlvo'
import { ativo } from '../../ativos'
import { Cartoes, Dock, Instrucao, Passo, Tela, Termo, proximoVisivel, useFeitos, useModo, type Ferramenta, type Medida } from '../Tela'
import { ConsultaSuprimed } from './ConsultaSuprimed'
import { Etiqueta, Marco, MOLDE, Traco, VisorSvg, type Regiao } from '../VisorSvg'
import { FuroPerfil, Parafuso, PlacaMolde } from '../moldes/implantes'
import { Icone } from '../icones'
import { useTutorial } from '../tutorial/Tutorial'
import { fonteDeEtapas } from '../tutorial/fontes'
import { fraseEspecifica } from '../tutorial/frases'
import { AVISO_AFUNDAMENTO, compararDegrauPlanalto, CRITERIOS_PLANALTO } from '../laudo/criteriosPlanalto'
import { alargamentoExibido, alargamentoLateral, inclinacaoFragmento, projecaoPlanalto } from '../../nucleo/planaltoTibial'
import { degrauEGap } from '../../nucleo/radioDistal'
import { aj } from '../ajuda'
import { COR, f1, fs } from '../joelho/comum'
import { useMedirTreino } from '../motor/MedirTreino'

/** os marcos do módulo antigo e a dobra da placa (ponto da cortical lateral na metáfise, onde ela se curva) */
type ChFX = ChFXBase | 'placaM' | 'labioFixo' | 'labioMovel'
const nomePonto = (id: ChFX) => id === 'labioFixo' ? 'Borda íntegra do traço' : id === 'labioMovel' ? 'Borda oposta do traço' : nomeMarco(id)
const PASSOS = ['Calibrar', 'Marcar', 'Corticais', 'Placa', 'Conferir']
const FRASES = [
  'Leve os pontos azuis às bordas do planalto e informe a largura.',
  '',
  'Cinza: a cortical da placa (lateral, com o ponto do meio na curva da metáfise) e a cortical oposta.',
  'A placa aparece de perfil, fina, por fora da cortical. Confira cada parafuso.',
  'Leia as medidas. A classificação e a conduta são suas.',
]
const MEDIR: { id: string; rot: string; frase: string; marcos: ChFX[] }[] = [
  { id: 'frag', rot: 'Fragmento', frase: 'Trace a superfície íntegra da espinha para a fíbula. Depois marque as pontas do fragmento.', marcos: ['refA', 'refB', 'fragA', 'fragB'] },
  { id: 'alarg', rot: 'Borda lateral', frase: 'No lado da fíbula, marque o limite externo da tíbia e depois o epicôndilo do fêmur.', marcos: ['bordaTibia', 'bordaFemur'] },
  { id: 'degrau', rot: 'Degrau e fenda', frase: 'Opcional. Toque nas duas bordas do mesmo traço articular. Se não as distinguir, pule.', marcos: ['labioFixo', 'labioMovel'] },
]
/** a cor de cada medida no passo Marcar: a mesma do traço principal, do botão da etapa e do número do painel */
const COR_MEDIR: Record<string, string> = { frag: COR.corte, alarg: COR.marco, degrau: '#9a62cc' }
const CORTICAIS: ChFX[] = ['placaA', 'placaM', 'placaB', 'opostaA', 'opostaB']
const COR_FX: Record<ChFX, string> = {
  labioFixo: COR_MEDIR.degrau, labioMovel: COR_MEDIR.degrau,
  refA: '#5fd0a0', refB: '#5fd0a0', fragA: COR.corte, fragB: COR.corte, bordaTibia: COR.marco, bordaFemur: COR.marco,
  placaA: '#b9c3c8', placaM: '#b9c3c8', placaB: '#b9c3c8', opostaA: '#b9c3c8', opostaB: '#b9c3c8', largA: COR.calib, largB: COR.calib,
}
const DICA = {
  margem: 'Quanto os parafusos da diáfise e da metáfise passam da cortical oposta. Os dois subcondrais param 5 mm antes dela.',
}
/** espessura da placa vista de perfil (regra do modelo educacional, sem fonte) */
const ESP_PLACA_MM = 3.5
const CREDITO = CASO_AFUNDAMENTO.credito
// Ponto de partida da v2 (rodada 11): o 1º ponto da cortical sobe para logo abaixo do rebordo lateral (y 750 → 728),
// e a jangada (8% e 22% da placa, regra inalterada) fica mais perto do subcondral, sob o fragmento afundado.
// Rodada 14 (revisão do PC): a placa reta atravessava a metáfise. A cortical lateral é côncava: a placa agora é
// moldada numa curva pelos três pontos da cortical (o do meio na curva da metáfise, lido na imagem com grade).
const INICIAL_V2: Record<ChFX, Vec> = { ...INICIAL_FX, labioFixo: vec(0, 0), labioMovel: vec(0, 0), placaA: vec(1042, 728), placaM: vec(1010, 872) }

/**
 * Folga do lado da placa (lateral): no celular a coluna de zoom fica na borda direita e escondia a placa e as cabeças
 * dos parafusos. Só enquadramento.
 */
function comFolgaDaPlaca(r: Regiao, p: Record<ChFX, Vec>): Regiao {
  const f = 0.22 * r.w
  return p.placaA.x >= p.opostaA.x ? { ...r, w: r.w + f } : { ...r, x: r.x - f, w: r.w + f }
}

/** Caixa que contém os pontos, com folga e tamanho mínimo (só enquadramento). */
function caixa(pts: Vec[], folga: number, min: number): Regiao {
  const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y)
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = Math.max(min, x1 - x0) * (1 + folga), h = Math.max(min * 0.6, y1 - y0) * (1 + folga)
  x0 = cx - w / 2; x1 = cx + w / 2; y0 = cy - h / 2; y1 = cy + h / 2
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

/** Curva da cortical da placa: quadrática que passa por A, M (no meio) e B, em pontos amostrados. */
function curvaCortical(a: Vec, m: Vec, b: Vec, n = 24): Vec[] {
  const c = sub(esc(m, 2), esc(soma(a, b), 0.5))
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t
    return soma(soma(esc(a, u * u), esc(c, 2 * u * t)), esc(b, t * t))
  })
}

/**
 * Molde da placa de suporte DE PERFIL, como ela aparece no AP: faixa fina (a espessura) por fora da cortical
 * marcada, moldada na curva dela (três pontos), com as pontas arredondadas. Só desenho e a posição das entradas.
 */
function moldePlaca(a: Vec, m: Vec, b: Vec, lado: Vec, mmPx: number) {
  const px = (mm: number) => mm / mmPx
  const pts = curvaCortical(a, m, b)
  // normal de cada ponto apontando para dentro do osso (lado da cortical oposta)
  const normais = pts.map((q, i) => {
    const u = unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]))
    const n = vec(-u.y, u.x)
    return ponto(n, sub(lado, q)) < 0 ? esc(n, -1) : n
  })
  const e = px(ESP_PLACA_MM), r = e / 2
  const dentro = pts, fora = pts.map((q, i) => soma(q, esc(normais[i], -e)))
  // pontas arredondadas: meia-volta da face interna à externa, para fora da placa
  const ponta = (i: number, sentido: Vec, de: number, ate: number) => {
    const c = soma(pts[i], esc(normais[i], -r))
    return Array.from({ length: 7 }, (_, k) => {
      const t = de + ((ate - de) * (k + 1)) / 8
      return soma(c, soma(esc(normais[i], Math.cos(t) * r), esc(sentido, Math.sin(t) * r)))
    })
  }
  const ult = pts.length - 1, u0 = unit(sub(pts[0], pts[1])), u1 = unit(sub(pts[ult], pts[ult - 1]))
  const contorno = [...dentro, ...ponta(ult, u1, 0, Math.PI), ...[...fora].reverse(), ...ponta(0, u0, Math.PI, 0)]
  // ponto da face externa a uma fração do comprimento da placa
  const comp = fora.slice(1).map((q, i) => dist(fora[i], q)), total = comp.reduce((x, y) => x + y, 0)
  const naFracao = (f: number) => {
    let resto = f * total
    for (let i = 0; i < comp.length; i++) {
      if (resto <= comp[i] || i === comp.length - 1) return soma(fora[i], esc(sub(fora[i + 1], fora[i]), Math.min(1, resto / (comp[i] || 1))))
      resto -= comp[i]
    }
    return fora[fora.length - 1]
  }
  return { contorno, fora, naFracao }
}

/** Parafusos da placa moldada: as mesmas frações e a mesma regra de medirFraturaRX, a partir da face externa curva. */
function parafusosPlaca(p: Record<ChFX, Vec>, mmPx: number, margem: number) {
  const pl = moldePlaca(p.placaA, p.placaM, p.placaB, p.opostaA, mmPx)
  // o osso continua abaixo dos últimos pontos: as duas corticais seguem 40 mm na direção delas, para a linha que
  // fecha o osso embaixo não encurtar o último parafuso (com a placa curva, ele nasce perto dessa linha)
  const n = pl.fora.length - 1, desce = 40 / mmPx
  const fimPlaca = soma(pl.fora[n], esc(unit(sub(pl.fora[n], pl.fora[n - 1])), desce)), fimOposta = soma(p.opostaB, esc(unit(sub(p.opostaB, p.opostaA)), desce))
  const osso = [...pl.fora, fimPlaca, fimOposta, p.opostaA]
  const dir = unit(sub(p.opostaA, pl.fora[0]))
  return [0.08, 0.22, 0.5, 0.72, 0.92].map((t, i) => {
    const entrada = pl.naFracao(t)
    const s = sugerirComprimento(soma(entrada, esc(dir, 0.5)), dir, osso, mmPx, i < 2 ? -5 : margem)
    return { i, entrada, dir, s, jangada: i < 2 }
  })
}

export function Trauma() {
  const [rx, setRx] = useState<RxPropria | null>(null)
  return <TraumaTela key={rx?.url ?? 'caso'} rx={rx} aoAbrir={async (f) => setRx(await lerRadiografia(f))} />
}

export function TraumaTela({ rx, aoAbrir }: { rx: RxPropria | null; aoAbrir: (f: File) => Promise<void> }) {
  const L = rx?.w ?? CASO_AFUNDAMENTO.img.largura, A = rx?.h ?? CASO_AFUNDAMENTO.img.altura
  const href = rx?.url ?? ativo(CASO_AFUNDAMENTO.img.arquivo)
  const inicial = useMemo(() => (rx ? escalarPontos(INICIAL_V2, rx.w / CASO_AFUNDAMENTO.img.largura, rx.h / CASO_AFUNDAMENTO.img.altura) : INICIAL_V2), [rx])
  // radiografia própria: os pontos do exemplo são só sugestão até a pessoa pôr cada um
  // A radiografia de exemplo não tem gabarito dos lábios. Ambos começam ocultos e sem valor.
  const a = useArraste<ChFX>(inicial, rx ? undefined : 'v2:trauma:marcos:r14',
    rx ? true : (Object.keys(INICIAL_V2) as ChFX[]).filter(k => !MEDIR[2].marcos.includes(k)))
  const [lateral, setLateral] = useState(false)
  const idsMed = MEDIR.slice(0, 2).flatMap((m) => m.marcos), faltamMed = a.faltam(idsMed), faltamPlaca = a.faltam([...idsMed, ...CORTICAIS])
  const prontoMed = faltamMed.length === 0, prontoPlaca = faltamPlaca.length === 0
  const [largBruta, setLarg] = useNumeroSessao(rx ? undefined : 'v2:trauma:largura', 75)
  const [margemBruta, setMargem] = useNumeroSessao(rx ? 'v2:trauma:propria:margem' : 'v2:trauma:margem', 2)
  const largMm = Math.min(120, Math.max(40, Number.isFinite(largBruta) ? largBruta : 75)), margem = Math.min(10, Math.max(0, Number.isFinite(margemBruta) ? margemBruta : 2))
  const [passo, setPasso] = useState(rx ? 0 : 4)
  const escala = useEscalaDoArquivo(() => setPasso(1), rx?.dicomCalibradoNoPaciente ? rx.mmPorPx : undefined)
  const semMm = !!rx && !escala.mm
  const treino = useMedirTreino(passo === 1)
  const feitos = useFeitos()
  const [medidaBruta, setMedida] = useNumeroSessao(rx ? undefined : 'v2:trauma:largura-medida', 0)
  const escalaReal = rx ? !!escala.mm : dist(a.p.largA, a.p.largB) > 0 && medidaBruta === 1 && a.faltam(['largA', 'largB']).length === 0
  const [sub1, setSub1] = useState(0)
  // "só medir e classificar" (padrão): sem Corticais e Placa; "planejar" traz os dois de volta
  const [modo, setModo] = useModo('trauma', 'medir')
  const catalogoPlaca = useCatalogoPlaca(rx?.url ?? 'caso', modo === 'planejar', rx ? undefined : CASO_AFUNDAMENTO.lateralidade)
  const referencia = catalogoPlaca.referencia
  const ocultosModo = modo === 'medir' ? [2, 3] : []
  const p = a.p
  const mmPx = escala.mm ?? largMm / (dist(p.largA, p.largB) || NaN)
  // a placa fica POR FORA da cortical marcada: os parafusos partem da face externa (onde a cabeça assenta)
  // e o comprimento vai dela até a cortical oposta.
  const comercial = useMemo(() => {
    if (!referencia || !prontoPlaca || !Number.isFinite(mmPx) || p.placaB.y <= p.placaA.y ||
      p.opostaB.y <= p.opostaA.y || !dist(p.placaA, p.opostaA)) return null
    const cortical = curvaCortical(p.placaA, p.placaM, p.placaB)
    if (cortical.some((v, i) => i > 0 && v.y <= cortical[i - 1].y)) return null
    return montarPlacaAnatomica({ cortical, ladoDoOsso: p.opostaA, mmPx, topoY: p.placaA.y,
      direcaoCabeca: unit(sub(p.opostaA, p.placaA)), bloqueada: true, referencia })
  }, [p, mmPx, referencia, prontoPlaca])
  const placa = referencia ? comercial : moldePlaca(p.placaA, p.placaM, p.placaB, p.opostaA, mmPx)
  const calculados = useMemo(() => comercial ? medirNaCorticalMarcada(comercial, p.placaB, p.opostaA, p.opostaB, mmPx, margem)
      : referencia ? [] : parafusosPlaca(p, mmPx, margem), [p, mmPx, margem, referencia, comercial])
  const parafusos = calculados.filter((x) => x.s)
  const comImplante = !semMm && modo === 'planejar' && prontoPlaca && !!placa
  const avisoCortical = referencia && prontoPlaca && (!placa ? 'Confira a escala e a ordem das corticais de cima para baixo.'
    : parafusos.length < calculados.length ? 'Sem medida nos furos sem interseção válida com a cortical marcada. Confira a extensão das corticais.' : '')

  const editaveis: ChFX[] = passo === 0 ? ['largA', 'largB'] : passo === 1 ? MEDIR[sub1].marcos : passo === 2 ? CORTICAIS : []
  const foco: Regiao = passo === 0 ? caixa([p.largA, p.largB], 0.12, 200)
    : passo === 1 ? caixa([p.refA, p.refB, p.fragA, p.fragB, p.bordaTibia, p.bordaFemur], 0.5, 420)
      : comFolgaDaPlaca(caixa(Object.entries(p).filter(([id]) => !id.startsWith('labio')).map(([, v]) => v), 0.08, 400), p)

  // radiografia própria (Tales, 15/12/2026): o ponto ainda não posto não aparece na posição do exemplo (cai em
  // anatomia errada); um aviso diz onde tocar e o toque o põe ali. Linhas só entre pontos postos.
  const mostra = (c: ChFX) => a.postos.has(c)
  const linhaOk = (...cs: ChFX[]) => cs.every(mostra)
  const naImagem = editaveis.filter((c) => passo === 0 || mostra(c))
  const kToque = (passo === 1 || passo === 2) ? editaveis.find((c) => !a.postos.has(c)) : undefined
  const ordemGuia = [...MEDIR.flatMap((m) => m.marcos as string[]), ...(CORTICAIS as string[])].filter((k) => k in (INICIAL_V2 as object))
  const pontoToque = kToque ? { n: ordemGuia.indexOf(kToque) + 1, nome: cap(nomePonto(kToque)) } : undefined
  const pontosVoltar = usePontosVoltar(a, ordemGuia as ChFX[], (k) => cap(nomePonto(k as ChFX)))
  const corToque = kToque ? COR_FX[kToque] : COR.marco
  const pegou = useRef(false)
  const tocar = (q: Vec) => {
    if (pegou.current) { pegou.current = false; return }
    if (!kToque || q.x < 0 || q.y < 0 || q.x > L || q.y > A) return
    a.por({ [kToque]: vec(q.x, q.y) })
    // etapa completa: segue sozinho à próxima medida
    if (passo === 1 && MEDIR[sub1].marcos.every((c) => c === kToque || a.postos.has(c)) && sub1 < MEDIR.length - 1) setSub1(sub1 + 1)
  }
  const entreBordas = linhaOk('refA', 'refB', 'labioFixo', 'labioMovel')
    ? degrauEGap(p.refA, p.refB, p.labioFixo, p.labioMovel, mmPx) : null
  const degrau = compararDegrauPlanalto(entreBordas?.degrauMm, escalaReal, lateral)
  const nivel = (q: Vec) => projecaoPlanalto(p.refA, p.refB, p.refA, q, p.bordaFemur, mmPx)?.mm ?? NaN
  const desnivel = Math.max(nivel(p.fragA), nivel(p.fragB))
  const lateralExibida = alargamentoExibido(alargamentoLateral(p.refA, p.refB, p.bordaTibia, p.bordaFemur, mmPx).mm)
  const lateralMm = lateralExibida.mm
  const medidas0: Medida[] = [
    { rot: 'Desnível do fragmento', val: f1(desnivel), un: 'mm', destaque: true, nota: 'Maior desnível das duas pontas. O fundo da depressão pode ficar entre elas. Confira na TC.' },
    { rot: 'Inclinação do fragmento', ajuda: aj('planalto-tibial', '2.5-inclinacao-fragmento'), val: f1(inclinacaoFragmento(p.refA, p.refB, p.fragA, p.fragB)), un: '°', nota: 'Contra o planalto íntegro' },
    { rot: 'Transbordamento lateral', faixa: 'transbordamento-planalto-ap', val: f1(lateralMm), un: 'mm', nota: lateralExibida.sem ? 'sem transbordamento lateral' : lateralExibida.nota },
  ]
  if (entreBordas) medidas0.push(
    { rot: 'Degrau no traço', faixa: prontoMed && degrau ? 'degrau-lateral-confirmado' : undefined, val: f1(entreBordas.degrauMm), un: 'mm', nota: 'Perpendicular à linha verde' },
    { rot: 'Fenda no traço', faixa: 'fenda-planalto-ap', val: f1(entreBordas.gapMm), un: 'mm', nota: 'Paralela à linha verde' },
  )
  const visiveis = semMm ? medidas0.filter(m => m.un !== 'mm') : medidas0
  const medidas = prontoMed ? visiveis : semMarcos(visiveis)
  const avisoMed = !prontoMed && <AvisoMarcar faltam={faltamMed.length} total={idsMed.length} umDeCada={!!rx} />
  const avisoPlaca = !prontoPlaca && <AvisoMarcar faltam={faltamPlaca.length} total={idsMed.length + CORTICAIS.length} umDeCada={!!rx} />
  const ext = (q: Vec, s: Vec, e: number) => { const d = unit(sub(s, q)); return [soma(q, esc(d, -e)), soma(s, esc(d, e))] as const }

  const mira = useMiraManual(kToque, L, A, tocar)
  const cena = (k: number) => {
    if (rx && passo === 0) return <><image href={href} x={0} y={0} width={L} height={A} />{escala.desenho(k)}</>
    const [rA, rB] = ext(p.refA, p.refB, 40 / mmPx)
    const comPlaca = passo >= 3 && comImplante
    return <>
      <image href={href} x={0} y={0} width={L} height={A} />
      {passo === 0 && <>
        <Traco a={p.largA} b={p.largB} k={k} cor={COR.calib} larg={2.4} />
        {escalaReal && <Etiqueta referencia="sem" p={vec((p.largA.x + p.largB.x) / 2 - 22 * k, Math.min(p.largA.y, p.largB.y) - 14 * k)} k={k} cor={COR.calib}>{largMm} mm</Etiqueta>}
      </>}
      {passo >= 1 && <g opacity={comPlaca ? 0.55 : prontoMed ? 1 : OPACIDADE_SUGESTAO}>
        {linhaOk('refA', 'refB') && <Traco a={rA} b={rB} k={k} cor="#5fd0a0" larg={1.6} tracejado />}
        {entreBordas && <Traco a={p.labioFixo} b={p.labioMovel} k={k} cor={COR_MEDIR.degrau} larg={2.4} />}
        {linhaOk('fragA', 'fragB') && <Traco a={p.fragA} b={p.fragB} k={k} cor={COR.corte} larg={2.2} tracejado={!prontoMed} />}
        {(passo !== 1 || sub1 >= 1) && linhaOk('bordaFemur', 'bordaTibia') && <Traco a={p.bordaFemur} b={p.bordaTibia} k={k} cor={COR.marco} larg={passo === 1 && sub1 === 1 ? 2.6 : 1.4} tracejado={!prontoMed} />}
      </g>}
      {passo === 1 && <>
        {naImagem.map((c) => <AnelAlvo key={`alvo-${c}`} p={p[c]} k={k} cor={COR_FX[c]} falta={!a.postos.has(c)} />)}
        <RotulosMarcar k={k} vista={{ x: 0, y: 0, w: L, h: A }} pontos={naImagem.map((c) => ({ p: p[c], cor: COR_FX[c], nome: cap(nomePonto(c)) }))}
          linhas={[...(linhaOk('fragA', 'fragB') ? [{ a: p.fragA, b: p.fragB, texto: 'Fragmento', cor: COR.corte }] : []), ...(sub1 >= 1 && linhaOk('bordaFemur', 'bordaTibia') ? [{ a: p.bordaFemur, b: p.bordaTibia, texto: 'Bordas laterais', cor: COR.marco }] : [])]} />
      </>}
      {passo === 2 && <>
        {linhaOk('placaA', 'placaM', 'placaB') && <path d={`M${curvaCortical(p.placaA, p.placaM, p.placaB).map((q) => `${q.x},${q.y}`).join('L')}`} fill="none" stroke="#b9c3c8" strokeWidth={1.8 * k} style={{ pointerEvents: 'none' }} />}
        {linhaOk('opostaA', 'opostaB') && <Traco a={p.opostaA} b={p.opostaB} k={k} cor="#b9c3c8" larg={1.8} />}
      </>}
      {comPlaca && placa && <>
        {referencia && <Etiqueta referencia={['planalto-tibial', 'traulocking-' + referencia.codigo]} p={vec(p.placaA.x - 100 * k, p.placaA.y - 20 * k)} k={k} cor={MOLDE.ciano}>{referencia.linha.nome} · {referencia.codigo} · {referencia.comprimentoMm} mm</Etiqueta>}
        <PlacaMolde contorno={placa.contorno} k={k} />
        {comercial?.furos.map((f, i) => !calculados[i]?.s &&
          <FuroPerfil key={f.id} externo={f.centro} interno={f.interno} diamMm={3.5} mmPx={mmPx} k={k} />)}
        {parafusos.map((x) => {
          const ponta = soma(x.entrada, esc(x.dir, x.s!.sugeridoMm / mmPx))
          return <g key={x.i}>
            <Parafuso a={x.entrada} b={ponta} diamMm={3.5} mmPx={mmPx} k={k} tipo="cortical" />
            {passo === 3 && <Etiqueta referencia="sem" p={vec(ponta.x - 30 * k, ponta.y - 6 * k)} k={k} cor={MOLDE.ciano}>{x.s!.sugeridoMm}</Etiqueta>}
          </g>
        })}
      </>}
      {(Object.keys(p) as ChFX[]).filter((c) => naImagem.includes(c)).map((c) => (
        <g key={c} opacity={a.postos.has(c) ? undefined : OPACIDADE_SUGESTAO}><Marco p={p[c]} k={k} cor={COR_FX[c]} nome={a.postos.has(c) ? nomePonto(c) : `${nomePonto(c)} (sugestão, a confirmar)`} onDown={(ev) => { pegou.current = true; a.pegar(c)(ev) }} aoTeclado={a.teclar(c)} ativo /></g>
      ))}
    </>
  }

  const dock: (Ferramenta | '|')[] = passo === 1 ? [treino.item, ...MEDIR.map((m, i) => ({ id: m.id, rot: m.rot, icone: 'linha', feito: i < sub1, cor: COR_MEDIR[m.id] }))] : []
  const visor = <VisorSvg largura={L} altura={A} foco={rx && (passo === 0 || kToque) ? undefined : foco} cena={k => <>{cena(k)}{mira.desenhar(k)}</>} aoMover={a.mover} aoSoltar={() => { pegou.current = false; a.soltar() }} aoCancelar={a.cancelar}
    aoTocar={rx && passo === 0 ? escala.tocar : a.alvo ? (q) => { a.colocarAlvo(q, { largura: L, altura: A }) } : kToque ? tocar : undefined}
    sobre={<><AvisoToque ponto={pontoToque} cor={corToque} /><span className={`v-selo v-selo-escala${escalaReal ? '' : ' alerta'}`}><i />{rx ? escala.resumo : escalaReal ? `${fs(mmPx, 3)} mm/px · largura medida (${largMm} mm) · ${SEM_REFERENCIA}` : 'Escala de exemplo, não medida'}</span>
      <Dock itens={dock} ativa={MEDIR[sub1].id} aoEscolher={(id) => (id === 'medir-sozinho' ? treino.acionar() : setSub1(MEDIR.findIndex((m) => m.id === id)))} />
      <span className="v-credito">{rx ? 'Sua radiografia' : CREDITO.curto}</span></>} />

  const tabela = (
    <table className="v-tabela">
      <thead><tr><th>Parafuso</th><th>osso</th><th>mm</th></tr></thead>
      <tbody>{calculados.map((x) => <tr key={x.i}><td>{x.i + 1} · {x.jangada ? 'subcondral' : 'metáfise/diáfise'}</td><td>{x.s ? f1(x.s.medidoMm) : '—'}</td><td><b>{x.s ? x.s.sugeridoMm : '—'}</b></td></tr>)}</tbody>
    </table>
  )
  let painel: ReactNode
  if (passo === 0 && rx) painel = <>
    <Instrucao n={1} titulo="Calibrar" frase="Escolha uma referência de tamanho na radiografia." />
    {escala.painel}
  </>
  else if (passo === 0) painel = <>
    <Instrucao n={1} titulo="Calibrar" frase={FRASES[0]} />
    <Passo rot="Largura do planalto" val={`${largMm} mm`} menos={() => setLarg(Math.max(40, largMm - 1))} mais={() => setLarg(Math.min(120, largMm + 1))} />
    <label className="v-linha" style={{ cursor: 'pointer' }}><span>Medi esta largura (TC ou outro joelho)</span>
      <input type="checkbox" checked={escalaReal} onChange={(e) => { setMedida(e.target.checked ? 1 : 0); if (e.target.checked) feitos.marcar(0) }} /></label>
    {rx && medidaBruta === 1 && !escalaReal && <p className="v-aviso">Leve as duas pontas azuis às bordas do planalto na sua radiografia: só então a largura medida vale como escala.</p>}
    <Cartoes chave="planalto-tibial" escalaExemplo={!escalaReal} itens={[{ rot: 'Escala', val: fs(mmPx, 3), un: 'mm/px', destaque: escalaReal, nota: escalaReal ? 'pela largura medida' : 'de exemplo: 75 mm é só um valor de partida' },
      ...(escalaReal ? [cartaoErro(incertezaDuasPontas(p.largA, p.largB, largMm))] : [])]} />
    <p className="v-nota">Sem régua na imagem: a escala vem da largura do planalto (da TC ou do outro lado). Até você informar uma medida, os milímetros são de exemplo.</p>
  </>
  else if (passo === 1) painel = <>
    <Instrucao n={2} titulo={MEDIR[sub1].rot} frase={MEDIR[sub1].frase} cor={COR_MEDIR[MEDIR[sub1].id]} />
    {treino.bloco}
    <div style={{ display: 'flex', gap: 8 }}>
      <button type="button" className="v-btn borda" style={{ flex: 1 }} disabled={sub1 === 0} onClick={() => setSub1(sub1 - 1)}><Icone nome="voltar" tam={18} />Anterior</button>
      <button type="button" className="v-btn borda" style={{ flex: 1 }} disabled={sub1 === MEDIR.length - 1} onClick={() => setSub1(sub1 + 1)}>Próximo<Icone nome="seta" tam={18} /></button>
    </div>
    {pontoToque && <PainelAlvo cor={corToque} toque={pontoToque} />}
    {mira.botao}
    <p className="v-nota">{kToque ? fraseEspecifica('planalto', kToque) : 'Confira se a linha verde acompanha a superfície íntegra.'}</p>
    {sub1 === 2 && <p className="v-nota">O exemplo não tem os lábios marcados. Use a linha verde como tangente à superfície junto ao traço. Se ela não coincidir com a tangente local, não compare o degrau.</p>}
    {sub1 === 0 && <p className="v-nota">Use o AP do joelho em extensão, com a fíbula visível. Para o afundamento, prefira a vista tangente ao planalto. {AVISO_AFUNDAMENTO}</p>}
    {avisoMed}
    {semMm && escala.aviso}
    <Cartoes chave="planalto-tibial" escalaExemplo={!escalaReal} itens={medidas} />
  </>
  else if (passo === 2) painel = <>
    <Instrucao n={3} titulo="Corticais" frase={FRASES[2]} />
    {pontoToque && <PainelAlvo cor={corToque} toque={pontoToque} />}
    {mira.botao}
    <p className="v-nota">Os parafusos vão da cortical da placa até a oposta: elas definem o comprimento.</p>
  </>
  else if (passo === 3 && semMm) painel = escala.aviso
  else if (passo === 3) painel = <>
    <Instrucao n={4} titulo="Placa" frase={FRASES[3]} />
    <SugestoesPlanalto referencia={referencia} medido={escalaReal && comImplante} mmPx={mmPx}
      parafusos={calculados.map(x => ({ id: String(x.i + 1), largura: x.s?.medidoMm, mm: x.s?.sugeridoMm }))} />
    {catalogoPlaca.painel}
    {avisoCortical && <p className="v-aviso">{avisoCortical}</p>}
    <Passo rot={<Termo t="Além da cortical" dica={DICA.margem} />} val={`${margem} mm`} menos={() => setMargem(Math.max(0, margem - 1))} mais={() => setMargem(Math.min(10, margem + 1))} />
    <ConsultaSuprimed tipo="placa" />
    {prontoPlaca ? tabela : avisoPlaca}
    <p className="v-nota">Medido da face externa da placa até a cortical oposta, no plano AP, arredondado para baixo no catálogo genérico. Subcondrais: 5 mm antes da cortical oposta; placa de {fs(referencia?.linha.espessuraMm ?? ESP_PLACA_MM, 1)} mm de espessura. <span className="v-semfonte">regra do modelo educacional, sem fonte</span></p>
  </>
  else painel = <>
    <Instrucao n={5} titulo="Conferir" frase={FRASES[4]} />
    {avisoMed}
    {semMm && escala.aviso}
    <Cartoes chave="planalto-tibial" escalaExemplo={!escalaReal} itens={medidas} />
    {!escalaReal && <p className="v-aviso">Milímetros de exemplo. Calibre antes de comparar com qualquer referência.</p>}
    <p className="v-nota">{AVISO_AFUNDAMENTO}</p>
    {modo === 'medir' && <section className="v-criterios" aria-label="Critérios de tratamento">
      <h3>Critérios de tratamento · conferir</h3>
      <p className="v-nota">Na fratura lateral, Honkonen descreveu degrau acima de 3 mm ou alargamento condilar acima de 5 mm. O transbordamento lateral é outra medida.</p>
      <label><input type="checkbox" checked={lateral} onChange={e => setLateral(e.target.checked)} /> Confirmei fratura isolada do côndilo lateral e o traço no AP.</label>
      <p role="status">{!prontoMed || !degrau ? 'Para comparar o degrau, confirme o padrão, calibre e marque as bordas do traço em Marcar.' :
        `Degrau ${degrau.fora ? 'fora' : 'dentro'} do limite histórico de 3 mm, antes de arredondar. Alargamento condilar não avaliado.`}</p>
      <p className="v-nota">Confira estabilidade, alinhamento e TC. Nenhuma indicação automática. <a href={CRITERIOS_PLANALTO.fonte.url} target="_blank" rel="noreferrer">Honkonen, 1994, p. 199</a></p>
    </section>}
    <details className="v-mais"><summary>Referências da medida</summary><div>
      <p className="v-nota">Em 51 AP sem lesão, o transbordamento lateral médio foi +0,02 mm (DP 2,03 mm). A flexão pode reduzir a medida em cerca de 2 mm. Concordância entre avaliadores no estudo fluoroscópico em joelhos sem lesão, ICC 0,729.</p>
      <p><a href="https://pubmed.ncbi.nlm.nih.gov/29700856/" target="_blank" rel="noreferrer">Johannsen, 2018, p. 688</a> · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10771358/" target="_blank" rel="noreferrer">Tucker, 2024, tabelas 2 e 4</a></p>
      <p className="v-nota">A <a href="https://surgeryreference.aofoundation.org/orthopedic-trauma/adult-trauma/proximal-tibia/lateral-plateau-split-depression-fracture/nonoperative-treatment" target="_blank" rel="noreferrer">AO, seção 1</a>, inclui estabilidade em valgo com o joelho em extensão e lesões associadas na avaliação da fratura lateral com cisalhamento e depressão. Essas condições exigem exame clínico.</p>
      <p className="v-nota">Em 2D não se garante a ausência de penetração articular ou posterior. Os parafusos são genéricos. Confira os ângulos e a compatibilidade com a placa.</p>
    </div></details>
  </>

  const rodape = rx && passo === 0 ? null : passo < 4
    ? <button type="button" className="v-btn primario" onClick={() => { if (passo > 0 || escalaReal) feitos.marcar(passo); setPasso(proximoVisivel(passo, ocultosModo)) }}>{PASSOS[proximoVisivel(passo, ocultosModo)]}<Icone nome="seta" tam={18} /></button>
    : modo === 'medir' ? undefined : <a className="v-btn borda" href="#/placa?caso=afundamento">Próximo: Placa anatômica<Icone nome="seta" tam={18} /></a>
  const exportar = (f?: FormatoLaudo) => exportarPng({ largura: L, altura: A, cena, nome: 'planejamento-planalto-reducao', credito: rx ? 'Imagem: sua radiografia' : CREDITO.exportacao,
    cores: { 'Desnível do fragmento': COR_MEDIR.frag, 'Inclinação do fragmento': COR_MEDIR.frag,
      'Transbordamento lateral': COR_MEDIR.alarg, 'Degrau no traço': COR_MEDIR.degrau, 'Fenda no traço': COR_MEDIR.degrau, Parafusos: MOLDE.ciano, Placa: MOLDE.ciano, Escala: COR.calib },
    linhas: [`OrtoQuestões Planejador · Planalto tibial · ${PASSOS[passo].toLowerCase()} · uso educacional`, ...(prontoMed ? linhasReferencia('planalto-tibial', medidas, !escalaReal) : [RESUMO_MARCAR]),
      ...(comImplante ? [comReferencia(`Parafusos ${calculados.map((x) => (x.s ? `${x.s.sugeridoMm}` : '—')).join(', ') || '—'} mm`, 'planalto-tibial')] : []),
      comReferencia(escalaReal ? `Escala ${fs(mmPx, 3)} mm/px pela largura medida do planalto (${largMm} mm)` : `Escala de exemplo, não medida (${largMm} mm)`, 'planalto-tibial'), ...(comImplante ? catalogoPlaca.linhas : [])] }, f)
  const relatorio = () => exportarRelatorio({ nome: 'planejamento-planalto-reducao', titulo: 'OrtoQuestões Planejador · Planalto tibial · medidas na AP', credito: rx ? 'Imagem: sua radiografia' : CREDITO.exportacao,
    linhas: [...(prontoMed ? linhasReferencia('planalto-tibial', medidas, !escalaReal) : [RESUMO_MARCAR]), rx ? escala.resumo : escalaReal ? comReferencia(`Escala ${fs(mmPx, 3)} mm/px pela largura medida do planalto (${largMm} mm)`, 'planalto-tibial') : comReferencia(`Escala de exemplo, não medida (largura de partida ${largMm} mm)`, 'planalto-tibial'), '',
      ...(comImplante ? catalogoPlaca.linhas : []),
      ...(comImplante ? ['Parafusos (medido → escolhido):', ...(prontoPlaca ? calculados : []).map((x) => comReferencia(`  ${x.i + 1} · ${x.jangada ? 'subcondral' : 'metáfise/diáfise'} · ${x.s ? `${f1(x.s.medidoMm)} → ${x.s.sugeridoMm} mm` : '—'}`, 'planalto-tibial')),
      '', 'Regras de comprimento dos parafusos — regra do modelo educacional, sem fonte.'] : [])] })
  const resumo = rx && semMm ? escala.resumo : passo === 0 ? comReferencia(`Escala ${fs(mmPx, 3)} mm/px`, 'planalto-tibial') : !prontoMed || (passo === 3 && !prontoPlaca) ? RESUMO_MARCAR : passo === 3 && !parafusos.length ? 'Sem parafusos mensuráveis' : passo === 3 ? comReferencia(`Parafusos de ${Math.min(...parafusos.map((x) => x.s!.sugeridoMm))} a ${Math.max(...parafusos.map((x) => x.s!.sugeridoMm))} mm`, 'planalto-tibial') : linhasReferencia('planalto-tibial', [medidas0[0], medidas0[2]], !escalaReal).join('\n')
  // tutorial "Como marcar": os pontos do caso pronto; na radiografia própria, o guia ao lado
  const fonteTut = useMemo(() => fonteDeEtapas({
    ferramenta: 'planalto', titulo: 'Planalto tibial', url: ativo(CASO_AFUNDAMENTO.img.arquivo), largura: CASO_AFUNDAMENTO.img.largura, altura: CASO_AFUNDAMENTO.img.altura, marcos: INICIAL_V2, escalaExemplo: true,
    etapas: [...MEDIR.slice(0, 2).map((m) => ({ titulo: m.rot, marcos: m.marcos as string[], frase: m.frase.replace(/^[^:]*:\s*/, '') })), { titulo: 'Corticais', marcos: CORTICAIS as string[], frase: FRASES[2].replace(/^[^:]*:\s*/, '') }],
  }), [])
  const tut = useTutorial(fonteTut, { passo, propria: !!rx, ids: passo === 1 ? MEDIR[sub1].marcos : passo === 2 ? CORTICAIS : undefined, corDe: (id) => MEDIR.find((m) => m.marcos.includes(id as ChFX)) ? COR_MEDIR[MEDIR.find((m) => m.marcos.includes(id as ChFX))!.id] : undefined, rotMedir: rx ? 'Marcar a minha' : 'Ir ao Marcar', aoMedir: () => { setPasso(1); setSub1(0) } })
  // prontuário: as medidas do fragmento, do traço e da borda lateral e, no modo Planejar, a placa e os parafusos escolhidos
  const textoPront = () => textoProntuarioGenerico({ data: new Date(), titulo: 'joelho, planalto tibial', incidencia: 'AP', medidas: prontoMed ? medidasEmTexto('planalto-tibial', medidas, !escalaReal) : [],
    implantes: comImplante ? [...catalogoPlaca.linhas, ...parafusos.map((x) => `parafuso ${x.i + 1} (${x.jangada ? 'subcondral' : 'metáfise/diáfise'}) ${x.s!.sugeridoMm} mm · ${SEM_REFERENCIA}`)] : [],
    escala: rx ? escala.resumo : escalaReal ? 'escala pela largura medida do planalto' : 'escala de exemplo, milímetros aproximados' })
  return <><Tela
    qualidade={rx ? { incidencia: rx.incidencia, largura: L, altura: A, escala: escalaReal ? 'medida' : 'sem',
      pontos: Array.from(a.postos, k => a.p[k]) } : undefined}
    checklist={!semMm && comImplante && prontoMed && passo >= 3 ? () => checklistPlaca(escalaReal, rx ? undefined : CASO_AFUNDAMENTO.lateralidade, catalogoPlaca.referencia, calculados.map(x => x.s?.sugeridoMm)) : undefined}
      prontuario={semMm ? undefined : { texto: textoPront, botao: true }} modo={{ valor: modo, aoMudar: setModo, ocultar: [2, 3] }} exemplo={!rx && passo > 0 && !feitos.feito(passo - 1)} rota="trauma" resumo={resumo} tituloProprio={rx ? 'Sua radiografia' : undefined} exportar={semMm ? undefined : [{ rot: 'Imagem com laudo (PNG)', acao: () => void exportar('png') }, { rot: 'Imagem (JPEG)', acao: () => void exportar() }, { rot: 'Relatório (PDF)', acao: () => void exportar('pdf') }, { rot: 'Relatório (texto)', acao: relatorio }]} abrirArquivo={aoAbrir}
    passos={PASSOS.map((x, i) => ({ rot: x, feito: feitos.feito(i) || (i === 0 && escalaReal) }))} passo={passo} aoPasso={(i) => { setPasso(i); setSub1(0) }} visor={visor} painel={<>{tut.cartao}{passo === 1 && MEDIR[sub1].id !== 'degrau' && tut.guia}{painel}</>} rodape={rodape}
    desfazer={a.desfazer} refazer={a.refazer} podeDesfazer={a.podeDesfazer} podeRefazer={a.podeRefazer} recomecar={{ aplicar: () => { setLateral(false); catalogoPlaca.limpar(); a.restaurar() }, desfazer: a.desfazer }} acoesExtras={tut.botao} aoTeclaT={tut.alternar} pontos={pontosVoltar} passosMarcar={[1, 2]} />{tut.dialogo}</>
}
