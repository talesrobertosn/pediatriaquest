import { checklistAtq } from '../checklist/atq'
import { modalAberto, nomePonto } from '../acessibilidade'
import { useMiraManual } from '../fraturas/MiraManual'
import { MedidasImplante } from './MedidasImplante'
import { comReferencia } from '../linhasReferencia'
import { EscolhaReferencia } from '../calibrarImagem'
import { LegendaAtq } from '../moldes/LegendaImplante'
/**
 * ATQ na interface v2. Só interface: todos os números vêm do núcleo (nucleo/plano, calibracao, implantes) e o
 * desenho da radiografia e do molde vem de ui/desenho.ts, como no app anterior. Nenhum cálculo novo aqui.
 */
import { SEM_REFERENCIA, textoReferencia } from '../laudo/referencias'
import { MEDIDAS_ATQ, desenharEtapaAtq, etapaAtq, type MedidaAtq } from './etapasAtq'
import { corEtapa, OrdemPontos } from '../fraturas/coresMarcar'
import { ContornoMedSam } from '../motor/ContornoMedSam'
import { avisoErro, cartaoErro } from '../calibracao'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react'
import { anguloEntreRetas, ajustarCirculo, dist, inverter, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import { calibrarPorDicom, NOME_METODO } from '../../nucleo/calibracao'
import { ampliacaoDa, calibrarAtq, ehMetodoAtq, escalaMedida, lerMm, METODOS, metodoDoBotao, porqueNaoAplica, type MetodoAtq } from './calibrarAtq'
import { CATALOGO, cupula as modeloCupula, haste as modeloHaste, tamanhoVizinho } from '../../nucleo/implantes'
import { avaliar, contornoHasteImg, faceCupula, implanteForaDaImagem, lagrimas, planoVazio, sugerirCupula, sugerirHaste, textoForaDaImagem, trocarTamanhoHaste, type Avaliacao, type Lado, type Plano } from '../../nucleo/plano'
import { desfazer, desserializar, iniciar, refazer, registrar, serializar, type Historico } from '../../nucleo/historico'
import { circuloPorRaios, recortarCinza } from '../../nucleo/visao'
import { catalogoDo, celulaCatalogo, linhasCatalogo, type Selecao } from '../../nucleo/implantes/catalogo'
import { alvoCatalogo, catalogoForaDaImagem, escalaDisponivel } from '../../nucleo/implantes/catalogo/molde'
import { LaudoCatalogo, SeletorCatalogo } from './CatalogoAtq'
import { desenhar } from './desenhoCatalogo'
import { matrizVista, type Camada, type EstiloImplante, type Vista } from '../../ui/desenho'
import { aoCarregarSprite } from '../../ui/sprites'
import { CASOS } from '../../ui/casos'
import { incidenciaDoArquivo, type Incidencia } from '../catalogo/entrega'
import { AVISO_AUTOMATICO, aplicarLeitura, detectorClassico, type ItemRelatorio, type ResultadoMarcos } from '../../nucleo/autoMarcos'
import type { Limiares } from '../../nucleo/motor/calibracao'
import { juntarLeituraAtq, limiaresAtq, nivelAtq } from './medirAtq'
import { Cartoes, Dock, FiguraMarco, Instrucao, textoDoMarco, Passo, Seg, Tela, Termo, type Atalho, type Ferramenta, type Medida } from '../Tela'
import { exportarAtq } from './exportarAtq'
import { baixarPdfEmEscala, type FormatoLaudo } from '../exportar'
import { ImprimirEscala, useAmpliacao } from '../escala'
import { diferencasMedidas, distanciasAoGabarito } from '../ensino/porMarco'
import { BotaoProva, COR_GABARITO, LegendaGabarito, painelAoTopo, ResultadoProva, resumoProva } from '../ensino/Prova'
import { Icone } from '../icones'
import { BotoesZoom, janelaAtiva, PainelCamadas, PainelJanela, useFantasma, useJanela, type Regiao } from '../VisorSvg'
import { Cortina } from '../Cortina'
import { comReferenciaATQ, exportarComparacao } from '../laudo/referenciaComparacao'
import { LiteraturaAtq } from './LiteraturaAtq'
import { alternarAB, bloqueioComparacao, compararPlanoPos, cortinaAtiva, escalaDeExemplo, escolherPos, sinteseComparacao, type ModoPos } from './comparar'
import { planejarAtq } from '../../nucleo/autoAtq'
import { PainelPlanejar, useEstadoPlano } from '../planejarSozinho'
import { Laudo, lerCartoes, linhasDoLaudo, textoDoLaudo } from '../laudo/Laudo'
import { ehPosOp } from '../laudo/dados'
import { EscalaTamanhoCtx, ExplicaTamanho } from '../ExplicaTamanho'
import type { CtxEscala } from '../ensino/explicaTamanhos'
import { useTutorial } from '../tutorial/Tutorial'
import { fonteAtq } from '../tutorial/fontes'
import type { FonteTutorial } from '../tutorial/tipos'

type IdPlano = 'A' | 'B' | 'C'
type Ferr = 'mover' | MetodoAtq | 'lagrima' | 'cabeca' | 'trocanter' | 'eixo' | 'colo' | 'borda'
interface Imagem { incidencia?: Incidencia; fonte: CanvasImageSource; w: number; h: number; nome: string; fotografada: boolean }
/** marca da PRÉVIA do Reconhecer: translúcida, na cor da confiança, fora do plano até "Aplicar" */
type NivelConf = 'alta' | 'moderada' | 'baixa'
interface MarcaPrevia { pontos: Vec[]; nivel: NivelConf; forma: 'pontos' | 'circulo' | 'linha'; /** nome curto, para o "Conferir um a um" */ nome: string; confianca: number }
type EstadoAuto = null | { lendo: true }
  | { lendo: false; itens: ItemRelatorio[]; avisos: string[]; leitura?: ResultadoMarcos; marcas: MarcaPrevia[]; aplicado?: { antes: Plano; depois: Plano }
    /** limiares da calibração de confiança (com ou sem a rede de pelve) e se a rede entrou */
    lim: Limiares; rede: boolean; ms?: number
    /** o que, depois de aplicar, ainda fica para a pessoa marcar no lado operado */
    restam: string[] }
const COR_CONF: Record<NivelConf, string> = { alta: '#3ecf8e', moderada: '#f2b230', baixa: '#ef6a5f' }

/** O que a leitura mudaria nos marcos, para desenhar a prévia (só o que muda, na cor da confiança do marco). */
function marcasDaPrevia(antes: Plano, depois: Plano, r: ResultadoMarcos, lim: Limiares): MarcaPrevia[] {
  const nivelConfianca = (c: number) => nivelAtq(c, lim)
  const out: MarcaPrevia[] = [], igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  if (r.lagrimas && depois.marcos.lagrimaD && depois.marcos.lagrimaE && (!igual(antes.marcos.lagrimaD, depois.marcos.lagrimaD) || !igual(antes.marcos.lagrimaE, depois.marcos.lagrimaE)))
    out.push({ pontos: [depois.marcos.lagrimaD, depois.marcos.lagrimaE], nivel: nivelConfianca(r.lagrimas.confianca), forma: 'pontos', nome: 'Lágrimas', confianca: r.lagrimas.confianca })
  for (const l of ['D', 'E'] as Lado[]) {
    const a = antes.marcos[l], d = depois.marcos[l], lado = l === 'D' ? 'direito' : 'esquerdo', lada = l === 'D' ? 'direita' : 'esquerda'
    const cab = r.cabeca[l], can = r.canal[l], tm = r.trocanterMenor[l]
    if (cab && !igual(a.bordaCabeca, d.bordaCabeca)) out.push({ pontos: d.bordaCabeca, nivel: nivelConfianca(cab.confianca), forma: 'circulo', nome: `Cabeça ${lada}`, confianca: cab.confianca })
    if (can && d.eixoProximal && d.eixoDistal && (!igual(a.eixoProximal, d.eixoProximal) || !igual(a.eixoDistal, d.eixoDistal))) out.push({ pontos: [d.eixoProximal, d.eixoDistal], nivel: nivelConfianca(can.confianca), forma: 'linha', nome: `Eixo do fêmur ${lado}`, confianca: can.confianca })
    if (tm && d.trocanterMenor && !igual(a.trocanterMenor, d.trocanterMenor)) out.push({ pontos: [d.trocanterMenor], nivel: nivelConfianca(tm.confianca), forma: 'pontos', nome: `Trocânter menor ${lado}`, confianca: tm.confianca })
  }
  return out
}

/** Caixa de um marco para o "Conferir um a um": o marco no meio, com folga para ver a anatomia em volta. */
function caixaDaMarca(mk: MarcaPrevia, W: number, H: number): Regiao {
  const xs = mk.pontos.map((p) => p.x), ys = mk.pontos.map((p) => p.y)
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  // um ponto só (lágrima, trocânter) ganha uma janela de ~12% da largura; a cabeça e o eixo, 60% de folga
  const lado = Math.max(x1 - x0, y1 - y0) * 1.6, w = Math.max(lado, W * 0.12), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  return { x: Math.max(0, cx - w / 2), y: Math.max(0, cy - w / 2), w: Math.min(W, w), h: Math.min(H, w) }
}

/**
 * Modo prova: os marcos comparados com o gabarito (a marcação do exemplo). A cabeça entra pelo centro do círculo
 * ajustado (o número de pontos na borda varia); o eixo entra à parte, pela diferença de ângulo.
 */
function pontosProva(p: Plano): Record<string, Vec | undefined> {
  const r: Record<string, Vec | undefined> = { lagrimaD: p.marcos.lagrimaD, lagrimaE: p.marcos.lagrimaE }
  for (const l of ['D', 'E'] as Lado[]) {
    const q = p.marcos[l]
    r[`${l}.cabeca`] = q.bordaCabeca.length >= 3 ? ajustarCirculo(q.bordaCabeca).centro : undefined
    r[`${l}.trocanterMenor`] = q.trocanterMenor
  }
  return r
}
/** gabarito comparado: lágrimas e lado operado sempre; o outro lado só no que a pessoa marcou (a prova pede o lado operado) */
function gabaritoProva(gab: Plano, sua: Plano): Record<string, Vec | undefined> {
  const g = pontosProva(gab), s = pontosProva(sua), outro = sua.lado === 'D' ? 'E' : 'D'
  return Object.fromEntries(Object.entries(g).filter(([k]) => !k.startsWith(`${outro}.`) || s[k]))
}
const NOME_PROVA: Record<string, string> = { lagrimaD: 'Lágrima direita', lagrimaE: 'Lágrima esquerda', 'D.cabeca': 'Centro da cabeça direita', 'E.cabeca': 'Centro da cabeça esquerda',
  'D.trocanterMenor': 'Trocânter menor direito', 'E.trocanterMenor': 'Trocânter menor esquerdo' }
function nomeMarcoAtq(id: string) {
  if (NOME_PROVA[id]) return NOME_PROVA[id]
  const [lado, tipo, n] = id.split('.')
  const nomes: Record<string, string> = {
    bordaCabeca: `Borda da cabeça ${Number(n) + 1}`, eixoProximal: 'Eixo proximal', eixoDistal: 'Eixo distal',
    meioColo: 'Meio do colo', bordaLateralAcetabulo: 'Borda lateral do acetábulo',
  }
  return `${nomes[tipo] ?? tipo}, lado ${lado === 'D' ? 'direito' : 'esquerdo'}`
}
/** diferença de direção entre dois eixos (retas), de 0 a 90° */
function difEixo(a: Vec, b: Vec, c: Vec, d: Vec) {
  const t = Math.abs(Math.atan2(b.y - a.y, b.x - a.x) - Math.atan2(d.y - c.y, d.x - c.x)) * 180 / Math.PI % 180
  return Math.min(t, 180 - t)
}
const semMarcos = (p: Plano): Plano => ({ ...structuredClone(p), marcos: planoVazio(p.id, p.nome).marcos, cupula: undefined, haste: undefined, catalogoAtq: undefined })
type Prova = { fase: 'marcando' | 'gabarito'; antes: Plano; gab: Plano }

/** marcos obrigatórios do lado operado que ainda faltam (os mesmos que liberam o passo Implante) */
function faltamNo(p: Plano): string[] {
  const q = p.marcos[p.lado]
  return [!(p.marcos.lagrimaD && p.marcos.lagrimaE) && 'lágrimas', q.bordaCabeca.length < 3 && 'cabeça', !q.trocanterMenor && 'trocânter', !(q.eixoProximal && q.eixoDistal) && 'eixo'].filter(Boolean) as string[]
}
const listaPt = (x: string[]) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} e ${x[x.length - 1]}` : x[0] ?? '')

const PASSOS = ['Calibrar', 'Marcar', 'Implante', 'Conferir']
const FRASES = [
  'Toque na borda da esfera em 3 a 8 pontos e confirme o diâmetro.',
  'Escolha um marco embaixo e toque na radiografia. Arraste para corrigir.',
  'Arraste a cúpula e a haste. Troque o tamanho com − e +.',
  'Veja o resultado depois da redução e compare os planos.',
]
const DICA: Record<string, string> = {
  disc: 'Diferença de comprimento entre os membros. + = lado operado mais longo.',
  offset: 'Offset global é a soma do femoral (centro ao eixo do fêmur) e do acetabular (centro à perpendicular pela lágrima).',
  lagrima: 'Gota de lágrima: a imagem em "U" na parede medial do acetábulo. A linha entre as duas é a régua horizontal da bacia.',
  tm: 'Trocânter menor: ponto fixo do fêmur usado para comparar o comprimento.',
  incl: 'Inclinação da cúpula em relação à linha das lágrimas. A faixa histórica de Lewinnek, 30 a 50° (Campbell, 15ª ed., p. 271), não garante estabilidade.',
  ccd: 'Ângulo entre o colo e a diáfise do fêmur.',
  esfera: 'Bola de metal de tamanho conhecido colocada na altura do quadril para corrigir a ampliação da radiografia.',
  colo: 'Comprimento do colo da cabeça modular: mais longo leva a cabeça para fora e para cima.',
  ho: 'High offset: haste com colo mais lateralizado, aumenta o offset sem alongar.',
  reducao: 'Simula o quadril reduzido: o fêmur desliza até a cabeça protética entrar no centro da cúpula.',
}
const arred = (v: number, c: number) => { const r = Number(v.toFixed(c)); return Object.is(r, -0) ? 0 : r }
const fmt = (v: number | undefined, c = 1) => (v === undefined || Number.isNaN(v) ? '—' : `${arred(v, c) < 0 ? '−' : ''}${Math.abs(arred(v, c)).toFixed(c).replace('.', ',')}`)
const fmtS = (v: number | undefined, c = 1) => (v === undefined || Number.isNaN(v) ? '—' : `${arred(v, c) > 0 ? '+' : arred(v, c) < 0 ? '−' : ''}${Math.abs(arred(v, c)).toFixed(c).replace('.', ',')}`)
const vazios = (): Record<IdPlano, Historico> => ({ A: iniciar(planoVazio('A', 'Plano A')), B: iniciar(planoVazio('B', 'Plano B')), C: iniciar(planoVazio('C', 'Plano C')) })
/** Teclas da ATQ (as mesmas do handler de teclado abaixo), para a folha de atalhos. */
const ATALHOS_ATQ: Atalho[] = [
  { tecla: ', .', acao: 'Cúpula menor ou maior' }, { tecla: '+ −', acao: 'Haste maior ou menor' },
  { tecla: 'Q E', acao: 'Girar o componente escolhido' }, { tecla: 'Setas', acao: 'Mover o componente escolhido (Shift: 2 mm)' },
  { tecla: 'V', acao: 'Tamanho anterior e próximo' }, { tecla: 'L', acao: 'Camadas' }, { tecla: 'F', acao: 'Ajustar à tela' }, { tecla: 'I', acao: 'Inverter a radiografia' }, { tecla: 'J', acao: 'Brilho e contraste' },
]
const CHAVE = (c: string) => `oq-sp-v2:atq:${c}`

function dentro(p: Vec, poli: Vec[]) {
  let c = false
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const a = poli[i], b = poli[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c
  }
  return c
}

/**
 * Região de interesse de cada passo (só enquadramento): calibrar = imagem inteira; marcar = as duas
 * articulações com os marcos; implante e conferir = quadril operado com o fêmur proximal.
 */
function regiaoDoPasso(p: Plano, passo: number, W: number, H: number): Regiao | undefined {
  if (passo === 0) return undefined
  const pts: Vec[] = []
  const lados: Lado[] = passo === 1 ? ['D', 'E'] : [p.lado]
  if (passo === 1) { if (p.marcos.lagrimaD) pts.push(p.marcos.lagrimaD); if (p.marcos.lagrimaE) pts.push(p.marcos.lagrimaE) }
  else { const l = p.lado === 'D' ? p.marcos.lagrimaD : p.marcos.lagrimaE; if (l) pts.push(l) }
  for (const l of lados) {
    const q = p.marcos[l]
    pts.push(...q.bordaCabeca)
    for (const v of [q.trocanterMenor, q.eixoProximal, q.eixoDistal, q.meioColo, q.bordaLateralAcetabulo]) if (v) pts.push(v)
  }
  if (passo >= 2 && p.cupula) { const r = 32 / p.calibracao.mmPorPx; pts.push({ x: p.cupula.centro.x - r, y: p.cupula.centro.y - r }, { x: p.cupula.centro.x + r, y: p.cupula.centro.y + r }) }
  if (passo >= 2 && p.haste) pts.push(...contornoHasteImg(p))
  if (pts.length < 3) return passo === 1 ? undefined : { x: p.lado === 'D' ? 0 : W / 2, y: H * 0.2, w: W / 2, h: H * 0.8 }
  let x0 = Math.max(0, Math.min(...pts.map((v) => v.x))), x1 = Math.min(W, Math.max(...pts.map((v) => v.x)))
  let y0 = Math.max(0, Math.min(...pts.map((v) => v.y))), y1 = Math.min(H, Math.max(...pts.map((v) => v.y)))
  const folga = Math.max(x1 - x0, y1 - y0) * 0.1
  x0 = Math.max(0, x0 - folga); x1 = Math.min(W, x1 + folga); y0 = Math.max(0, y0 - folga); y1 = Math.min(H, y1 + folga)
  return { x: x0, y: y0, w: Math.max(40, x1 - x0), h: Math.max(40, y1 - y0) }
}

/**
 * Posição da esfera de calibração nos casos que têm uma (px da imagem, lida na radiografia). Só enquadramento:
 * no celular o passo Calibrar abre já ampliado nela, em vez da pelve inteira com a esfera minúscula.
 */
/** Lado operado dos casos de um lado só (o título do caso diz qual): marcar e enquadrar começam nele. */
const LADO_DO_CASO: Record<string, Lado> = { 'real-necrose-pre': 'E', 'pos-atq-e': 'E', 'coxartrose-direita-autor': 'D' }

/** Forma de calibrar com que o passo abre em cada caso (o pós da ATQ não tem esfera: a cabeça da prótese calibra). */
const FERR_CAL_DO_CASO: Record<string, MetodoAtq> = { 'pos-atq-e': 'cabecaCal' }

const ESFERA_DO_CASO: Record<string, { x: number; y: number; r: number }> = {
  'real-necrose-pre': { x: 642, y: 941, r: 56 },
}

/**
 * Fantasma do molde (só desenho): a cúpula e a haste do tamanho anterior e do próximo, no mesmo lugar do
 * escolhido, em contorno tracejado bem fino e um número pequeno. As peças vêm do mesmo núcleo (tamanhoVizinho,
 * trocarTamanhoHaste, contornoHasteImg, faceCupula); nada entra no plano.
 */
/**
 * O outro lado espelhado sobre o operado, translúcido (como dobrar a radiografia na linha média): reflexão na
 * mediatriz das duas lágrimas, recortada à metade do lado operado. Só desenho: nada entra no plano nem nas medidas.
 */
export function eixoEspelho(plano: Plano): { meio: Vec; u: Vec } | null {
  const { LD, LE } = lagrimas(plano.marcos)
  if (!LD || !LE) return null
  const dx = LE.x - LD.x, dy = LE.y - LD.y, n = Math.hypot(dx, dy)
  if (n < 1) return null
  return { meio: { x: (LD.x + LE.x) / 2, y: (LD.y + LE.y) / 2 }, u: { x: -dy / n, y: dx / n } }
}
function desenharEspelho(ctx: CanvasRenderingContext2D, fonte: CanvasImageSource, dims: { w: number; h: number }, plano: Plano, alfa: number, z: number) {
  const e = eixoEspelho(plano)
  if (!e) return
  const { meio: m, u } = e
  // lado operado: o centro da borda da cabeça desse lado (ou a lágrima dele)
  const bc = plano.marcos[plano.lado].bordaCabeca
  const lg = plano.lado === 'D' ? plano.marcos.lagrimaD : plano.marcos.lagrimaE
  const ref = bc.length ? { x: bc.reduce((t, p) => t + p.x, 0) / bc.length, y: bc.reduce((t, p) => t + p.y, 0) / bc.length } : lg
  if (!ref) return
  const nx = u.y, ny = -u.x, s = Math.sign((ref.x - m.x) * nx + (ref.y - m.y) * ny) || 1, L = 1e5
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(m.x - u.x * L, m.y - u.y * L); ctx.lineTo(m.x + u.x * L, m.y + u.y * L)
  ctx.lineTo(m.x + u.x * L + nx * s * L, m.y + u.y * L + ny * s * L); ctx.lineTo(m.x - u.x * L + nx * s * L, m.y - u.y * L + ny * s * L); ctx.closePath()
  ctx.clip()
  ctx.beginPath(); ctx.rect(0, 0, dims.w, dims.h); ctx.clip()
  // reflexão na reta (m, u): p' = m + R(p − m), R = [[2ux²−1, 2uxuy], [2uxuy, 2uy²−1]]
  const a = 2 * u.x * u.x - 1, b = 2 * u.x * u.y, d = 2 * u.y * u.y - 1
  // "clarear": só onde o osso espelhado é mais claro aparece (em ciano); o lado operado continua legível
  ctx.globalAlpha = alfa
  ctx.globalCompositeOperation = 'lighten'
  ctx.transform(a, b, b, d, m.x - a * m.x - b * m.y, m.y - b * m.x - d * m.y)
  ctx.filter = 'sepia(1) hue-rotate(150deg) saturate(2.2)'
  ctx.drawImage(fonte, 0, 0, dims.w, dims.h)
  ctx.restore()
  // a linha média, fina e tracejada
  ctx.save(); ctx.setLineDash([5 / z, 5 / z]); ctx.lineWidth = 1 / z; ctx.strokeStyle = 'rgba(160,228,255,.7)'
  ctx.beginPath(); ctx.moveTo(m.x - u.x * L, m.y - u.y * L); ctx.lineTo(m.x + u.x * L, m.y + u.y * L); ctx.stroke(); ctx.restore()
}

/** Pontos a cada `passo` px ao longo do contorno fechado (para achar onde dois contornos mais se afastam). */
function densificar(c: Vec[], passo: number): Vec[] {
  const out: Vec[] = []
  for (let i = 0; i < c.length; i++) {
    const a = c[i], b = c[(i + 1) % c.length], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / passo))
    for (let j = 0; j < n; j++) out.push({ x: a.x + ((b.x - a.x) * j) / n, y: a.y + ((b.y - a.y) * j) / n })
  }
  return out
}

function desenharVizinhos(ctx: CanvasRenderingContext2D, plano: Plano, z: number, dims: { w: number; h: number }, ancora: 'corte' | 'cabeca') {
  const k = plano.calibracao.mmPorPx
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, dims.w, dims.h); ctx.clip()
  ctx.lineWidth = 0.9 / z; ctx.setLineDash([3.5 / z, 3.5 / z]); ctx.font = `500 ${9.5 / z}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  const texto = (t: string, p: Vec, cor: string) => { ctx.save(); ctx.setLineDash([]); ctx.lineWidth = 3 / z; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(t, p.x, p.y); ctx.fillStyle = cor; ctx.fillText(t, p.x, p.y); ctx.restore() }
  const pc = plano.cupula, f = pc && faceCupula(plano)
  if (pc && f) {
    const mod = modeloCupula(pc.modelo), ang = Math.atan2(f.b.y - f.a.y, f.b.x - f.a.x)
    const ccw = f.normal.x * Math.cos(ang + Math.PI / 2) + f.normal.y * Math.sin(ang + Math.PI / 2) > 0
    for (const s of [-1, 1]) {
      const rot = tamanhoVizinho(mod.tamanhos, pc.tamanho, s), t = mod.tamanhos.find((x) => x.rotulo === rot)
      if (!t || rot === pc.tamanho) continue
      const r = t.diametroExternoMm / 2 / k
      ctx.beginPath(); ctx.arc(pc.centro.x, pc.centro.y, r, ang, ang + Math.PI, ccw); ctx.closePath()
      ctx.strokeStyle = 'rgba(95,212,255,.8)'; ctx.stroke()
      // o número do fantasma fica no arco, girado do topo do domo para o lado oposto à alça: o tamanho escolhido
      // (impresso no topo) continua à vista
      const topo = Math.atan2(-f.normal.y, -f.normal.x), giro = (s > 0 ? 50 : 78) * Math.PI / 180
      const cand = [topo + giro, topo - giro].map((a) => ({ a, d: Math.hypot(pc.centro.x + Math.cos(a) * r - f.b.x, pc.centro.y + Math.sin(a) * r - f.b.y) }))
      const a = cand[0].d < cand[1].d ? cand[0].a : cand[1].a, rr = r + (s > 0 ? 10 : -10) / z
      texto(rot, { x: pc.centro.x + Math.cos(a) * rr, y: pc.centro.y + Math.sin(a) * rr }, 'rgba(160,228,255,.72)')
    }
  }
  if (plano.haste) {
    const mod = modeloHaste(plano.haste.modelo)
    // a haste vizinha corre quase colada à escolhida: um halo escuro fino separa o tracejado da linha cheia, e o
    // número vai onde os contornos mais se afastam DENTRO da imagem (a ponta costuma sair por baixo)
    const atual = densificar(contornoHasteImg(plano), 3 / z)
    const usados: Vec[] = []
    for (const s of [-1, 1]) {
      const rot = tamanhoVizinho(mod.tamanhos, plano.haste.tamanho, s)
      if (rot === plano.haste.tamanho) continue
      const c = contornoHasteImg({ ...plano, haste: trocarTamanhoHaste(plano, rot, ancora) })
      const traco = () => { ctx.beginPath(); c.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath() }
      ctx.save(); ctx.setLineDash([]); ctx.lineWidth = 2.2 / z; ctx.strokeStyle = 'rgba(0,0,0,.32)'; traco(); ctx.stroke(); ctx.restore()
      traco(); ctx.lineWidth = 1.1 / z; ctx.strokeStyle = s > 0 ? 'rgba(255,214,150,.95)' : 'rgba(255,179,71,.95)'; ctx.stroke()
      const m = 14 / z
      let melhor: { p: Vec; d: number; dir: Vec } | null = null
      for (const p of densificar(c, 3 / z)) {
        if (p.x < m || p.y < m || p.x > dims.w - m || p.y > dims.h - m) continue
        let q = atual[0], dq = Infinity
        for (const a of atual) { const d = Math.hypot(a.x - p.x, a.y - p.y); if (d < dq) { dq = d; q = a } }
        // longe do número do outro vizinho
        if (usados.some((u) => Math.hypot(u.x - p.x, u.y - p.y) < 40 / z)) continue
        if (!melhor || dq > melhor.d) melhor = { p, d: dq, dir: dq > 1e-6 ? { x: (p.x - q.x) / dq, y: (p.y - q.y) / dq } : { x: s, y: 0 } }
      }
      if (melhor) {
        const o = { x: melhor.p.x + melhor.dir.x * 9 / z, y: melhor.p.y + melhor.dir.y * 9 / z }
        usados.push(melhor.p)
        texto('nº ' + rot, o, s > 0 ? 'rgba(255,224,175,.95)' : 'rgba(255,196,120,.95)')
      }
    }
  }
  ctx.restore()
}

// crédito na tela dos casos cuja origem ainda está em conferência (as outras telas mostram o "RX: …" do mesmo jeito)
/**
 * Pós real → quadro do pré: x' = s·x + tx, y' = s·y + ty. s = razão das escalas (mm/px do pós ÷ do pré: 0,3597 ÷ 0,3800),
 * para os dois ficarem em milímetros iguais; o deslocamento põe a lágrima direita do pós (298, 284) sobre a do pré
 * (262, 387). Só enquadra a imagem: os números do pós saem do plano medido nele, com a escala dele.
 */
const POS_ATQ: Record<string, { s: number; tx: number; ty: number }> = { 'coxartrose-direita-autor': { s: 0.9465, tx: -20.1, ty: 118.2 } }

const CREDITO_CASO: Record<string, string> = { 'pelve-1': 'Radiografia de exemplo, origem a confirmar', 'pelve-2': 'Radiografia de exemplo, origem a confirmar', 'pos-atq-e': 'Radiografia de exemplo, origem a confirmar', 'coxartrose-direita-autor': 'RX: cedida pelo autor (Tales), uso autorizado' }

export function Atq({ caso: casoInicial }: { caso?: string }) {
  const [casoId, setCasoId] = useState(casoInicial ?? 'pelve-1')
  const [imagem, setImagem] = useState<Imagem | null>(null)
  // pós-operatório real do caso (só quando o caso tem): no Conferir, ao lado do plano (cortina) ou sozinho; nada é medido nele
  const [imagemPos, setImagemPos] = useState<Imagem | null>(null)
  const [posModo, setPosModoBruto] = useState<ModoPos>('nao')
  // o pós medido (marcos, cúpula real e a escala dela): o "planejado × realizado"
  const [planoPos, setPlanoPos] = useState<Plano | null>(null)
  const [hist, setHist] = useState<Record<IdPlano, Historico>>(vazios)
  const [ativo, setAtivo] = useState<IdPlano>('A')
  const [rascunho, setRascunho] = useState<Plano | null>(null)
  // planejar sozinho: a prévia só aparece na imagem; nada entra no histórico até Aplicar
  const [previaAuto, setPreviaAuto] = useState<Plano | null>(null)
  const plAuto = useEstadoPlano()
  // janela da radiografia (brilho, contraste, inverter): a mesma dos outros módulos, só na tela
  const [jan, setJan] = useJanela()
  const [painelJan, setPainelJanBruto] = useState(false)
  // camadas (só a tela): marcos e implante escondidos; as medidas são o mesmo "Medidas" da barra
  const [painelCam, setPainelCamBruto] = useState(false)
  const setPainelJan = (v: boolean | ((x: boolean) => boolean)) => { setPainelCamBruto(false); setPainelJanBruto(v) }
  const setPainelCam = (v: boolean | ((x: boolean) => boolean)) => { setPainelJanBruto(false); setPainelCamBruto(v) }
  const [ocultarMarcos, setOcultarMarcos] = useState(false)
  const [semImplante, setSemImplante] = useState(false)
  // outro lado espelhado sobre o operado (só a tela): o eixo é a mediatriz das lágrimas; 0 = desligado
  const [espelho, setEspelho] = useState(0)
  const [vista, setVista] = useState<Vista>({ zoom: 0.3, panX: 400, panY: 380, rotacaoGraus: 0, espelhar: false, brilho: 1, contraste: 1 })
  const [passo, setPasso] = useState(0)
  const [ferr, setFerr] = useState<Ferr>('mover')
  const [marcarSadio, setMarcarSadio] = useState(false)
  const [vitrine, setVitrine] = useState(false)
  const [temp, setTemp] = useState<Vec[]>([])
  // o campo de cada forma de calibrar, como texto (aceita vírgula): esfera 25 mm e cabeça 32 mm já vêm, editáveis
  const valoresDeExemplo = () => Object.fromEntries(Object.entries(METODOS).map(([k, d]) => [k, Number.isFinite(d.padrao) ? String(d.padrao) : ''])) as Record<MetodoAtq, string>
  const [valorCalTxt, setValorCalTxt] = useState(valoresDeExemplo)
  // pixel do detector do DICOM aberto (mm): dá a ampliação e o "sem marcador" sem digitar a largura do filme
  const [detectorMmPx, setDetectorMmPx] = useState<number | undefined>(undefined)
  const [camada, setCamada] = useState<Camada>('plano')
  const [rotulos, setRotulos] = useState(false)
  const [estilo, setEstilo] = useState<EstiloImplante>('molde')
  const [ancora, setAncora] = useState<'corte' | 'cabeca'>('corte')
  const [selecionado, setSelecionado] = useState<string>()
  const [msg, setMsg] = useState('')
  // Reconhecer: prévia antes de aplicar; `pendente` guarda os passos cujo ✓ viria só do Reconhecer (a pessoa ainda não passou por eles)
  const [auto, setAuto] = useState<EstadoAuto>(null)
  const [pendente, setPendente] = useState<number[]>([])
  // "Conferir um a um" depois de aplicar o Reconhecer: índice do marco aplicado em foco (null = fora)
  const [umAUm, setUmAUm] = useState<{ i: number; marcas: MarcaPrevia[] } | null>(null)
  // modo prova (só no caso com plano de exemplo): o plano de antes volta ao sair; o gabarito é o plano A do exemplo
  const [prova, setProva] = useState<Prova | null>(null)
  // cortina A × B no Conferir: dois planos prontos, o ativo à esquerda
  const [cortinaAB, setCortinaABBruto] = useState(false)
  // os dois modos se excluem: ligar um desliga o outro (só uma cortina por vez)
  const setPosModo = (m: ModoPos) => { const e = escolherPos({ cortinaAB, posModo }, m); setCortinaABBruto(e.cortinaAB); setPosModoBruto(e.posModo) }
  const alternarCortinaAB = () => { const e = alternarAB({ cortinaAB, posModo }); setCortinaABBruto(e.cortinaAB); setPosModoBruto(e.posModo) }
  const setCortinaAB = (v: boolean) => { if (v !== cortinaAB) alternarCortinaAB() }
  const [posAB, setPosAB] = useState(0.5)
  // fantasma do tamanho anterior e do próximo (cúpula e haste), só no passo Implante
  const [fantasma, setFantasma] = useFantasma()
  const [, setSprites] = useState(0)
  useEffect(() => aoCarregarSprite(() => setSprites((n) => n + 1)), [])
  const cvRef = useRef<HTMLCanvasElement>(null)
  const caixaRef = useRef<HTMLDivElement>(null)
  const arrasto = useRef<{ alvo: string; inicio: Vec; plano0: Plano; vista0: Vista; tela0: Vec } | null>(null)

  const plano = previaAuto ?? rascunho ?? hist[ativo].presente
  const ladoMarca: Lado = marcarSadio ? (plano.lado === 'D' ? 'E' : 'D') : plano.lado
  useEffect(() => { setTemp([]) }, [ladoMarca])
  const catalogo = catalogoDo(plano)
  const dims = imagem ? { w: imagem.w, h: imagem.h } : { w: 1000, h: 800 }
  const avisoCatalogo = catalogo && catalogoForaDaImagem(plano, dims.w, dims.h) ? 'Parte do molde está fora da imagem. Confira o posicionamento.' : undefined
  const comFora = useCallback((p: Plano, a: Avaliacao): Avaliacao => {
    const f = imagem ? implanteForaDaImagem(p, imagem.w, imagem.h) : []
    return f.length ? { ...a, alertas: [...a.alertas, ...f.map((x) => textoForaDaImagem(x, a.unidade))] } : a
  }, [imagem])
  const fora = useMemo(() => (imagem && !catalogoDo(plano) ? implanteForaDaImagem(plano, imagem.w, imagem.h) : []), [plano, imagem])
  const av = useMemo(() => comFora(plano, avaliar(plano)), [plano, comFora])
  const avs = useMemo(() => ({ A: comFora(hist.A.presente, avaliar(hist.A.presente)), B: comFora(hist.B.presente, avaliar(hist.B.presente)), C: comFora(hist.C.presente, avaliar(hist.C.presente)) }), [hist, comFora])
  const M = useMemo(() => matrizVista(vista, dims.w, dims.h), [vista, dims.w, dims.h])
  const Minv = useMemo(() => inverter(M), [M])

  const confirmar = useCallback((novo: Plano) => { setRascunho(null); setHist((h) => ({ ...h, [ativo]: registrar(h[ativo], novo) })) }, [ativo])
  const editar = (f: (p: Plano) => Plano) => confirmar(f(structuredClone(hist[ativo].presente)))

  const mudarCatalogo = (catalogoAtq?: Selecao) => {
    editar(p => ({ ...p, catalogoAtq }))
    setCamada('plano'); setSemImplante(false); setPosModoBruto('nao'); setCortinaABBruto(false)
  }

  // guarda o trabalho de cada caso na sessão
  useEffect(() => {
    if (!imagem) return
    const t = setTimeout(() => { try { sessionStorage.setItem(CHAVE(casoId), JSON.stringify([hist.A.presente, hist.B.presente, hist.C.presente])) } catch { /* sem sessão */ } }, 300)
    return () => clearTimeout(t)
  }, [hist, casoId, imagem])

  const pronto = (p: Plano) => !!(p.cupula && p.haste)
  const prontos = (['A', 'B', 'C'] as IdPlano[]).filter((id) => pronto(hist[id].presente))
  const parAB = prontos.length >= 2 ? (prontos.includes(ativo) ? [ativo, ...prontos.filter((x) => x !== ativo)] : prontos).slice(0, 2) as [IdPlano, IdPlano] : null
  const qualCortina = passo === 3 && !rascunho ? cortinaAtiva({ cortinaAB, posModo }, !!imagemPos, !!parAB) : null
  const ab = qualCortina === 'ab' ? parAB : null
  // Quem chegou por último vence: o caso de exemplo (carregado ao abrir a tela) nunca passa por cima da radiografia que a pessoa subiu.
  const vez = useRef(0)
  const abrirCaso = useCallback(async (id: string) => {
    const minha = ++vez.current
    const c = CASOS.find((x) => x.id === id) ?? CASOS.find((x) => x.id === 'pelve-1')!
    let salvos: (Plano | undefined)[] = []
    try { const s = sessionStorage.getItem(CHAVE(c.id)); if (s) salvos = JSON.parse(s) } catch { /* nada salvo */ }
    const lerImagem = (nome: string) => fetch(`${import.meta.env.BASE_URL}casos/${nome}`).then(r => r.blob()).then(blob => createImageBitmap(blob))
    const lerPlano = (nome: string) => fetch(`${import.meta.env.BASE_URL}casos/${nome}`).then(r => r.text()).then(texto => desserializar(texto).planos)
    const [bmp, planos] = await Promise.all([
      lerImagem(c.arquivo),
      !salvos.length && c.plano ? lerPlano(c.plano) : salvos,
    ])
    if (minha !== vez.current) { bmp.close(); return }
    setVitrine(!salvos.length && !!c.plano)
    const vazio = (id: string, nome: string) => { const v = planoVazio(id, nome); v.lado = LADO_DO_CASO[c.id] ?? v.lado; return v }
    const h = { A: iniciar(planos[0] ?? vazio('A', 'Plano A')), B: iniciar(planos[1] ?? vazio('B', 'Plano B')), C: iniciar(planos[2] ?? vazio('C', 'Plano C')) }
    setImagemPos(null); setPlanoPos(null); setPosModoBruto('nao'); setCortinaABBruto(false)
    setCasoId(c.id); setImagem({ fonte: bmp, w: bmp.width, h: bmp.height, nome: c.arquivo, fotografada: false })
    setDetectorMmPx(undefined); setValorCalTxt(valoresDeExemplo())
    setHist(h); setAtivo('A'); setRascunho(null); setTemp([]); setSelecionado(undefined); setAuto(null); setPendente([]); setProva(null)
    const p = h.A.presente
    setMarcarSadio(false)
    // caso já planejado abre no resultado (Conferir); "Refazer as marcações" leva ao Marcar
    const n = pronto(p) ? 3 : p.calibracao.metodo === 'nenhuma' ? 0 : 1
    setMedida('lagrima'); setPasso(n); setFerr(n === 0 ? FERR_CAL_DO_CASO[c.id] ?? 'esfera' : n === 1 ? 'lagrima' : 'mover'); setCamada(n === 3 && !p.catalogoAtq ? 'reconstrucao' : 'plano')
    // O pré já pode aparecer. O pós é opcional e nunca passa por cima de uma troca de imagem.
    if (!c.pos) return
    const [bmpPos, planosPos] = await Promise.all([
      lerImagem(c.pos).catch(() => null),
      c.posPlano ? lerPlano(c.posPlano).catch(() => null) : null,
    ])
    if (!bmpPos) return
    if (minha !== vez.current) { bmpPos.close(); return }
    setImagemPos({ fonte: bmpPos, w: bmpPos.width, h: bmpPos.height, nome: c.pos, fotografada: false })
    setPlanoPos(planosPos?.[0] ?? null)
  }, [])
  useEffect(() => { void abrirCaso(casoId) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const abrirArquivo = async (f: File) => {
    if (f.size > 200 * 1024 * 1024) throw new Error('Arquivo acima de 200 MB.')
    const cab = new Uint8Array(await f.slice(128, 132).arrayBuffer())
    const dicom = /\.(dcm|dicom|ima)$/i.test(f.name) || String.fromCharCode(...cab) === 'DICM' || f.type === 'application/dicom'
    const h = vazios()
    try {
      if (dicom) {
        const { carregarDicom } = await import('../../ui/dicom')
        const d = await carregarDicom(await f.arrayBuffer())
        const cal = calibrarPorDicom(d.metadados)
        const det = d.metadados.imagerPixelSpacing ?? d.metadados.pixelSpacing
        setDetectorMmPx(det && det.every((x) => x > 0) ? (det[0] + det[1]) / 2 : undefined)
        const p = planoVazio('A', 'Plano A'); p.calibracao = { ...cal, avisos: [...cal.avisos, ...d.avisos] }
        h.A = iniciar(p)
        setImagem({ fonte: d.canvas, w: d.canvas.width, h: d.canvas.height, nome: f.name, incidencia: incidenciaDoArquivo(f), fotografada: false })
      } else {
        if (!/^image\/(png|jpeg|webp)$/.test(f.type)) throw new Error('Formatos aceitos: DICOM, PNG, JPEG ou WEBP.')
        setDetectorMmPx(undefined)
        const bmp = await createImageBitmap(f)
        setImagem({ fonte: bmp, w: bmp.width, h: bmp.height, nome: f.name, incidencia: incidenciaDoArquivo(f), fotografada: false })
      }
    } catch (e) { throw new Error(`Não consegui abrir a radiografia: ${(e as Error).message}`) }
    setPreviaAuto(null); plAuto.limpar(); setUmAUm(null); setCortinaABBruto(false) // nada do caso anterior (prévia do Planejar sozinho) sobre a imagem nova
    vez.current++ // o exemplo que ainda estiver carregando perde para a imagem da pessoa
    setImagemPos(null); setPlanoPos(null); setPosModoBruto('nao')
    setVitrine(false); setMarcarSadio(false)
    setValorCalTxt({ esfera: '', distancia: '', cabecaCal: '', semMarcador: '' }); setCasoId(`arquivo:${f.name}`); setHist(h); setAtivo('A'); setRascunho(null); setTemp([]); setPasso(0); setFerr('esfera'); setAuto(null); setPendente([]); setProva(null)
  }

  // enquadrar: ao entrar em cada passo, a região de interesse (quadril operado e fêmur proximal); "ver tudo" volta à imagem inteira
  const [tudo, setTudo] = useState(true)
  const estado = useRef({ plano, passo, tudo, casoId }); estado.current = { plano, passo, tudo, casoId }
  const ajustar = useCallback((verTudo?: boolean, forcada?: Regiao) => {
    const cx = caixaRef.current
    if (!cx || cx.clientWidth < 10) return
    const { plano: p, passo: n } = estado.current
    const esf = ESFERA_DO_CASO[estado.current.casoId]
    const naEsfera = n === 0 && esf && cx.clientWidth < 700 ? { x: esf.x - 4 * esf.r, y: esf.y - 3 * esf.r, w: 8 * esf.r, h: 6 * esf.r } : undefined
    const r = forcada ?? ((verTudo ?? estado.current.tudo) ? undefined : naEsfera ?? regiaoDoPasso(p, n, dims.w, dims.h))
    const R = r ?? { x: 0, y: 0, w: dims.w, h: dims.h }
    const cw = cx.clientWidth, ch = cx.clientHeight, util = Math.max(100, ch - 74)
    const z = Math.min(cw / R.w, util / R.h) * 0.96
    let panX = cw / 2 - (R.x + R.w / 2 - dims.w / 2) * z, panY = util / 2 + 2 - (R.y + R.h / 2 - dims.h / 2) * z
    // a radiografia cobre o visor sempre que é maior que ele (sem faixa preta ao lado da região)
    const iw = dims.w * z, ih = dims.h * z
    // um marco do "um a um" fica sempre no meio, mesmo perto da borda da imagem (a barra de ferramentas não o cobre)
    if (forcada) { setVista((v) => ({ ...v, zoom: z, panX, panY, rotacaoGraus: 0, espelhar: false })); return }
    panX = iw >= cw ? Math.max(cw - iw / 2, Math.min(iw / 2, panX)) : cw / 2
    // na esfera (perto da borda de baixo) o enquadramento pode passar da imagem, para a barra de ferramentas não cobrir a esfera
    if (naEsfera && r === naEsfera) panY = Math.max(panY, ch - 74 - ih / 2)
    else panY = ih >= ch ? Math.max(ch - ih / 2, Math.min(ih / 2, panY)) : ih <= util ? util / 2 + 2 : ih / 2
    setVista((v) => ({ ...v, zoom: z, panX, panY, rotacaoGraus: 0, espelhar: false }))
  }, [dims.w, dims.h])
  useEffect(() => {
    setTudo(true)
    const quadro = requestAnimationFrame(() => ajustar(true))
    return () => cancelAnimationFrame(quadro)
  }, [imagem, ajustar])
  useEffect(() => {
    if (!estado.current.tudo) ajustar(false)
  }, [passo, ajustar])
  // um a um: cada marco aplicado enquadrado de perto (a "lupa"); ao sair, a região do passo volta
  const marcaUm = umAUm?.marcas[umAUm.i]
  useEffect(() => {
    if (marcaUm) requestAnimationFrame(() => ajustar(false, caixaDaMarca(marcaUm, dims.w, dims.h)))
  }, [marcaUm, ajustar, dims.w, dims.h])
  useEffect(() => {
    const cx = caixaRef.current
    if (!cx) return
    let w0 = cx.clientWidth, h0 = cx.clientHeight
    const ro = new ResizeObserver(() => {
      if (Math.abs(cx.clientWidth - w0) > 40 || Math.abs(cx.clientHeight - h0) > 40) ajustar()
      else setVista((v) => ({ ...v }))
      w0 = cx.clientWidth; h0 = cx.clientHeight
    })
    ro.observe(cx); return () => ro.disconnect()
  }, [ajustar])

  // Mover conserva a etapa atual. A prova e a revisão automática têm desenhos próprios.
  const [medida, setMedida] = useState<MedidaAtq>('lagrima')
  const etapa = etapaAtq(plano, ladoMarca, medida)
  const dicaEtapa = textoDoMarco(etapa.titulo)
  const individual = passo === 1 && !prova && !umAUm && !auto && !ab
  // desenho
  useEffect(() => {
    const cv = cvRef.current, cx = caixaRef.current
    if (!cv || !cx || !imagem) return
    const dpr = window.devicePixelRatio || 1
    const W = cx.clientWidth, H = cx.clientHeight
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) }
    const ctx = cv.getContext('2d')!
    const rc = cv.getBoundingClientRect()
    // O aviso de celular é irmão do contêiner do canvas, dentro do mesmo visor.
    const visor = cx.closest('.v-visor') ?? cx
    const reservas = Array.from(visor.querySelectorAll<HTMLElement>('.v-selo, .v-dock, .v-zoom, .v-borda-aviso, .v-credito, .v-aviso-pc, .imp-legenda')).map((el) => el.getBoundingClientRect())
      .filter((b) => b.width > 0).map((b) => ({ x: b.left - rc.left - 4, y: b.top - rc.top - 4, w: b.width + 8, h: b.height + 8 }))
    // só o que se edita no passo aparece inteiro: calibrar e marcar sem implante; implante e conferir com os marcos discretos
    const op = { camada: passo < 2 || semImplante ? 'original' as Camada : camada, opacidadeImplantes: 0.95, selecionado, ladoOperado: plano.lado, mostrarMedidas: rotulos, estiloImplante: estilo, reservas, recortarTudo: true, marcosDiscretos: passo !== 1, ocultarMarcos: ocultarMarcos || individual }
    const estImg = { brilho: vista.brilho * (1 + jan.brilho * 1.5), contraste: vista.contraste * jan.contraste, inverter: jan.inv }
    const posAtivo = passo === 3 && posModo !== 'nao' && !!imagemPos && !rascunho
    if (posAtivo) {
      // pós real: a imagem do pós levada ao quadro do pré por uma escala e um deslocamento fixos (pelve a olho); só desenho
      const A = POS_ATQ[casoId], vz = planoPos ?? planoVazio('X', 'pos')
      const Mp = A ? { a: M.a * A.s, b: M.b * A.s, c: M.c * A.s, d: M.d * A.s, e: M.a * A.tx + M.c * A.ty + M.e, f: M.b * A.tx + M.d * A.ty + M.f } : M
      const dp = { w: imagemPos!.w, h: imagemPos!.h }
      // o pós com os marcos e a cúpula de 48 mm medidos nele (a escala é a dele); sem o plano medido, só a imagem
      const opPos = { camada: (planoPos ? 'plano' : 'original') as Camada, opacidadeImplantes: 0.95, ladoOperado: plano.lado, mostrarMedidas: rotulos && !!planoPos, estiloImplante: 'molde' as EstiloImplante, reservas, recortarTudo: true, marcosDiscretos: posModo === 'cortina', ocultarMarcos: ocultarMarcos || !planoPos }
      const soPos = (Mx = Mp, extra: Partial<typeof opPos> = {}) => desenhar(ctx, imagemPos!.fonte, dp, Mx, dpr, vz, avaliar(vz), { ...opPos, ...extra }, estImg)
      if (posModo === 'pos') soPos()
      else if (posModo === 'lado') {
        // lado a lado na MESMA escala em milímetros: cada metade centrada no quadril operado da sua radiografia
        const Wc = cv.width / dpr, Hc = cv.height / dpr, meio = Wc / 2, util = Math.max(100, Hc - 74)
        const kPre = plano.calibracao.mmPorPx, kPos = vz.calibracao.mmPorPx
        const cPre = plano.cupula?.centro ?? av.pre[plano.lado].centro ?? { x: dims.w / 4, y: dims.h / 2 }
        const cPos = vz.cupula?.centro ?? { x: dp.w / 4, y: dp.h / 2 }
        // janela de 150 × 210 mm em cada metade (do ilíaco acima da cúpula ao terço proximal da diáfise)
        const z = Math.min((meio - 12) / 150, util / 210) // px de tela por mm, o mesmo nos dois lados
        const fix = (k: number, c: Vec, x0: number): typeof M => ({ a: z * k, b: 0, c: 0, d: z * k, e: x0 + meio / 2 - z * k * c.x, f: util / 2 + 4 - z * k * (c.y + 62 / k) })
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#05080a'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.restore()
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.rect(0, 0, Math.round(meio * dpr) - 1, cv.height); ctx.clip()
        desenhar(ctx, imagem.fonte, dims, fix(kPre, cPre, 0), dpr, plano, av, { ...op, camada: 'plano', selecionado: undefined, reservas: [] }, estImg)
        ctx.restore()
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.rect(Math.round(meio * dpr) + 1, 0, cv.width, cv.height); ctx.clip()
        soPos(fix(kPos, cPos, meio), { mostrarMedidas: false })
        ctx.restore()
        // divisória e títulos (texto da tela, fora das radiografias)
        ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(meio - 1, 0, 2, Hc)
        ctx.font = '600 13px system-ui, sans-serif'; ctx.textBaseline = 'top'
        const titulo = (t: string, x: number) => { const w = ctx.measureText(t).width + 16; ctx.fillStyle = 'rgba(5,8,10,.78)'; ctx.fillRect(x, 52, w, 24); ctx.fillStyle = '#f2f5f7'; ctx.fillText(t, x + 8, 57) }
        const estimada = !escalaMedida(vz.calibracao) || !escalaMedida(plano.calibracao)
        titulo(`Planejado · ${plano.nome} · ${estimada ? '≈ ' : ''}${kPre.toFixed(3).replace('.', ',')} mm/px`, 12)
        titulo(`Realizado · pós real · ${estimada ? '≈ ' : ''}${kPos.toFixed(3).replace('.', ',')} mm/px`, meio + 12)
        // a régua só tem valor quantitativo quando as duas imagens estão calibradas
        const regua = (x: number) => { const L = 50 * z, y = util - 6; ctx.fillStyle = 'rgba(5,8,10,.78)'; ctx.fillRect(x - 6, y - 20, L + 12, 28); ctx.fillStyle = '#f2f5f7'; ctx.fillRect(x, y, L, 2); ctx.fillRect(x, y - 5, 2, 7); ctx.fillRect(x + L - 2, y - 5, 2, 7); ctx.font = '500 11px system-ui, sans-serif'; ctx.textBaseline = 'alphabetic'; ctx.fillText(estimada ? '≈ 50 mm' : '50 mm', x + L / 2 - 15, y - 6) }
        if (!estimada) { regua(18); regua(meio + 18) }
        ctx.restore()
      } else {
        const xd = Math.round(posAB * cv.width)
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.rect(0, 0, xd, cv.height); ctx.clip()
        desenhar(ctx, imagem.fonte, dims, M, dpr, plano, av, { ...op, selecionado: undefined }, estImg)
        ctx.restore()
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.rect(xd, 0, cv.width - xd, cv.height); ctx.clip()
        soPos()
        ctx.restore()
      }
    } else if (ab) {
      // cortina: o mesmo enquadramento, o plano da esquerda até a alça e o da direita depois dela
      const xd = Math.round(posAB * cv.width)
      ab.forEach((id, i) => {
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath()
        if (i === 0) ctx.rect(0, 0, xd, cv.height); else ctx.rect(xd, 0, cv.width - xd, cv.height)
        ctx.clip()
        desenhar(ctx, imagem.fonte, dims, M, dpr, hist[id].presente, avs[id], { ...op, selecionado: undefined, ladoOperado: hist[id].presente.lado }, estImg)
        ctx.restore()
      })
    } else desenhar(ctx, imagem.fonte, dims, M, dpr, plano, av, op, estImg)
    ctx.setTransform(M.a * dpr, M.b * dpr, M.c * dpr, M.d * dpr, M.e * dpr, M.f * dpr)
    if (espelho > 0 && passo >= 1 && !ab && !posAtivo) desenharEspelho(ctx, imagem.fonte, dims, plano, espelho, vista.zoom)
    if (individual && !ocultarMarcos) desenharEtapaAtq(ctx, etapa, vista.zoom)
    if (!catalogo && fantasma && passo === 2 && camada === 'plano' && !ab && !posAtivo && !semImplante) desenharVizinhos(ctx, plano, vista.zoom, dims, ancora)
    for (const p of temp) { ctx.beginPath(); ctx.arc(p.x, p.y, 5 / vista.zoom, 0, Math.PI * 2); ctx.fillStyle = '#7fd3ff'; ctx.fill(); ctx.lineWidth = 1.5 / vista.zoom; ctx.strokeStyle = '#0b1a22'; ctx.stroke() }
    // prévia do Reconhecer: translúcida, tracejada, na cor da confiança (não está no plano)
    if (auto && !auto.lendo && !auto.aplicado && passo === 1) for (const mk of auto.marcas) {
      const cor = COR_CONF[mk.nivel], z = vista.zoom
      ctx.save(); ctx.globalAlpha = 0.85; ctx.setLineDash([6 / z, 5 / z]); ctx.lineWidth = 2 / z; ctx.strokeStyle = cor
      if (mk.forma === 'circulo' && mk.pontos.length >= 3) { const c = ajustarCirculo(mk.pontos); ctx.beginPath(); ctx.arc(c.centro.x, c.centro.y, c.raio, 0, Math.PI * 2); ctx.stroke() }
      if (mk.forma === 'linha') { ctx.beginPath(); ctx.moveTo(mk.pontos[0].x, mk.pontos[0].y); ctx.lineTo(mk.pontos[1].x, mk.pontos[1].y); ctx.stroke() }
      ctx.setLineDash([])
      for (const p of mk.pontos) {
        ctx.beginPath(); ctx.arc(p.x, p.y, 6 / z, 0, Math.PI * 2)
        ctx.globalAlpha = 0.5; ctx.fillStyle = cor; ctx.fill()
        ctx.globalAlpha = 0.9; ctx.lineWidth = 1.5 / z; ctx.strokeStyle = '#ffffff'; ctx.stroke()
      }
      ctx.restore()
    }
    // um a um: anel dourado em volta do marco em foco
    if (marcaUm && passo === 1) {
      const z = vista.zoom, b = caixaDaMarca(marcaUm, dims.w, dims.h), cx = b.x + b.w / 2, cy = b.y + b.h / 2
      const xs = marcaUm.pontos.map((p) => p.x), ys = marcaUm.pontos.map((p) => p.y)
      const r = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + 22 / z
      ctx.save(); ctx.strokeStyle = 'rgba(244,207,124,.95)'; ctx.lineWidth = 2 / z; ctx.setLineDash([7 / z, 5 / z])
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
    }
    // modo prova: gabarito do exemplo em lilás (losango; cabeça e eixo tracejados), ligado ao ponto da pessoa
    if (prova?.fase === 'gabarito' && passo === 1) {
      const z = vista.zoom, gp = pontosProva(prova.gab), sp = pontosProva(plano)
      ctx.save(); ctx.strokeStyle = COR_GABARITO; ctx.lineWidth = 2 / z
      ctx.setLineDash([6 / z, 5 / z])
      for (const l of ['D', 'E'] as Lado[]) {
        const q = prova.gab.marcos[l]
        if (q.bordaCabeca.length >= 3) { const c = ajustarCirculo(q.bordaCabeca); ctx.beginPath(); ctx.arc(c.centro.x, c.centro.y, c.raio, 0, Math.PI * 2); ctx.stroke() }
        if (q.eixoProximal && q.eixoDistal) { ctx.beginPath(); ctx.moveTo(q.eixoProximal.x, q.eixoProximal.y); ctx.lineTo(q.eixoDistal.x, q.eixoDistal.y); ctx.stroke() }
      }
      ctx.lineWidth = 1.4 / z; ctx.setLineDash([4 / z, 3 / z])
      for (const [k, g] of Object.entries(gp)) { const v = sp[k]; if (g && v) { ctx.beginPath(); ctx.moveTo(v.x, v.y); ctx.lineTo(g.x, g.y); ctx.stroke() } }
      ctx.setLineDash([])
      for (const g of Object.values(gp)) {
        if (!g) continue
        const r = 7 / z
        ctx.beginPath(); ctx.moveTo(g.x, g.y - r); ctx.lineTo(g.x + r, g.y); ctx.lineTo(g.x, g.y + r); ctx.lineTo(g.x - r, g.y); ctx.closePath()
        ctx.fillStyle = 'rgba(201,139,255,.35)'; ctx.fill(); ctx.lineWidth = 2 / z; ctx.strokeStyle = COR_GABARITO; ctx.stroke()
      }
      ctx.restore()
    }
  })

  // ---------------------------------------------------------------- interação
  const pontos = (p: Plano) => {
    const out: { id: string; v: Vec }[] = []
    if (p.marcos.lagrimaD) out.push({ id: 'lagrimaD', v: p.marcos.lagrimaD })
    if (p.marcos.lagrimaE) out.push({ id: 'lagrimaE', v: p.marcos.lagrimaE })
    for (const l of ['D', 'E'] as const) {
      const q = p.marcos[l]
      q.bordaCabeca.forEach((v, i) => out.push({ id: `${l}.bordaCabeca.${i}`, v }))
      for (const k of ['trocanterMenor', 'eixoProximal', 'eixoDistal', 'meioColo', 'bordaLateralAcetabulo'] as const) { const v = q[k]; if (v) out.push({ id: `${l}.${k}`, v }) }
    }
    return out
  }
  const moverPonto = (p: Plano, id: string, v: Vec): Plano => {
    const n = structuredClone(p)
    if (id === 'lagrimaD' || id === 'lagrimaE') n.marcos[id] = v
    else { const [l, k, i] = id.split('.') as [Lado, string, string?]; if (k === 'bordaCabeca') n.marcos[l].bordaCabeca[Number(i)] = v; else (n.marcos[l] as unknown as Record<string, Vec>)[k] = v }
    return n
  }
  const acertar = (pi: Vec, raio: number) => {
    const tol = raio / vista.zoom
    let melhor: { id: string; d: number } | undefined
    const ver = (id: string, v: Vec) => { const d = dist(v, pi); if (d < tol && (!melhor || d < melhor.d)) melhor = { id, d } }
    if (passo === 1) { for (const e of pontos(plano)) if (!individual || (!ocultarMarcos && etapa.pts.some(pt => pt.id === e.id))) ver(e.id, e.v); return melhor?.id }
    if (passo !== 2) return undefined
    if (catalogo) return semImplante ? undefined : alvoCatalogo(plano, pi, tol)
    const f = faceCupula(plano)
    if (f) ver('cupula.alca', f.a)
    if (plano.cupula) ver('cupula', plano.cupula.centro)
    if (plano.haste && camada !== 'reconstrucao') { const c = contornoHasteImg(plano); ver('haste.alca', c[6]); if (!melhor && dentro(pi, c)) melhor = { id: 'haste', d: 0 } }
    if (!melhor && plano.cupula && dist(pi, plano.cupula.centro) < (modeloCupula(plano.cupula.modelo).tamanhos.find((t) => t.rotulo === plano.cupula!.tamanho)!.diametroExternoMm / 2) / plano.calibracao.mmPorPx) melhor = { id: 'cupula', d: 0 }
    return melhor?.id
  }
  const marcar = (pi: Vec) => {
    const l = ladoMarca
    if (ferr === 'semMarcador') return
    if (ehMetodoAtq(ferr)) { setTemp((t) => (t.length >= METODOS[ferr].maximo ? (ferr === 'distancia' ? [pi] : [...t.slice(1), pi]) : [...t, pi])); return }
    if (ferr === 'lagrima') editar((p) => ({ ...p, marcos: { ...p.marcos, [l === 'D' ? 'lagrimaD' : 'lagrimaE']: pi } }))
    else if (ferr === 'cabeca') editar((p) => { p.marcos[l].bordaCabeca.push(pi); return p })
    else if (ferr === 'trocanter') editar((p) => { p.marcos[l].trocanterMenor = pi; return p })
    else if (ferr === 'colo') editar((p) => { p.marcos[l].meioColo = pi; return p })
    else if (ferr === 'borda') editar((p) => { p.marcos[l].bordaLateralAcetabulo = pi; return p })
    else if (ferr === 'eixo') {
      const q = plano.marcos[l]
      editar((p) => { if (!q.eixoProximal || q.eixoDistal) { p.marcos[l].eixoProximal = pi; p.marcos[l].eixoDistal = undefined } else p.marcos[l].eixoDistal = pi; return p })
    }
  }
  const dedos = useRef(new Map<number, Vec>())
  const pinca = useRef<{ d0: number; m0: Vec; vista0: Vista } | null>(null)
  const meio = () => { const [a, b] = [...dedos.current.values()]; return { m: vec((a.x + b.x) / 2, (a.y + b.y) / 2), d: Math.hypot(a.x - b.x, a.y - b.y) } }
  const paraImg = (t: Vec) => ({ x: Minv.a * t.x + Minv.c * t.y + Minv.e, y: Minv.b * t.x + Minv.d * t.y + Minv.f })
  const aoPressionar = (e: RPE<HTMLCanvasElement>) => {
    if (previaAuto) return
    const r = e.currentTarget.getBoundingClientRect(), tela = vec(e.clientX - r.left, e.clientY - r.top)
    if (e.pointerType === 'touch') {
      dedos.current.set(e.pointerId, tela)
      if (dedos.current.size === 2) { arrasto.current = null; setRascunho(null); const { m, d } = meio(); pinca.current = { d0: Math.max(d, 1), m0: m, vista0: vista }; e.currentTarget.setPointerCapture(e.pointerId); return }
      if (dedos.current.size > 2) return
    }
    const pi = paraImg(tela)
    e.currentTarget.setPointerCapture(e.pointerId)
    const alvo = e.button === 0 && !e.altKey ? acertar(pi, e.pointerType === 'touch' ? 24 : 10) : undefined
    if (ferr !== 'mover' && e.button === 0 && !e.altKey && (!individual || !alvo)) { marcar(pi); return }
    const bloq = (alvo?.startsWith('cupula') && plano.bloqueios.cupula) || (alvo?.startsWith('haste') && plano.bloqueios.haste)
    setSelecionado(alvo && !bloq ? alvo.replace('.alca', '') : undefined)
    arrasto.current = { alvo: bloq ? 'pan' : alvo ?? 'pan', inicio: pi, plano0: plano, vista0: vista, tela0: tela }
  }
  const aoMover = (e: RPE<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), tela = vec(e.clientX - r.left, e.clientY - r.top)
    if (e.pointerType === 'touch' && dedos.current.has(e.pointerId)) dedos.current.set(e.pointerId, tela)
    const pc = pinca.current
    if (pc && dedos.current.size >= 2) {
      const { m, d } = meio(), z = Math.max(0.05, Math.min(20, pc.vista0.zoom * d / pc.d0)), k = z / pc.vista0.zoom
      setVista({ ...pc.vista0, zoom: z, panX: m.x - (pc.m0.x - pc.vista0.panX) * k, panY: m.y - (pc.m0.y - pc.vista0.panY) * k }); return
    }
    const a = arrasto.current
    if (!a) return
    if (a.alvo === 'pan') { setVista({ ...a.vista0, panX: a.vista0.panX + tela.x - a.tela0.x, panY: a.vista0.panY + tela.y - a.tela0.y }); return }
    const pi = paraImg(tela), d = sub(pi, a.inicio), p0 = a.plano0
    let n: Plano
    if (a.alvo === 'cupula' && p0.cupula) n = { ...p0, cupula: { ...p0.cupula, centro: { x: p0.cupula.centro.x + d.x, y: p0.cupula.centro.y + d.y } } }
    else if (a.alvo === 'cupula.alca' && p0.cupula) {
      const linha = p0.marcos.lagrimaD && p0.marcos.lagrimaE ? sub(p0.marcos.lagrimaE, p0.marcos.lagrimaD) : vec(1, 0)
      n = { ...p0, cupula: { ...p0.cupula, inclinacao: Math.round(anguloEntreRetas(sub(pi, p0.cupula.centro), linha) * 2) / 2 } }
    } else if (a.alvo === 'haste' && p0.haste) n = { ...p0, haste: { ...p0.haste, origem: { x: p0.haste.origem.x + d.x, y: p0.haste.origem.y + d.y } } }
    else if (a.alvo === 'haste.alca' && p0.haste) { const v = unit(sub(pi, p0.haste.origem)); n = { ...p0, haste: { ...p0.haste, angulo: Math.round(((Math.atan2(-v.x, v.y) * 180) / Math.PI) * 4) / 4 } } }
    else if (a.alvo.startsWith('haste') || a.alvo.startsWith('cupula')) return
    else n = moverPonto(p0, a.alvo, pi)
    setRascunho(n)
  }
  const aoSoltar = (e?: RPE<HTMLCanvasElement>) => {
    if (e?.pointerType === 'touch') { dedos.current.delete(e.pointerId); if (pinca.current) { if (dedos.current.size < 2) { pinca.current = null; arrasto.current = null } return } }
    if (rascunho) confirmar(rascunho)
    arrasto.current = null
  }
  const zoomEm = (f: number, tx?: number, ty?: number) => setVista((v) => {
    const cx = caixaRef.current!, x = tx ?? cx.clientWidth / 2, y = ty ?? cx.clientHeight / 2
    const z = Math.max(0.05, Math.min(20, v.zoom * f)), k = z / v.zoom
    return { ...v, zoom: z, panX: x - (x - v.panX) * k, panY: y - (y - v.panY) * k }
  })
  useEffect(() => {
    const cv = cvRef.current
    if (!cv) return
    const roda = (e: WheelEvent) => { e.preventDefault(); const r = cv.getBoundingClientRect(); zoomEm(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top) }
    cv.addEventListener('wheel', roda, { passive: false }); return () => cv.removeEventListener('wheel', roda)
  })

  const trocarHaste = (s: number) => { const p = hist[ativo].presente; if (catalogoDo(p) || !p.haste || p.bloqueios.haste) return; confirmar({ ...p, haste: trocarTamanhoHaste(p, tamanhoVizinho(modeloHaste(p.haste.modelo).tamanhos, p.haste.tamanho, s), ancora) }) }
  const trocarCupula = (s: number) => { const p = hist[ativo].presente; if (catalogoDo(p) || !p.cupula || p.bloqueios.cupula) return; confirmar({ ...p, cupula: { ...p.cupula, tamanho: tamanhoVizinho(modeloCupula(p.cupula.modelo).tamanhos, p.cupula.tamanho, s) } }) }
  const posicionar = () => {
    try {
      const p = structuredClone(hist[ativo].presente)
      p.cupula = sugerirCupula(p)
      p.haste = sugerirHaste(p, { modelo: CATALOGO.hastes[0].id, tamanho: '6', variante: 'std', colo: 0, cabecaMm: 32 })
      confirmar(p); setSelecionado('haste'); setMsg('')
    } catch (err) { setMsg((err as Error).message) }
  }
  const planejarSozinho = () => {
    try {
      const r = planejarAtq(hist[ativo].presente, imagem ? { largura: imagem.w, altura: imagem.h } : undefined), av2 = avaliar(r.plano), un = av2.unidade
      const fx = (x: number | undefined, s = false) => x === undefined || !Number.isFinite(x) ? '—' : Math.round(x) === 0 ? '0' : `${s && x > 0 ? '+' : ''}${x.toFixed(0)}`
      setPreviaAuto(r.plano)
      plAuto.setPlano({ pontos: {}, opcoes: {}, escolhas: r.escolhas, avisos: r.avisos,
        escala: av2.calibrada && r.plano.calibracao.confianca !== 'baixa' ? undefined : r.plano.calibracao.descricao,
        resumo: [
          { rot: 'Cúpula · haste', tamanho: 'atq-cupula-haste' as const, val: `${r.plano.cupula!.tamanho.replace(' mm', '')} · ${r.plano.haste!.tamanho}`, un: '', destaque: true, nota: `cabeça ${r.plano.haste!.cabecaMm} mm` },
          { rot: 'Discrepância final', faixa: 'atq-discrepancia', val: fx(r.discrepanciaFinalMm, true), un, nota: `antes ${fx(av2.discrepanciaPreMm, true)}` },
          { rot: 'Offset × outro lado', val: fx(r.diferencaOffsetMm, true), un },
        ] })
      plAuto.setEstado('previa'); setMsg('')
    } catch (err) { setMsg((err as Error).message) }
  }
  const aplicarSozinho = () => { if (!previaAuto) return; confirmar(previaAuto); setPreviaAuto(null); setSelecionado('haste'); plAuto.setEstado('aplicado') }
  const descartarSozinho = () => { setPreviaAuto(null); plAuto.limpar() }
  // na prova, desfazer para no começo dela (sem marcos): nunca devolve os marcos do exemplo
  const provaNoInicio = !!prova && pontos(hist[ativo].presente).length === 0
  const desf = () => { if (provaNoInicio) return; setPendente([]); setHist((h) => ({ ...h, [ativo]: desfazer(h[ativo]) })) }
  const refa = () => setHist((h) => ({ ...h, [ativo]: refazer(h[ativo]) }))

  // teclado
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.defaultPrevented || modalAberto()) return
      if (/^(INPUT|SELECT|TEXTAREA)$/.test((e.target as HTMLElement)?.tagName)) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) refa(); else desf(); return }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); refa(); return }
      if (e.key === 'Escape') { if (umAUm) { setUmAUm(null); setMsg('') } setFerr('mover'); setTemp([]); setSelecionado(undefined); return }
      if (e.key === 'f') { ajustar(true); setTudo(true); return }
      if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'i') { setJan((j) => ({ ...j, inv: !j.inv })); return }
      if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'j') { setPainelJan((v) => !v); return }
      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'v') { setFantasma(!fantasma); return }
      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'l') { setPainelCam((v) => !v); return }
      const p = hist[ativo].presente, mmPx = (e.shiftKey ? 2 : 0.5) / p.calibracao.mmPorPx
      if (!e.ctrlKey && !e.altKey && !e.metaKey && (e.key === ',' || e.key === '.')) {
        if (passo === 2 && !previaAuto) trocarCupula(e.key === '.' ? 1 : -1)
        return
      }
      if (selecionado === 'haste' && p.haste && !p.bloqueios.haste) {
        const h = p.haste, ang = (h.angulo * Math.PI) / 180, dAx = { x: -Math.sin(ang), y: Math.cos(ang) }, s = p.lado === 'D' ? 1 : -1, dMed = { x: Math.cos(ang) * s, y: Math.sin(ang) * s }
        const mv = (v: Vec, f: number) => editar((q) => { q.haste!.origem = { x: h.origem.x + v.x * f * mmPx, y: h.origem.y + v.y * f * mmPx }; return q })
        if (e.key === 'ArrowDown') { e.preventDefault(); mv(dAx, 1) } else if (e.key === 'ArrowUp') { e.preventDefault(); mv(dAx, -1) }
        else if (e.key === 'ArrowRight') { e.preventDefault(); mv(dMed, s) } else if (e.key === 'ArrowLeft') { e.preventDefault(); mv(dMed, -s) }
        else if (e.key === '+' || e.key === '=') trocarHaste(1); else if (e.key === '-') trocarHaste(-1)
        else if (e.key === 'q') editar((q) => { q.haste!.angulo -= 0.5; return q }); else if (e.key === 'e') editar((q) => { q.haste!.angulo += 0.5; return q })
      } else if (selecionado === 'cupula' && p.cupula && !p.bloqueios.cupula) {
        const c = p.cupula.centro, mv = (dx: number, dy: number) => editar((q) => { q.cupula!.centro = { x: c.x + dx * mmPx, y: c.y + dy * mmPx }; return q })
        if (e.key.startsWith('Arrow')) e.preventDefault()
        if (e.key === 'ArrowDown') mv(0, 1); else if (e.key === 'ArrowUp') mv(0, -1); else if (e.key === 'ArrowRight') mv(1, 0); else if (e.key === 'ArrowLeft') mv(-1, 0)
        else if (e.key === '+' || e.key === '=') trocarCupula(1); else if (e.key === '-') trocarCupula(-1)
        else if (e.key === 'q') editar((q) => { q.cupula!.inclinacao -= 1; return q }); else if (e.key === 'e') editar((q) => { q.cupula!.inclinacao += 1; return q })
      } else if (e.key === '+' || e.key === '=') trocarHaste(1); else if (e.key === '-') trocarHaste(-1)
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })

  const sugerirCabeca = () => {
    if (!imagem) return
    const l = ladoMarca, q = plano.marcos[l].bordaCabeca
    if (!q.length) { setMsg('Toque uma vez sobre a cabeça antes.'); return }
    const semente = q.length >= 3 ? ajustarCirculo(q).centro : { x: q.reduce((a, p) => a + p.x, 0) / q.length, y: q.reduce((a, p) => a + p.y, 0) / q.length }
    const cal = plano.calibracao.metodo !== 'nenhuma'
    const rMin = cal ? 17 / plano.calibracao.mmPorPx : imagem.w * 0.02, rMax = cal ? 32 / plano.calibracao.mmPorPx : imagem.w * 0.08
    const meia = rMax * 1.7, esc = Math.min(1, 220 / (2 * meia)), x0 = semente.x - meia, y0 = semente.y - meia, lado = Math.round(2 * meia * esc)
    const c = circuloPorRaios(recortarCinza(imagem.fonte, x0, y0, lado, lado, esc), { x: meia * esc, y: meia * esc }, Math.max(4, rMin * esc), rMax * esc)
    if (!c) { setMsg('Não achei a borda. Marque à mão.'); return }
    const ord = [...c.pontos].sort((a, b) => Math.atan2(a.y - c.cy, a.x - c.cx) - Math.atan2(b.y - c.cy, b.x - c.cx))
    const s = Math.max(1, ord.length / 10)
    const pts = Array.from({ length: Math.min(10, ord.length) }, (_, k) => ord[Math.floor(k * s)]).map((p) => vec(x0 + p.x / esc, y0 + p.y / esc))
    editar((p) => { p.marcos[l].bordaCabeca = pts; return p })
    setMsg(`Borda sugerida (${Math.round(c.confianca * 100)}% de confiança). Confira.`)
  }

  // reconhecimento automático (nucleo/autoMarcos, já com a regra de sanidade): primeiro a PRÉVIA, translúcida e na
  // cor da confiança; o plano só muda em "Aplicar" (UM passo do histórico) e "Desfazer" volta ao estado anterior
  const reconhecer = async () => {
    if (!imagem) return
    setAuto({ lendo: true }); setUmAUm(null)
    await new Promise((r) => setTimeout(r, 30))
    const t0 = performance.now()
    try {
      // a leitura da pelve (casos modelo + rede de pelve + círculo, a mesma da transtrocantérica) e o detector clássico
      // da ATQ (lágrimas e trocânter menor) rodam juntos; sem a rede, fica só o clássico, como antes
      const e = Math.min(1, 900 / Math.max(imagem.w, imagem.h))
      const k = Math.min(1, 1024 / Math.max(imagem.w, imagem.h)), W = Math.round(imagem.w * k), H = Math.round(imagem.h * k)
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H
      const g = cv.getContext('2d', { willReadFrequently: true })!
      g.drawImage(imagem.fonte, 0, 0, W, H)
      const caso = CASOS.find((x) => x.id === casoId)
      const cinza = recortarCinza(imagem.fonte, 0, 0, Math.round(imagem.w * e), Math.round(imagem.h * e), e)
      const [classica, pelve] = await Promise.all([
        detectorClassico.detectar({ imagem: cinza, escala: e }),
        import('./lerPelveAtq').then((m) => m.lerPelveAtq(g.getImageData(0, 0, W, H), caso && !casoId.startsWith('arquivo:') ? caso.arquivo : undefined)).catch(() => null),
      ])
      const j = juntarLeituraAtq(pelve?.marcos ?? null, k, classica, { im: cinza, e })
      const leitura = j.leitura
      const antes = hist[ativo].presente, r = aplicarLeitura(antes, leitura)
      const notaRede = pelve ? 'Cabeça e eixo da diáfise pela leitura de pelve AP (casos modelo e rede de pelve no seu aparelho), a mesma da transtrocantérica. Lágrimas e trocânter menor pela leitura clássica.' : 'A rede de pelve não carregou: medi só com a leitura clássica (cabeça e eixo sem a confirmação da rede).'
      setAuto({ lendo: false, itens: r.itens, lim: j.limiares, rede: !!pelve, ms: Math.round(performance.now() - t0), avisos: r.mudou ? [notaRede, ...r.avisos] : ['Nada foi reconhecido com confiança. Marque à mão.', notaRede, ...r.avisos], leitura: r.mudou ? leitura : undefined, marcas: r.mudou ? marcasDaPrevia(antes, r.plano, leitura, j.limiares) : [], restam: faltamNo(r.mudou ? r.plano : antes) })
    } catch (err) { setAuto({ lendo: false, itens: [], lim: limiaresAtq(false), rede: false, avisos: [`A leitura falhou: ${(err as Error).message}. Nada mudou.`], marcas: [], restam: faltamNo(hist[ativo].presente) }) }
  }
  const aplicarAuto = () => {
    if (!auto || auto.lendo || !auto.leitura) return
    const antes = hist[ativo].presente, r = aplicarLeitura(antes, auto.leitura)
    if (!r.mudou) { setAuto(null); return }
    confirmar(r.plano)
    const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
    // o ✓ desses passos só volta quando a pessoa passar por eles (irPasso), não por efeito do Reconhecer
    setPendente([...(igual(antes.marcos, r.plano.marcos) ? [] : [1]), ...(igual(antes.cupula, r.plano.cupula) && igual(antes.haste, r.plano.haste) ? [] : [2])])
    setAuto({ ...auto, itens: r.itens, avisos: r.avisos, aplicado: { antes, depois: r.plano }, restam: faltamNo(r.plano) })
    // como nos outros módulos, a conferência começa sozinha, ponto a ponto sobre a imagem (menor confiança primeiro)
    const mk = marcasDaPrevia(antes, r.plano, auto.leitura, auto.lim).sort((a, b) => a.confianca - b.confianca)
    if (mk.length) { setUmAUm({ i: 0, marcas: mk }); setFerr('mover') }
  }
  const desfazerAuto = () => {
    if (!auto || auto.lendo || !auto.aplicado) return
    // ainda é o mesmo plano aplicado: Desfazer do histórico; se houve edição depois, volta ao plano de antes
    if (hist[ativo].presente === auto.aplicado.depois) desf(); else { confirmar(auto.aplicado.antes); setPendente([]) }
    setAuto(null); setUmAUm(null)
  }

  // ---------------------------------------------------------------- modo prova
  const comecarProva = async () => {
    const c = CASOS.find((x) => x.id === casoId)
    if (!c?.plano) return
    try {
      const gab = desserializar(await (await fetch(`${import.meta.env.BASE_URL}casos/${c.plano}`)).text()).planos[0]
      if (!gab) return
      const antes = hist[ativo].presente
      confirmar(semMarcos(antes)); setAuto(null); setPendente([]); setMsg(''); setTemp([]); setSelecionado(undefined)
      setMarcarSadio(false); setFerr('lagrima'); setProva({ fase: 'marcando', antes, gab })
    } catch (err) { setMsg(`Não consegui abrir o gabarito: ${(err as Error).message}`) }
  }
  const sairProva = () => { if (prova) confirmar(prova.antes); setProva(null); setFerr('mover') }

  // ---------------------------------------------------------------- exportar
  const snapRecomeco = useRef<typeof hist | null>(null)
  const exportar = (formato?: FormatoLaudo) => {
    if (!imagem) return
    const linhas = [
      `OrtoQuestões Planejador · ATQ · ${plano.nome} · lado ${plano.lado === 'D' ? 'direito' : 'esquerdo'} · uso educacional`,
      ...(catalogo ? [...linhasCatalogo(catalogo), ...(avisoCatalogo ? [avisoCatalogo] : []), escalaDisponivel(plano) ? plano.calibracao.descricao : 'Sem escala confirmada. Molde oculto.'] : [
      ...(plano.cupula ? [comReferencia(`Tamanho da cúpula ${plano.cupula.tamanho}`, 'quadril'),
        comReferencia(`Inclinação da cúpula ${plano.cupula.inclinacao}°`, 'quadril', { id: 'inclinacao-cupula', un: '°' })] : ['Cúpula —']),
      plano.haste ? comReferencia(`Haste ${plano.haste.tamanho} ${plano.haste.variante === 'std' ? 'Padrão' : 'Alto'}, cabeça ${plano.haste.cabecaMm} mm`, 'quadril') : 'Haste —',
      comReferencia(`Discrepância ${fmtS(av.discrepanciaPreMm)} → ${fmtS(av.reducao?.discrepanciaResidualMm)} ${av.unidade}`, 'quadril', { id: 'atq-discrepancia', un: av.unidade }, !medidaReal),
      ...(Number.isFinite(av.cupula?.coberturaLateralPct) ? [comReferencia(`Cobertura lateral ${fmt(av.cupula?.coberturaLateralPct, 0)}% (2D)`, 'quadril')] : []),
      ...(Number.isFinite(av.reducao?.offsetGlobalMm) ? [comReferencia(`Offset global ${fmt(av.reducao?.offsetGlobalMm)} ${av.unidade}`, 'quadril')] : []),
      comReferencia(!medidaReal && calibrado ? `Escala estimada, medidas ilustrativas · ${plano.calibracao.descricao.replace(/^escala hipotética \(exemplo\):\s*/i, '')}` : `Calibração: ${plano.calibracao.descricao}`, 'quadril'),
      ...(passo === 3 ? exportarComparacao(linhasPxR) : []),
      ...fora.map((x) => `${x.peca === 'haste' ? 'A haste' : 'A cúpula'} passa cerca de ${x.mm.toFixed(0)} mm da borda da radiografia (trecho fora da imagem). · ${SEM_REFERENCIA}`),
      ...linhasDoLaudo(`quadril:${casoId}`, cartoesLaudo, !medidaReal, false),
      ]),
    ]
    exportarAtq({
      imagem, plano, av, camada, estilo, vista, chave: `quadril:${casoId}`, linhas,
      medidas: lerCartoes(cartoesLaudo), exemploEscala, textoFora,
      credito: CREDITO_CASO[casoId] ?? (casoId.startsWith('arquivo:') ? 'Imagem: sua radiografia' : undefined),
    }, formato)
  }
  const salvarJSON = () => {
    const b = new Blob([serializar({ formato: 'ortoquestoes.planejamento', versaoEsquema: 1, criadoEm: new Date().toISOString(), imagem: { nome: imagem?.nome ?? '', larguraPx: dims.w, alturaPx: dims.h }, planos: [hist.A.presente, hist.B.presente, hist.C.presente] })], { type: 'application/json' })
    const a = document.createElement('a'); a.download = 'planejamento-atq.json'; a.href = URL.createObjectURL(b); a.click()
  }

  // ---------------------------------------------------------------- passos e painel
  const m = plano.marcos, lo = plano.lado, lc: Lado = lo === 'D' ? 'E' : 'D'
  const calibrado = plano.calibracao.metodo !== 'nenhuma'
  // escala de exemplo do caso pronto (sem esfera nem régua): nunca com cara de medida
  const exemploEscala = escalaDeExemplo(plano.calibracao)
  // Sem marcador é uma opção válida de planejamento. A ampliação presumida
  // permite visualizar o molde, mas não dá uma escala medida para classificar mm.
  const medidaReal = escalaMedida(plano.calibracao)
  const notaCaso = CASOS.find((c) => c.id === casoId)?.nota
  const usadoReal = CASOS.find((c) => c.id === casoId)?.usado
  const posNotas = CASOS.find((c) => c.id === casoId)?.posNotas
  const avPos = planoPos ? avaliar(planoPos) : null
  const bloqueioPos = planoPos && bloqueioComparacao(plano, planoPos)
  // Variação observada no lado de referência. Não é uma tolerância clínica.
  const errEsq = avPos ? Math.max(...(['offsetGlobalMm', 'alturaCentroMm', 'offsetAcetabularMm', 'alturaTrocanterMm'] as const).map((k) => Math.abs((av.pre[lc][k] ?? NaN) - (avPos.pre[lc][k] ?? NaN))).filter(Number.isFinite)) : NaN
  const q = (l: Lado) => m[l]
  const feitoMarco = {
    lagrima: !!(m.lagrimaD && m.lagrimaE), cabeca: q(ladoMarca).bordaCabeca.length >= 3, trocanter: !!q(ladoMarca).trocanterMenor,
    eixo: !!(q(ladoMarca).eixoProximal && q(ladoMarca).eixoDistal), colo: !!q(ladoMarca).meioColo, borda: !!q(ladoMarca).bordaLateralAcetabulo,
  }
  const faltam = [!(m.lagrimaD && m.lagrimaE) && 'lágrimas', q(lo).bordaCabeca.length < 3 && 'cabeça', !q(lo).trocanterMenor && 'trocânter', !(q(lo).eixoProximal && q(lo).eixoDistal) && 'eixo'].filter(Boolean) as string[]
  const nPts = { lagrima: [(m.lagrimaD ? 1 : 0) + (m.lagrimaE ? 1 : 0), 2] as [number, number], cabeca: [Math.min(q(ladoMarca).bordaCabeca.length, 3), 3] as [number, number], trocanter: [q(ladoMarca).trocanterMenor ? 1 : 0, 1] as [number, number],
    eixo: [(q(ladoMarca).eixoProximal ? 1 : 0) + (q(ladoMarca).eixoDistal ? 1 : 0), 2] as [number, number], colo: [q(ladoMarca).meioColo ? 1 : 0, 1] as [number, number], borda: [q(ladoMarca).bordaLateralAcetabulo ? 1 : 0, 1] as [number, number] }
  const referencias = !!(m.lagrimaD && m.lagrimaE && q(lo).bordaCabeca.length >= 3 && q(lo).trocanterMenor && q(lo).eixoProximal && q(lo).eixoDistal)
  const feitos = [calibrado && !exemploEscala, referencias && !pendente.includes(1), pronto(plano) && !pendente.includes(2), false]
  // tutorial "Como marcar" (P3): o plano A do caso de exemplo; na radiografia própria, o guia ao lado segue o marco escolhido
  const [fonteTut, setFonteTut] = useState<FonteTutorial | null>(null)
  const temImagem = !!imagem
  useEffect(() => {
    if (!temImagem) return
    const c = CASOS.find((x) => x.id === 'pelve-1')
    if (c?.plano) fonteAtq(import.meta.env.BASE_URL, c.arquivo, c.plano).then(setFonteTut).catch(() => undefined)
  }, [temImagem])
  const IDS_TUT: Partial<Record<Ferr, string[]>> = { lagrima: ['lagrimaD', 'lagrimaE'], cabeca: ['cabeca1', 'cabeca2', 'cabeca3'], trocanter: ['trocanterMenor'], eixo: ['eixoProximal', 'eixoDistal'], colo: ['meioColo'], borda: ['bordaLateralAcetabulo'] }
  const propriaTut = casoId.startsWith('arquivo:')
  const tut = useTutorial(imagem ? fonteTut : null, { passo, propria: propriaTut, ids: IDS_TUT[ferr], rotMedir: propriaTut ? 'Marcar a minha' : 'Ir ao Marcar', aoMedir: () => irPasso(1) })
  const irPasso = (i: number) => {
    if (prova && i !== passo) { confirmar(prova.antes); setProva(null) }
    if (i !== passo) setPendente((x) => x.filter((n) => n !== passo))
    if (auto && !auto.lendo && !auto.aplicado) setAuto(null) // prévia não aplicada some ao sair do passo
    setUmAUm(null)
    if (i === 1) setMedida('lagrima')
    setPasso(i); setTemp([]); setSelecionado(undefined)
    setFerr(i === 0 ? (calibrado && !exemploEscala ? metodoDoBotao(plano.calibracao) : null) ?? FERR_CAL_DO_CASO[casoId] ?? 'esfera' : i === 1 && !referencias ? 'lagrima' : 'mover')
    if (i === 3) setCamada(catalogo ? 'plano' : 'reconstrucao'); else if (camada === 'reconstrucao') setCamada('plano')
    if (i === 2 && !pronto(plano) && referencias && (!propriaTut || calibrado)) posicionar()
  }
  const u = av.unidade
  const resumoAtq = (final: boolean) => [
    comReferencia(`Discrepância${final ? ' final' : ''} ${fmtS(final ? av.reducao?.discrepanciaResidualMm : av.discrepanciaPreMm)} ${u}`, 'quadril', { id: 'atq-discrepancia', un: u }, !medidaReal),
    comReferencia(`Offset ${fmt(final ? av.reducao?.offsetGlobalMm : av.pre[lo].offsetGlobalMm)} ${u}`, 'quadril'),
  ].join('\n')
  const metodoBotao = metodoDoBotao(plano.calibracao)
  const ferramentas: (Ferramenta | '|')[] = passo === 0
    ? [{ id: 'mover', rot: 'Mover', icone: 'mao' }, '|', { id: 'esfera', rot: 'Esfera', icone: 'esfera', feito: metodoBotao === 'esfera' }, { id: 'distancia', rot: 'Régua', icone: 'regua', feito: metodoBotao === 'distancia' && !exemploEscala },
      { id: 'cabecaCal', rot: 'Cabeça', icone: 'circulo', feito: metodoBotao === 'cabecaCal', dica: 'Cabeça protética de diâmetro conhecido (outro quadril ou pós)' }, { id: 'semMarcador', rot: 'Sem marcador', icone: 'imagem', feito: metodoBotao === 'semMarcador', dica: 'Estimativa pela largura do filme e ampliação de 120%' }]
    : passo === 1
      ? [{ id: 'mover', rot: 'Mover', icone: 'mao' }, '|', ...MEDIDAS_ATQ.map((e, i) => ({ id: e.id, rot: `${i + 1}. ${e.titulo}`, icone: e.icone, cor: corEtapa(i), feito: feitoMarco[e.id], pontos: nPts[e.id] })), ...(prova ? [] : ['|' as const, { id: 'auto', rot: 'Medir sozinho', icone: 'varinha', destaque: true, desligada: !imagem || (!!auto && auto.lendo), dica: 'O programa lê a radiografia e propõe os pontos (experimental). Você confere cada um.' }])]
      : catalogo ? passo === 2 ? [{ id: 'mover', rot: 'Mover', icone: 'mao' }]
        : [{ id: 'original', rot: 'Antes', icone: 'imagem' }, { id: 'plano', rot: 'Plano', icone: 'camadas' }]
      : passo === 2
        ? [{ id: 'mover', rot: 'Mover', icone: 'mao' }, '|', { id: 'rotulos', rot: 'Medidas', icone: 'olho', feito: rotulos }, { id: 'vizinhos', rot: 'Vizinhos', icone: 'vizinhos', feito: fantasma, dica: 'Tamanho anterior e próximo, tracejados (V)' }]
        : [{ id: 'original', rot: 'Antes', icone: 'imagem' }, { id: 'plano', rot: 'Plano', icone: 'camadas' }, { id: 'reconstrucao', rot: 'Reduzido', icone: 'quadril' }, '|', { id: 'rotulos', rot: 'Medidas', icone: 'olho', feito: rotulos }]
  const ferrAtiva = passo === 3 ? camada : ferr
  const escolherFerr = (id: string) => {
    if (id === 'rotulos') { setRotulos((r) => !r); return }
    if (id === 'vizinhos') { setFantasma(!fantasma); return }
    if (passo === 3) { setCamada(id as Camada); return }
    if (id === 'auto') { void reconhecer(); return }
    const escolha = MEDIDAS_ATQ.find(e => e.id === id)
    if (escolha) { setMedida(escolha.id); setOcultarMarcos(false) }
    setFerr(id as Ferr); setTemp([])
  }

  const textoFora = fora.map((x) => textoForaDaImagem(x, av.unidade))
  // no pós real e no lado a lado, o selo e o aviso do pré não valem para a imagem mostrada
  const vendoPos = passo === 3 && !!planoPos && !!imagemPos && (posModo === 'pos' || posModo === 'lado')
  // O molde de vitrine já abre recortado. Os avisos completos continuam no laudo e na exportação.
  const exemploIntacto = vitrine && ativo === 'A' && passo === 3 && !rascunho && !previaAuto && !hist.A.passado.length
  const avisoFora = !exemploIntacto && fora.length > 0 && passo >= 2 && !vendoPos ? <span className="v-borda-aviso" title={textoFora.join(' ')}><i />{fora.map((x) => `${x.peca === 'haste' ? 'Haste' : 'Cúpula'} sai ${x.mm.toFixed(0)} mm da imagem`).join(' · ')}</span> : null
  const selo = !imagem ? null : vendoPos
    ? (posModo === 'pos' ? <span className="v-selo v-selo-escala"><i />Pós real · {planoPos!.calibracao.mmPorPx.toFixed(3).replace('.', ',')} mm/px · {NOME_METODO[planoPos!.calibracao.metodo].toLowerCase()} · {SEM_REFERENCIA}</span> : null)
    : exemploEscala
    ? <button type="button" className="v-selo alerta" onClick={() => irPasso(0)} title="Escala de exemplo: calibre com esfera, régua ou DICOM"><i />Escala de exemplo, não medida</button>
    : calibrado
    ? <span className={`v-selo v-selo-escala${plano.calibracao.confianca === 'baixa' ? ' alerta' : ''}`}><i />{medidaReal ? 'Escala medida' : 'Escala estimada'} · {plano.calibracao.mmPorPx.toFixed(3).replace('.', ',')} mm/px · {NOME_METODO[plano.calibracao.metodo].toLowerCase()} · {SEM_REFERENCIA}</span>
    : <span className="v-selo erro"><i />Sem calibração</span>

  // O teclado usa as mesmas ações e o mesmo histórico do toque. Nada é gravado ao abrir a mira.
  const [alvoTeclado, setAlvoTeclado] = useState('')
  const pts = passo === 1 && ferr === 'mover' ? pontos(plano) : []
  const alvo = pts.find(p => p.id === alvoTeclado)
  const podeMarcar = imagem && !previaAuto && passo < 2 && ferr !== 'mover' && ferr !== 'semMarcador'
  const mira = useMiraManual(podeMarcar ? ferr + ladoMarca : alvo?.id, dims.w, dims.h,
    v => { if (alvo) confirmar(moverPonto(plano, alvo.id, v)); else if (podeMarcar) marcar(v) }, alvo?.v)
  const miraPx = mira.ponto && {
    left: M.a * mira.ponto.x + M.c * mira.ponto.y + M.e,
    top: M.b * mira.ponto.x + M.d * mira.ponto.y + M.f,
  }
  const teclado = imagem && !previaAuto && passo <= 2 && <details className="v-mais v-teclado-atq">
    <summary>Usar o teclado</summary>
    <div>
      {passo === 2 ? <>
        <p className="v-nota">Escolha o componente. Mova com as setas ou gire com Q e E.</p>
        <button type="button" className="v-btn borda" aria-pressed={selecionado === 'cupula'} disabled={!plano.cupula || plano.bloqueios.cupula} onClick={() => setSelecionado('cupula')}>Cúpula</button>
        <button type="button" className="v-btn borda" aria-pressed={selecionado === 'haste'} disabled={!plano.haste || plano.bloqueios.haste} onClick={() => setSelecionado('haste')}>Haste</button>
      </> : ferr === 'mover' ? pts.length > 0
        ? <label>Ponto para ajustar<select value={alvo?.id ?? ''} onChange={e => setAlvoTeclado(e.target.value)}>
          <option value="">Escolha o ponto</option>
          {pts.map((pt, i) => <option key={pt.id} value={pt.id}>{nomePonto(nomeMarcoAtq(pt.id), i + 1, pts.length)}</option>)}
        </select></label>
        : <p className="v-nota">Escolha na imagem a ferramenta para marcar.</p>
        : <p className="v-nota">{ferramentas.map(f => f !== '|' && f.id === ferr ? f.rot : null)}{passo === 1 && (ladoMarca === 'D' ? ' · lado direito' : ' · lado esquerdo')}</p>}
      {mira.botao}
    </div>
  </details>
  // um a um no computador: popup junto do marco, sobre a imagem (como nos outros módulos); no celular, o rodapé
  const popupUmAUm = passo === 1 && umAUm && caixaRef.current ? (() => {
    const mk = umAUm.marcas[umAUm.i], ultimo = umAUm.i === umAUm.marcas.length - 1
    const tela = mk.pontos.map((p) => ({ x: M.a * p.x + M.c * p.y + M.e, y: M.b * p.x + M.d * p.y + M.f }))
    const cw = caixaRef.current!.clientWidth, ch = caixaRef.current!.clientHeight, LARG = 270
    const xMax = Math.max(...tela.map((p) => p.x)), xMin = Math.min(...tela.map((p) => p.x)), yMin = Math.min(...tela.map((p) => p.y))
    // ao lado do marco, sem cobri-lo; troca de lado perto da borda
    const esquerda = xMax + 28 + LARG > cw - 60
    const left = Math.max(8, esquerda ? xMin - 28 - LARG : xMax + 28), top = Math.max(56, Math.min(ch - 260, yMin - 20))
    const fim = () => { setMsg(''); setUmAUm(null); requestAnimationFrame(() => ajustar(false)) }
    const seguir = () => { setMsg(''); if (ultimo) fim(); else setUmAUm({ ...umAUm, i: umAUm.i + 1 }) }
    return <div className="v-pop so-pc" role="dialog" aria-label="Conferir o marco sugerido" style={{ position: 'absolute', left, top, width: LARG, zIndex: 9 }} onPointerDown={(e) => e.stopPropagation()}>
      <div className="v-pop-topo"><b className="v-pop-n">{umAUm.i + 1}</b><span className="v-pop-nome">{mk.nome}</span><i className={`c-${mk.nivel}`}>{mk.nivel}</i></div>
      <div className="v-pop-cont">Marco {umAUm.i + 1} de {umAUm.marcas.length} · {Math.round(mk.confianca * 100)}% de confiança</div>
      <p className="v-pop-frase">{msg || 'Confira um por um: arraste se não estiver no lugar.'}</p>
      <div className="v-pop-bt">
        <button type="button" className="v-btn verde" onClick={seguir} autoFocus><Icone nome="check" tam={18} />{ultimo ? 'Certo, fim' : 'Aceitar'} <kbd>Enter</kbd></button>
        <button type="button" className="v-btn borda" onClick={() => { setFerr('mover'); setMsg('Arraste o ponto até o lugar certo e toque em Aceitar.') }}><Icone nome="mao" tam={18} />Ajustar</button>
      </div>
      <div className="v-pop-links">
        {umAUm.i > 0 && <button type="button" onClick={() => setUmAUm({ ...umAUm, i: umAUm.i - 1 })}>Voltar ao marco anterior</button>}
        <button type="button" onClick={fim}>Parar de conferir (os marcos ficam aplicados)</button>
      </div>
      <div className="v-pop-tec">Enter aceita · Esc para de conferir</div>
    </div>
  })() : null
  const visor = (
    <div ref={caixaRef} style={{ position: 'absolute', inset: 0 }}>
      <canvas ref={cvRef} role="img" aria-label="Radiografia com o plano" onPointerDown={aoPressionar} onPointerMove={aoMover} onPointerUp={aoSoltar} onPointerCancel={aoSoltar}
        onDoubleClick={() => ajustar()} onContextMenu={(e) => e.preventDefault()} style={{ cursor: ferr === 'mover' ? 'grab' : 'crosshair', touchAction: 'none' }} />
      {miraPx && <i aria-hidden="true" className="v-alvo-atq" style={miraPx} />}
      {imagem && !prova && !ab && !espelho && <ContornoMedSam caixa={caixaRef} tela={{ imagem, matriz: M }} />}
      {!imagem && <div className="v-carregando">Abrindo a radiografia…</div>}
      {selo}
      {passo === 2 && !semImplante && !ab && camada === 'plano' && <LegendaAtq
        cupula={plano.cupula?.tamanho} haste={plano.haste?.tamanho} vizinhos={fantasma}
        mmPx={calibrado ? plano.calibracao.mmPorPx : NaN} zoom={vista.zoom} escala={exemploEscala ? 'exemplo' : medidaReal ? 'medida' : 'estimada'} />}
      {avisoFora}
      {avisoCatalogo && passo >= 2 && !semImplante && camada !== 'original' && <span className="v-borda-aviso"><i />{avisoCatalogo}</span>}
      {popupUmAUm}
      {prova?.fase === 'gabarito' && passo === 1 && <LegendaGabarito />}
      {qualCortina === 'pos' && <Cortina pos={posAB} aoMudar={setPosAB} rotA="Plano" rotB="Pós real" fechar={() => setPosModo('nao')} />}
      {ab && <Cortina pos={posAB} aoMudar={setPosAB} rotA={`Plano ${ab[0]}`} rotB={`Plano ${ab[1]}`} fechar={() => setCortinaAB(false)} />}
      <Dock itens={ferramentas.map(f => f === '|' ? f : { ...textoDoMarco(f.rot.replace(/^\d+\. /, '')), ...f })} ativa={ferrAtiva} aoEscolher={escolherFerr} />
      {CREDITO_CASO[casoId] && <span className="v-credito" style={{ color: "#c9d1d1", background: "#191e20" }}>{CREDITO_CASO[casoId]}</span>}
      {painelJan && <PainelJanela j={jan} aoMudar={setJan} fechar={() => setPainelJan(false)} />}
      {painelCam && <PainelCamadas fechar={() => setPainelCam(false)} itens={[
        { id: 'marcos', rot: 'Marcos', on: !ocultarMarcos, mudar: () => setOcultarMarcos(!ocultarMarcos) },
        { id: 'medidas', rot: 'Medidas', on: rotulos, mudar: () => setRotulos(!rotulos) },
        ...(passo >= 2 ? [{ id: 'implante', rot: 'Implante', on: !semImplante, mudar: () => setSemImplante(!semImplante) }] : []),
        ...(passo === 2 ? [{ id: 'vizinhos', rot: 'Tamanhos vizinhos', on: fantasma, mudar: () => setFantasma(!fantasma) }] : []),
      ]} />}
      <BotoesZoom ajustar={() => { setTudo(true); ajustar(true) }} mais={() => zoomEm(1.25)} menos={() => zoomEm(0.8)} temRegiao={passo > 0} tudo={tudo || passo === 0} alternar={() => { const t = passo === 0 ? true : !tudo; setTudo(t); ajustar(t) }}
        camadas={{ ativa: ocultarMarcos || semImplante || painelCam, abrir: () => setPainelCam((v) => !v) }}
        janela={{ ativa: janelaAtiva(jan) || painelJan, abrir: () => setPainelJan((v) => !v) }} />
    </div>
  )

  const ladoSeg = (v: Lado, f: (l: Lado) => void, rot: string) => <Seg rotulo={rot} cheio opcoes={[{ v: 'D' as Lado, r: 'Direito' }, { v: 'E' as Lado, r: 'Esquerdo' }]} valor={v} aoMudar={f} />
  const discPre: { rot: React.ReactNode; val: string; un: string; destaque: boolean; nota: string } = { rot: <Termo t="Discrepância" dica={DICA.disc} />, val: fmtS(av.discrepanciaPreMm), un: u, destaque: true, nota: 'antes da cirurgia' }

  // outro lado espelhado (sobreposição translúcida, só a tela): liga, desliga e a opacidade
  const podeEspelho = !!eixoEspelho(plano)
  const controleEspelho = podeEspelho && <div className="v-espelho">
    <label className="v-linha" style={{ cursor: 'pointer' }}><span><Termo t="Outro lado espelhado" dica="O quadril sadio refletido na linha média (mediatriz das lágrimas), translúcido em ciano sobre o operado: ajuda a ver o centro e o offset que se quer reconstruir. Só a imagem; nenhuma medida usa." /></span>
      <input type="checkbox" checked={espelho > 0} onChange={(ev) => setEspelho(ev.target.checked ? 0.45 : 0)} /></label>
    {espelho > 0 && <label className="v-linha"><span>Opacidade</span><input type="range" min={0.15} max={0.85} step={0.05} value={espelho} onChange={(ev) => setEspelho(Number(ev.target.value))} aria-label="Opacidade do outro lado espelhado" /></label>}
  </div>
  // molde em escala (PDF com régua de 100 mm): cúpula e haste no tamanho real × a ampliação; só o papel muda
  const [amp, setAmp] = useAmpliacao()
  const imprimirEscala = () => {
    if (!imagem || !calibrado || catalogo) return
    const cv = document.createElement('canvas'); cv.width = imagem.w; cv.height = imagem.h
    const ctx = cv.getContext('2d')!
    desenhar(ctx, imagem.fonte, dims, { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, 1, plano, av, { camada: 'plano', opacidadeImplantes: 0.95, ladoOperado: plano.lado, mostrarMedidas: false, estiloImplante: 'molde', recortarTudo: true, ocultarMarcos: true }, vista)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    // região: a cúpula e a haste (com folga); sem implante, a imagem inteira
    const k = plano.calibracao.mmPorPx, pts = [...contornoHasteImg(plano)]
    if (plano.cupula) { const r = 40 / k; pts.push({ x: plano.cupula.centro.x - r, y: plano.cupula.centro.y - r }, { x: plano.cupula.centro.x + r, y: plano.cupula.centro.y + r }) }
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), f = 15 / k
    const regiao = pts.length ? { x: Math.min(...xs) - f, y: Math.min(...ys) - f, w: Math.max(...xs) - Math.min(...xs) + 2 * f, h: Math.max(...ys) - Math.min(...ys) + 2 * f } : { x: 0, y: 0, w: imagem.w, h: imagem.h }
    baixarPdfEmEscala({ fonte: cv, w: imagem.w, h: imagem.h, mmPx: k, regiao, amp, escalaMedida: medidaReal, titulo: `ATQ · ${plano.nome} · lado ${plano.lado === 'D' ? 'direito' : 'esquerdo'}`, nome: `planejamento-atq-${plano.id}` })
  }
  // laudo (avaliação com faixas dos livros): no pós-operatório lê a radiografia como está; no plano, o resultado planejado
  const posOp = ehPosOp(`quadril:${casoId}`)
  const cartoesLaudo = catalogo ? [] : u !== 'mm' ? (plano.cupula ? [{ rot: 'Inclinação da cúpula', val: fmt(plano.cupula.inclinacao), un: '°', ajuda: { id: 'inclinacao-cupula' } }] : []) : [
    { rot: 'Discrepância', val: fmtS(posOp ? av.discrepanciaPreMm : av.reducao?.discrepanciaResidualMm), un: u, ajuda: { id: 'discrepancia' } },
    ...(plano.cupula ? [{ rot: 'Inclinação da cúpula', val: fmt(plano.cupula.inclinacao), un: '°', ajuda: { id: 'inclinacao-cupula' } }] : []),
    { rot: 'Diferença de offset', val: fmtS(posOp ? (av.pre[lo].offsetGlobalMm ?? NaN) - (av.pre[lc].offsetGlobalMm ?? NaN) : av.reducao?.deltaOffsetGlobalVsContralateralMm), un: u, ajuda: { id: 'offset' } },
  ]
  // prontuário: o laudo da ATQ com a cúpula e a haste planejadas e, havendo o pós real medido, o planejado × realizado
  const implantesPront = catalogo ? linhasCatalogo(catalogo) : [...(plano.cupula ? [`cúpula tamanho ${plano.cupula.tamanho} · ${SEM_REFERENCIA}`] : []), ...(plano.haste ? [`haste tamanho ${plano.haste.tamanho} · ${SEM_REFERENCIA}`] : [])]
  const quadroPos = !catalogo && planoPos && avPos && !bloqueioPos
    ? compararPlanoPos(plano, av, planoPos, avPos, usadoReal, posNotas).map(l => comReferenciaATQ(l,
      av.discrepanciaReferencia === 'trocanter-menor' && avPos.discrepanciaReferencia === 'trocanter-menor'))
    : []
  const linhasPxR = quadroPos.filter(l => l.plano !== '—' && l.pos !== '—' && !l.incomparavel)
  const extrasPront = linhasPxR.length ? [`Planejado × realizado (conferir as escalas e os marcos): ${linhasPxR.map((l) => `${l.rot.toLowerCase()} ${l.plano} → ${l.pos} · ${l.referencia}`).join('; ')}`] : undefined
  // Calibrar: o valor (diâmetro, distância ou largura do filme) e o Aplicar ficam no rodapé, à vista com a folha
  // recolhida no celular; o motivo de o Aplicar estar desligado aparece no painel (e no título do botão)
  const valorCal = ehMetodoAtq(ferr) ? lerMm(valorCalTxt[ferr]) : NaN
  const motivoCal = ehMetodoAtq(ferr) ? porqueNaoAplica(ferr, temp.length, valorCal, { detectorMmPx }) : null
  const mostraLinhaCal = passo === 0 && ehMetodoAtq(ferr) && (temp.length > 0 || (ferr === 'semMarcador' && metodoBotao !== 'semMarcador') || !calibrado || exemploEscala)
  const aplicarCal = () => {
    if (!ehMetodoAtq(ferr) || motivoCal || !imagem) return
    try {
      const cal = calibrarAtq(ferr, temp, valorCal, { larguraPx: imagem.w, detectorMmPx })
      editar((p) => ({ ...p, calibracao: cal }))
      setTemp([]); setMsg('')
    } catch (err) { setMsg(`Não deu para calibrar: ${(err as Error).message}.`) }
  }
  // resumo da leitura, como nos outros módulos: quantos marcos saíram, em que nível, e o que fica para a pessoa
  const resumoAuto = (a: Exclude<EstadoAuto, null | { lendo: true }>) => {
    const ITENS = 7 // cabeça, eixo e trocânter menor dos dois lados, e as lágrimas
    const ok = a.itens.filter((it) => it.aplicado && !/^(Cúpula|Haste)/.test(it.marco))
    const altas = ok.filter((it) => nivelAtq(it.confianca, a.lim) === 'alta').length, mods = ok.length - altas
    const tempo = a.ms ? ` · ${(a.ms / 1000).toFixed(1).replace('.', ',')} s${a.rede ? ', com a rede de pelve' : ''}` : ''
    if (!a.leitura) return <div className="v-res verm" role="status"><b>Não consegui medir esta radiografia</b><p>Nenhum marco com confiança suficiente. Marque você{tempo}.</p></div>
    if (ok.length < ITENS) return <div className="v-res ambar" role="status"><b>Medi {ok.length} de {ITENS} marcos: o resto, marque você</b><p>{altas} alta, {mods} moderada{tempo}.</p></div>
    return <div className="v-res verde" role="status"><b>Medi {ok.length} de {ITENS} marcos</b><p>{altas} alta, {mods} moderada{tempo}.</p></div>
  }
  const medidasImplante = rotulos && !vendoPos && plano.cupula && plano.haste && <MedidasImplante
    nome={previaAuto ? 'Prévia' : `Plano ${ativo}`} cupula={plano.cupula.tamanho}
    inclinacao={plano.cupula.inclinacao} haste={plano.haste.tamanho} />
  let painel: React.ReactNode
  if (passo === 0) painel = <>
    <Instrucao n={1} titulo="Calibrar" frase={propriaTut && ferr === 'esfera' ? 'Toque em 3 a 8 pontos na borda da esfera e informe o diâmetro real.' : ehMetodoAtq(ferr) ? METODOS[ferr].frase : casoId === 'pos-atq-e' ? 'Sem esfera: escolha Cabeça e toque na borda da cabeça da prótese em 3 a 8 pontos.' : FRASES[0]} />
    {propriaTut && !calibrado && <>
      <EscolhaReferencia modo={ferr === 'esfera' || ferr === 'distancia' ? ferr : undefined}
        escolher={m => { if (m !== ferr) escolherFerr(m) }}
        diametro={lerMm(valorCalTxt.esfera)} preencher={d => setValorCalTxt(v => ({ ...v, esfera: String(d) }))} semMm={() => irPasso(1)} />
      {temp.length > 0 && <button type="button" className="v-btn borda" onClick={() => setTemp(p => p.slice(0, -1))}>Desfazer ponto</button>}
    </>}
    {notaCaso && casoId === 'real-necrose-pre' && ferr === 'esfera' && <p className="v-nota">A fonte não informa o diâmetro da esfera: o campo vem com 25 mm, o tamanho mais usado. Confira.</p>}
    {exemploEscala && <p className="v-nota">Escala de exemplo, não medida: este caso não tem esfera nem régua. Calibre numa medida real para usar os milímetros.</p>}
    {calibrado && !exemploEscala && <Cartoes chave="atq" itens={[{ rot: 'Escala', val: plano.calibracao.mmPorPx.toFixed(3).replace('.', ','), un: 'mm/px', nota: NOME_METODO[plano.calibracao.metodo] }, { rot: 'Confiança', val: plano.calibracao.confianca },
      (() => { const a = ampliacaoDa(plano.calibracao, detectorMmPx); return Number.isFinite(a)
        ? { rot: 'Ampliação', val: String(Math.round(a * 100)), un: '%', nota: plano.calibracao.metodo === 'magnificacao-presumida' ? 'presumida, sem marcador' : 'pixel do detector ÷ escala medida' }
        : { rot: 'Ampliação', val: '—', nota: 'já corrigida pela escala medida (sem o pixel do detector)' } })(),
      plano.calibracao.metodo === 'magnificacao-presumida' ? { rot: 'Erro provável', val: '±10', un: '%', nota: 'ampliação real de ~110 a ~130%' }
        : cartaoErro(plano.calibracao.origem.incertezaRelativa as number, plano.calibracao.metodo === 'esfera' || plano.calibracao.metodo === 'cabeca-protese' ? 'ajuste da borda + meio pixel' : 'meio pixel em cada ponta')]} />}
    {calibrado && plano.calibracao.avisos.length > 0 && <details className="v-mais"><summary>Avisos da calibração ({plano.calibracao.avisos.length})</summary><div><ul className="v-nota" style={{ paddingLeft: 18, margin: 0 }}>{plano.calibracao.avisos.map((a) => <li key={a}>{a}</li>)}</ul></div></details>}
    {ehMetodoAtq(ferr) && motivoCal && mostraLinhaCal && <p className="v-nota" role="status">{motivoCal}</p>}
    {msg && passo === 0 && <p className="v-aviso">{msg}</p>}
    {calibrado && !exemploEscala && avisoErro(plano.calibracao.origem.incertezaRelativa as number) && <p className="v-aviso">{avisoErro(plano.calibracao.origem.incertezaRelativa as number)}</p>}
    {imagem?.fotografada && <p className="v-aviso">Foto de radiografia: precisão limitada.</p>}
  </>
  else if (passo === 1 && prova) {
    const mmProva = calibrado ? plano.calibracao.mmPorPx : prova.gab.calibracao.mmPorPx
    const gabAqui: Plano = { ...plano, marcos: prova.gab.marcos, cupula: undefined, haste: undefined }
    const medProva = (x: Avaliacao): Medida[] => [{ rot: 'Discrepância', faixa: 'atq-discrepancia', val: fmtS(x.discrepanciaPreMm), un: u }, { rot: 'Offset operado', val: fmt(x.pre[lo].offsetGlobalMm), un: u },
      { rot: 'Offset outro lado', val: fmt(x.pre[lc].offsetGlobalMm), un: u }, { rot: 'Colo-diáfise', faixa: 'atq-colo', val: fmt(x.pre[lo].ccdGraus), un: '°' }]
    const eixos = (['D', 'E'] as Lado[]).filter((l) => prova.gab.marcos[l].eixoProximal && prova.gab.marcos[l].eixoDistal && (l === lo || m[l].eixoProximal)).map((l) => {
      const g = prova.gab.marcos[l], s = m[l]
      return <li key={`eixo${l}`}><b>Eixo {l === 'D' ? 'direito' : 'esquerdo'}</b>: {s.eixoProximal && s.eixoDistal ? `${fmt(difEixo(s.eixoProximal, s.eixoDistal, g.eixoProximal!, g.eixoDistal!))}° de diferença · ${SEM_REFERENCIA}` : 'não marcado'}</li>
    })
    painel = <>
      <Instrucao n={2} titulo="Modo prova" frase={prova.fase === 'gabarito' ? 'Lilás é o gabarito do exemplo. Compare.' : faltam.length ? `Marque sozinho as duas lágrimas e o lado ${lo === 'D' ? 'direito' : 'esquerdo'}.` : 'Lado operado marcado. Veja o gabarito.'} />
      {prova.fase === 'gabarito' && <ResultadoProva chave="quadril" distancias={distanciasAoGabarito(pontosProva(plano), gabaritoProva(prova.gab, plano), mmProva)} nomeDe={(k) => NOME_PROVA[k] ?? k}
        escalaExemplo={!medidaReal} extras={eixos} difs={diferencasMedidas(medProva(av), medProva(avaliar(gabAqui)))} />}
      {prova.fase === 'marcando' && <div className="v-bloco"><h3>Marcar no lado</h3>{ladoSeg(ladoMarca, (l) => setMarcarSadio(l !== lo), 'Lado em que os marcos são postos')}</div>}
      <button type="button" className="v-btn borda largo" onClick={sairProva}>Sair da prova</button>
    </>
  }
  else if (passo === 1) painel = <>
    {individual ? <Instrucao n={etapa.i + 1} titulo={etapa.titulo} cor={etapa.cor} frase={<>
      {ferr === 'mover' ? 'Arraste para corrigir ou escolha uma medida na barra.' : 'Toque para marcar. Arraste para corrigir.'}
      {dicaEtapa?.figura && <FiguraMarco tipo={dicaEtapa.figura} />}
      {dicaEtapa && <span>{dicaEtapa.frase}</span>}
      <OrdemPontos cor={etapa.cor} itens={etapa.pts.map((pt, i) => ({ n: i + 1, nome: pt.nome, feito: !!pt.p }))} />
    </>} /> : <Instrucao n={2} titulo="Marcar" frase={FRASES[1]} />}
    {!auto && <div className="v-auto v-medir" role="group" aria-label="Medir sozinho">
      <button type="button" className="v-btn primario largo" disabled={!imagem} onClick={() => void reconhecer()}><Icone nome="varinha" tam={18} />Medir sozinho</button>
      <p className="v-nota">Lê a radiografia e propõe os pontos. Pode errar: você confere cada um.</p>
    </div>}
    {auto && <div className="v-auto" role="status">
      {auto.lendo ? <p className="v-nota">Lendo a imagem… Na primeira vez o modelo da pelve (25 MB) é baixado para o seu aparelho.</p> : <>
        {resumoAuto(auto)}
        <p className="v-aviso">{AVISO_AUTOMATICO}</p>
        {auto.leitura && !auto.aplicado && <p className="v-nota"><b>Prévia:</b> os pontos tracejados ainda não estão no plano. Verde = confiança alta, âmbar = moderada, vermelho = baixa. Confira e toque em Aplicar.</p>}
        {auto.aplicado && !umAUm && <p className="v-nota"><b>Aplicado.</b> Desfazer volta o plano ao que era antes da leitura.</p>}
        {auto.aplicado && auto.leitura && !umAUm && marcasDaPrevia(auto.aplicado.antes, auto.aplicado.depois, auto.leitura, auto.lim).length > 0 &&
          <button type="button" className="v-btn primario largo" onClick={() => { setUmAUm({ i: 0, marcas: marcasDaPrevia(auto.aplicado!.antes, auto.aplicado!.depois, auto.leitura!, auto.lim).sort((a, b) => a.confianca - b.confianca) }); setFerr('mover') }}><Icone nome="olho" tam={18} />Conferir um a um</button>}
        {(auto.aplicado ? faltam : auto.restam).length > 0 && <p className="v-auto-resta"><b>Fica para você marcar:</b> {listaPt(auto.aplicado ? faltam : auto.restam)}.</p>}
        <ul className="v-auto-lista">{auto.itens.map((it) => { const n = it.aplicado ? nivelAtq(it.confianca, auto.lim) : 'baixa'; return (
          <li key={it.marco + it.detalhe} className={`c-${n}`} title={it.detalhe}><i />{it.marco}<b>{it.aplicado ? `${Math.round(it.confianca * 100)}%` : 'marque à mão'}</b></li>) })}</ul>
        {auto.avisos.map((x) => <p key={x} className="v-nota">{x.replace(/^(.+?) n[ãa]o reconhecid[oa]s?(\s*\(.*\))?\.?$/, 'Marque você: $1$2.')}</p>)}
        <div style={{ display: 'flex', gap: 8 }}>
          {auto.leitura && !auto.aplicado && <button type="button" className="v-btn primario" style={{ flex: 1 }} onClick={aplicarAuto}>Aplicar</button>}
          {auto.aplicado && <button type="button" className="v-btn borda" style={{ flex: 1 }} onClick={desfazerAuto}><Icone nome="desfazer" tam={18} />Desfazer</button>}
          <button type="button" className="v-btn borda" style={{ flex: 1 }} onClick={() => setAuto(null)}>{auto.leitura && !auto.aplicado ? 'Descartar' : 'Fechar'}</button>
        </div>
      </>}
    </div>}
    <div className="v-bloco"><h3>Lado operado</h3>
      {ladoSeg(lo, (l) => { editar((p) => ({ ...p, lado: l })); setMarcarSadio(false) }, 'Lado operado')}
      <label className="v-linha"><input type="checkbox" checked={marcarSadio} onChange={e => setMarcarSadio(e.target.checked)} />Marcar também o lado sadio</label>
      <p className="v-nota">Marcando o lado {ladoMarca === 'D' ? 'direito (esquerda da imagem)' : 'esquerdo (direita da imagem)'}. Confira a orientação da radiografia.</p>
    </div>
    {individual && etapa.id === 'lagrima' && !feitoMarco.lagrima && <button type="button" className="v-btn borda" onClick={() => {
      setMarcarSadio((m.lagrimaD ? 'E' : 'D') !== lo)
      escolherFerr('lagrima')
    }}>Marcar lágrima {m.lagrimaD ? 'esquerda' : 'direita'}</button>}
    {individual && etapa.i < MEDIDAS_ATQ.length - 1 && <button type="button" className="v-btn borda" onClick={() => {
      setMarcarSadio(false)
      escolherFerr(MEDIDAS_ATQ[etapa.i + 1].id)
    }}>Próxima medida · {MEDIDAS_ATQ[etapa.i + 1].titulo}</button>}
    {ferr === 'cabeca' && <button type="button" className="v-btn borda largo" onClick={sugerirCabeca}><Icone nome="varinha" tam={18} />Achar a borda da cabeça</button>}
    {msg && <p className="v-nota">{msg}</p>}
    {propriaTut && !calibrado ? <Cartoes chave="atq" escalaExemplo={!medidaReal} itens={[
      { rot: <Termo t="Colo-diáfise" dica={DICA.ccd} />, faixa: 'atq-colo', val: fmt(av.pre[lo].ccdGraus), un: '°' },
    ]} /> : <Cartoes escalaExemplo={!medidaReal} itens={[{ ...discPre, faixa: 'atq-discrepancia' },
      { rot: <><Termo t="Offset" dica={DICA.offset} /> operado</>, faixa: 'atq-offset', val: fmt(av.pre[lo].offsetGlobalMm), un: u },
      { rot: 'Offset outro lado', faixa: 'atq-offset', val: fmt(av.pre[lc].offsetGlobalMm), un: u },
      { rot: <Termo t="Colo-diáfise" dica={DICA.ccd} />, faixa: 'atq-colo', val: fmt(av.pre[lo].ccdGraus), un: '°' },
      { rot: 'Cabeça', faixa: 'atq-cabeca', val: fmt(av.pre[lo].raioMm !== undefined ? av.pre[lo].raioMm! * 2 : undefined), un: u },
    ]} />}
    {!!CASOS.find((c) => c.id === casoId)?.plano && <BotaoProva aoComecar={() => void comecarProva()} />}
  </>
  else if (propriaTut && !calibrado) painel = <>
    <Instrucao n={passo + 1} titulo={PASSOS[passo]} frase="O molde da prótese precisa de uma escala." />
    <p className="v-aviso">Sem uma referência conhecida, confira os ângulos no passo Marcar.</p>
    <button className="v-btn borda largo" type="button" onClick={() => irPasso(0)}>Voltar a Calibrar</button>
  </>
  else if (passo === 2) painel = <>
    <Instrucao n={3} titulo="Implante" frase={catalogo ? escalaDisponivel(plano) ? 'Escolha a empresa, a linha e o tamanho. Arraste para posicionar e gire pela ponta marcada.' : 'Consulte as dimensões. Calibre a imagem para ver o molde.' : FRASES[2]} />
    {!previaAuto && <button type="button" className="v-btn borda largo" onClick={() => mudarCatalogo(catalogo ? undefined : {})}>
      {catalogo ? 'Voltar ao modelo genérico' : 'Catálogo de fabricantes'}</button>}
    {catalogo ? <>
      {!pronto(plano) && <p className="v-aviso">Conclua a marcação para posicionar os componentes.</p>}
      <SeletorCatalogo selecao={catalogo} mudar={mudarCatalogo} escala={escalaDisponivel(plano)} />
    </> : <>
    {medidasImplante}
    {referencias && <PainelPlanejar secundario plano={plAuto.plano} estado={plAuto.estado} planejar={planejarSozinho} aplicar={aplicarSozinho} descartar={descartarSozinho}
      desfazer={() => { desf(); plAuto.limpar() }} />}
    {previaAuto ? null : !pronto(plano) ? <>
      {!referencias && <p className="v-aviso">Faltam marcos: lágrimas, cabeça, trocânter e eixo do lado operado.</p>}
      <button type="button" className="v-btn primario largo" onClick={posicionar}>Posicionar cúpula e haste</button>
      {msg && <p className="v-nota">{msg}</p>}
    </> : <>
      <Cartoes chave="atq" escalaExemplo={!medidaReal} itens={[
        { rot: <Termo t="Discrepância final" dica={DICA.disc} />, faixa: 'atq-discrepancia', val: fmtS(av.reducao?.discrepanciaResidualMm), un: u, destaque: true, nota: `antes ${fmtS(av.discrepanciaPreMm)} ${u}` },
        { rot: <Termo t="Offset" dica={DICA.offset} />, val: fmt(av.reducao?.offsetGlobalMm), un: u, nota: `outro lado ${fmt(av.pre[lc].offsetGlobalMm)}` },
        { rot: 'Diferença de offset', val: fmtS(av.reducao?.deltaOffsetGlobalVsContralateralMm), un: u, nota: 'contra o outro lado' },
      ]} />
      <div className="v-bloco">
        <h3>Cúpula</h3>
        <Passo rot="Tamanho" val={plano.cupula!.tamanho} menos={() => trocarCupula(-1)} mais={() => trocarCupula(1)} />
        <ExplicaTamanho id="atq-cupula" unidade="mm" val={plano.cupula!.tamanho} />
        <p className="v-nota">Tamanho da cúpula · {SEM_REFERENCIA}</p>
        <label className="v-campo"><span style={{ fontWeight: 600, minWidth: 96 }}><Termo t="Inclinação" dica={DICA.incl} /></span>
          <input type="range" min={20} max={65} step={0.5} value={plano.cupula!.inclinacao} onChange={(e) => setRascunho({ ...plano, cupula: { ...plano.cupula!, inclinacao: +e.target.value } })} onPointerUp={() => rascunho && confirmar(rascunho)} onKeyUp={() => rascunho && confirmar(rascunho)} />
          <b style={{ minWidth: 40, textAlign: 'right' }}>{fmt(plano.cupula!.inclinacao)}°</b></label>
        <p className="v-nota">Inclinação · {textoReferencia('quadril', { id: 'inclinacao-cupula', un: '°' })} · conferir</p>
      </div>
      <div className="v-bloco">
        <h3>Haste</h3>
        <Passo rot="Haste nº" val={plano.haste!.tamanho} menos={() => trocarHaste(-1)} mais={() => trocarHaste(1)} />
        <ExplicaTamanho id="atq-haste" />
        <div className="v-linha col"><span><Termo t="Colo" dica={DICA.colo} /></span>
          <div style={{ width: "100%" }}><Seg grade rotulo="Comprimento do colo" opcoes={modeloHaste(plano.haste!.modelo).comprimentosColo.map((c) => ({ v: c.mm, r: c.rotulo.replace(')', ' mm)') }))} valor={plano.haste!.colo} aoMudar={(v) => editar((p) => { p.haste!.colo = v; return p })} /></div></div>
        <div className="v-linha col"><span>Cabeça</span>
          <Seg rotulo="Diâmetro da cabeça" opcoes={CATALOGO.cabecasMm.map((c) => ({ v: c, r: `${c} mm` }))} valor={plano.haste!.cabecaMm} aoMudar={(v) => editar((p) => { p.haste!.cabecaMm = v; return p })} /></div>
        <ExplicaTamanho id="atq-cabeca" />
        <p className="v-nota">Tamanhos da haste, do colo e da cabeça · {SEM_REFERENCIA}</p>
        <div className="v-linha"><span><Termo t="Offset da haste" dica={DICA.ho} /></span>
          <Seg rotulo="Variante da haste" opcoes={[{ v: 'std' as const, r: 'Padrão' }, { v: 'ho' as const, r: 'Alto' }]} valor={plano.haste!.variante} aoMudar={(v) => editar((p) => { p.haste!.variante = v; return p })} /></div>
      </div>
      <details className="v-mais">
        <summary>Mais opções</summary>
        <div className="v-bloco">
          <div className="v-linha"><span>Aparência</span><Seg rotulo="Aparência do implante" opcoes={[{ v: 'molde' as EstiloImplante, r: 'Molde' }, { v: 'metal' as EstiloImplante, r: 'Metal' }, { v: 'radiografico' as EstiloImplante, r: 'Como no RX' }]} valor={estilo} aoMudar={setEstilo} /></div>
          <p className="v-nota">Molde mostra o contorno, Metal preenche a peça e Como no RX simula a aparência radiográfica. As medidas são as mesmas.</p>
          <div className="v-linha col"><span>Modelo</span>
            <select aria-label="Modelo da haste" className="v-seg" style={{ width: '100%', minWidth: 0, height: 40, padding: '0 8px' }} value={plano.haste!.modelo} onChange={(e) => editar((p) => { p.haste = { ...p.haste!, modelo: e.target.value }; return p })}>
              {CATALOGO.hastes.map((h) => <option key={h.id} value={h.id}>{h.nome.replace(' genérica', '').replace(' (educacional)', '')}</option>)}
            </select></div>
          <div className="v-linha"><span>Ao trocar, manter</span><Seg rotulo="Ao trocar o tamanho da haste, manter" opcoes={[{ v: 'corte' as const, r: 'Corte' }, { v: 'cabeca' as const, r: 'Cabeça' }]} valor={ancora} aoMudar={setAncora} /></div>
          <button type="button" className="v-btn borda largo" onClick={posicionar}>Reposicionar automaticamente</button>
        </div>
      </details>
      {controleEspelho}
      <ImprimirEscala amp={amp} setAmp={setAmp} imprimir={imprimirEscala} bloqueio={calibrado ? undefined : 'Para imprimir em escala, calibre antes (passo 1).'} />
    </>}
    </>}
  </>
  else painel = <>
    {catalogo ? <>
      <Instrucao n={4} titulo="Conferir" frase="Confira a linha e a referência de cada componente." />
      {!pronto(plano) && <p className="v-aviso">Posicionamento incompleto.</p>}
      {!escalaDisponivel(plano) && <p className="v-aviso">Sem escala confirmada. Molde oculto.</p>}
      <LaudoCatalogo selecao={catalogo} />
    </> : <>
    <Instrucao n={4} titulo="Conferir" frase={FRASES[3]} />
    {medidasImplante}
    <Cartoes chave="atq" escalaExemplo={!medidaReal} itens={[
      { rot: <Termo t="Discrepância final" dica={DICA.disc} />, faixa: 'atq-discrepancia', val: fmtS(av.reducao?.discrepanciaResidualMm), un: u, destaque: true, nota: `antes ${fmtS(av.discrepanciaPreMm)} ${u}` },
      { rot: 'Comprimento', val: fmtS(av.reducao?.deltaComprimentoMm), un: u, nota: 'mudança' },
      { rot: <Termo t="Offset" dica={DICA.offset} />, val: fmt(av.reducao?.offsetGlobalMm), un: u, nota: `antes ${fmt(av.pre[lo].offsetGlobalMm)}` },
      { rot: 'Centro', val: fmtS(av.cupula?.medializacaoMm), un: u, nota: 'medialização' },
      { rot: 'Cobertura', val: fmt(av.cupula?.coberturaLateralPct, 0), un: '%', nota: 'lateral, 2D' },
    ]} />
    <Laudo chave={`quadril:${casoId}`} cartoes={cartoesLaudo} escalaExemplo={!medidaReal} ladoPadrao={lo} incidencia="bacia AP" implantes={implantesPront} extras={extrasPront}
      semMedidas={calibrado ? undefined : `Sem calibração: no passo Calibrar, ${posOp ? 'toque na borda da cabeça da prótese e digite o diâmetro dela' : 'marque a esfera ou uma distância conhecida'} para o laudo avaliar em milímetros.`} />
    {planoPos && plano.observacoes && <div className="v-bloco">
      <h3>{plano.nome}: o porquê</h3>
      <p className="v-nota">{plano.observacoes}</p>
      <p className="v-nota"><b>Escala do pré.</b> {plano.calibracao.descricao} · {SEM_REFERENCIA}</p>
    </div>}
    {imagemPos && <div className="v-bloco">
      <h3>Pós-operatório real</h3>
      <Seg rotulo="Pós-operatório real" cheio opcoes={[{ v: 'nao' as const, r: 'Plano' }, { v: 'cortina' as const, r: 'Cortina' }, { v: 'pos' as const, r: 'Pós real' }, ...(planoPos ? [{ v: 'lado' as const, r: 'Lado a lado' }] : [])]} valor={posModo} aoMudar={setPosModo} />
      {!planoPos && <p className="v-nota">A radiografia do pós está alinhada só a olho pela pelve e nada é medido nela: os números acima são os do seu plano.</p>}
      {bloqueioPos && <p className="v-aviso">{bloqueioPos}</p>}
      {planoPos && avPos && !bloqueioPos && (() => {
        const linhas = quadroPos, s = sinteseComparacao(av, avPos, plano, planoPos)
        return <>
          <table className="v-tabela v-pxr">
            <thead><tr><th /><th>Planejado</th><th>Realizado</th></tr></thead>
            <tbody>{linhas.map((l) => <tr key={l.rot}><td>{l.rot}{l.nota && <small>{l.nota}</small>}
              <small>{l.referencia}</small><small><a href={`https://pubmed.ncbi.nlm.nih.gov/${l.fonte[1]}/`} target="_blank" rel="noopener noreferrer">{l.fonte[0]} ↗</a></small></td><td>{l.plano}</td><td>{l.pos}</td></tr>)}</tbody>
          </table>
          {s.bate.length > 0 && <p className="v-nota"><b>Coincide na precisão exibida.</b> {listaPt(s.bate)}. {SEM_REFERENCIA}</p>}
          {s.difere.length > 0 && <p className="v-nota"><b>Pós menos plano.</b> {s.difere.join('; ')}. {SEM_REFERENCIA}</p>}
          <p className="v-nota"><b>Escalas.</b> Pós: {planoPos.calibracao.descricao} Pré: {plano.calibracao.descricao} Cada radiografia usa sua escala. {Number.isFinite(errEsq) && <>No lado de referência, a maior variação observada foi {fmt(errEsq, 1)} mm · {SEM_REFERENCIA}. </>}Confira a rotação e os marcos antes de interpretar as diferenças.</p>
          <p className="v-nota">Uma cúpula usada para calibrar o pós não valida a precisão do molde. Com apenas um pós não se avalia a subsidência. <span className="v-conferir">conferir</span></p>
        </>
      })()}
      {usadoReal && <p className="v-nota"><b>Cirurgia real</b> (descrição operatória): acesso {usadoReal.acesso}; cúpula {usadoReal.cupula}; haste {usadoReal.haste}. Os moldes do app são genéricos: a mesma numeração em linhas distintas não indica o mesmo tamanho.</p>}
    </div>}
    </>}
    <div className="v-bloco">
      <h3>Planos</h3>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <Seg rotulo="Plano ativo" opcoes={(['A', 'B', 'C'] as IdPlano[]).map((id) => ({ v: id, r: id }))} valor={ativo} aoMudar={(id) => { setAtivo(id); setRascunho(null) }} />
        <button type="button" className="v-btn borda" onClick={() => { const d: IdPlano = ativo === 'A' ? 'B' : ativo === 'B' ? 'C' : 'A'; const p = structuredClone(hist[ativo].presente); p.id = d; p.nome = `Plano ${d}`; setHist((h) => ({ ...h, [d]: registrar(h[d], p) })); setAtivo(d) }}>
          <Icone nome="copiar" tam={17} />Copiar para {ativo === 'A' ? 'B' : ativo === 'B' ? 'C' : 'A'}</button>
      </div>
      <button type="button" className={`v-btn ${ab ? 'primario' : 'borda'} largo`} disabled={!parAB} aria-pressed={!!ab} onClick={alternarCortinaAB}
        title={parAB ? undefined : 'Precisa de dois planos com cúpula e haste'}><Icone nome="cortina" tam={18} />{parAB ? `Comparar ${parAB[0]} × ${parAB[1]}` : 'Comparar dois planos'}</button>
      <table className="v-tabela">
        <thead><tr><th /><th>A</th><th>B</th><th>C</th></tr></thead>
        <tbody>
          {([['Cúpula (mm)', (id: IdPlano) => hist[id].presente.cupula?.tamanho.replace(' mm', '') ?? '—'], ['Haste (nº)', (id: IdPlano) => hist[id].presente.haste ? `${hist[id].presente.haste!.tamanho}${hist[id].presente.haste!.variante === 'ho' ? ' alto' : ''}` : '—'],
            [`Discrepância (${u})`, (id: IdPlano) => fmtS(avs[id].reducao?.discrepanciaResidualMm), textoReferencia('quadril', { id: 'atq-discrepancia', un: u }, !medidaReal)], [`Diferença de offset (${u})`, (id: IdPlano) => fmtS(avs[id].reducao?.deltaOffsetGlobalVsContralateralMm)]] as [string, (id: IdPlano) => string, string?][])
            .map(([n, f, ref = SEM_REFERENCIA], i) => <Fragment key={n}>
              <tr><td>{n}</td>{(['A', 'B', 'C'] as IdPlano[]).map((id) => <td key={id} style={{ fontWeight: id === ativo ? 700 : 400 }}>{hist[id].presente.catalogoAtq ? celulaCatalogo(hist[id].presente.catalogoAtq!, i) : f(id)}</td>)}</tr>
              <tr><td colSpan={4} style={{ whiteSpace: 'normal', textAlign: 'left' }}><small>{ref}</small></td></tr>
            </Fragment>)}
        </tbody>
      </table>
    </div>
    {!catalogo && av.alertas.length > 0 && <details className="v-mais"><summary>Avisos ({av.alertas.length})</summary><div><ul className="v-nota" style={{ paddingLeft: 18, margin: 0 }}>{av.alertas.map((a) => <li key={a}>{a}</li>)}</ul></div></details>}
    {!catalogo && <p className="v-nota">Simulação 2D educacional com implantes genéricos.</p>}
  </>

  // Calibrar: o diâmetro (ou a distância) e o Aplicar ficam no rodapé, à vista com a folha recolhida no celular;
  // o "próximo passo" só vira botão principal depois de calibrar
  const rodapeCalibrar = mostraLinhaCal && ehMetodoAtq(ferr)
    ? <div className="v-cal-linha">
        <label className="v-campo compacto"><span>{ferr === 'esfera' ? <>Ø <Termo t="esfera" dica={DICA.esfera} /></> : METODOS[ferr].campo}</span>
          <input type="text" inputMode="decimal" placeholder="mm" aria-label={`${METODOS[ferr].campo} em mm`} value={detectorMmPx && ferr === 'semMarcador' ? '' : valorCalTxt[ferr]} disabled={!!detectorMmPx && ferr === 'semMarcador'}
            onChange={(e) => { const f = ferr as MetodoAtq; setValorCalTxt((v) => ({ ...v, [f]: e.target.value })); setMsg('') }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !motivoCal) aplicarCal() }} /> mm</label>
        <button type="button" className="v-btn primario" disabled={!!motivoCal} title={motivoCal ?? undefined} onClick={aplicarCal}>Aplicar{METODOS[ferr].minimo > 0 && <small> · {Math.min(temp.length, METODOS[ferr].maximo)} {temp.length === 1 ? 'ponto' : 'pontos'}</small>}</button>
      </div>
    : null
  // um a um: no rodapé, à vista com a folha recolhida no celular (o visor fica livre para a lupa e o ajuste)
  const rodapeUmAUm = passo === 1 && umAUm ? (() => {
    const mk = umAUm.marcas[umAUm.i], ultimo = umAUm.i === umAUm.marcas.length - 1
    const proximo = () => { setMsg(''); if (ultimo) { setUmAUm(null); requestAnimationFrame(() => ajustar(false)) } else setUmAUm({ ...umAUm, i: umAUm.i + 1 }) }
    // no computador o popup sobre a imagem faz este papel: o rodapé só aparece no celular
    return <div className="so-celular" style={{ width: '100%' }}><div className="v-umaum" role="group" aria-label="Conferir um a um">
      <div className="v-umaum-topo"><span>{umAUm.i + 1} de {umAUm.marcas.length}</span><b>{mk.nome}</b><i className={`c-${mk.nivel}`}>{Math.round(mk.confianca * 100)}%</i>
        <button type="button" className="v-umaum-x" onClick={() => { setUmAUm(null); setMsg(''); requestAnimationFrame(() => ajustar(false)) }} aria-label="Sair do conferir um a um"><Icone nome="fechar" tam={15} /></button></div>
      <div className="v-umaum-botoes">
        <button type="button" className="v-btn borda" disabled={umAUm.i === 0} onClick={() => setUmAUm({ ...umAUm, i: umAUm.i - 1 })} aria-label="Marco anterior"><Icone nome="voltar" tam={18} /></button>
        <button type="button" className="v-btn borda" onClick={() => { setFerr('mover'); setMsg('Arraste o ponto até o lugar certo e toque em Certo.') }}><Icone nome="mao" tam={18} />Ajustar</button>
        <button type="button" className="v-btn verde" onClick={proximo}><Icone nome="check" tam={18} />{ultimo ? 'Certo, fim' : 'Certo'}</button>
      </div>
    </div></div>
  })() : null
  const rodape = rodapeUmAUm ? rodapeUmAUm : passo === 1 && prova
    ? (prova.fase === 'marcando'
      ? <button type="button" className="v-btn primario" disabled={!referencias} onClick={() => { setFerr('mover'); setProva({ ...prova, fase: 'gabarito' }); painelAoTopo() }}>Ver gabarito</button>
      : <button type="button" className="v-btn primario" onClick={() => { confirmar(semMarcos(plano)); setFerr('lagrima'); setProva({ ...prova, fase: 'marcando' }); painelAoTopo() }}>Tentar de novo</button>)
    : passo === 0 && rodapeCalibrar ? rodapeCalibrar
    : passo === 0 && (!calibrado || exemploEscala) ? <button type="button" className="v-btn borda" onClick={() => irPasso(1)}>{exemploEscala ? `${PASSOS[1]} com a escala de exemplo` : `${PASSOS[1]} sem calibrar`}<Icone nome="seta" tam={18} /></button>
    : passo === 2 && !catalogo && pronto(plano)
    ? <>
        {/* celular: os tamanhos à mão com a folha recolhida (no computador ficam no painel) */}
        <div className="v-mini-tam so-celular" role="group" aria-label="Tamanhos">
          <span>Cúpula</span><button type="button" onClick={() => trocarCupula(-1)} aria-label="Cúpula menor"><Icone nome="menos" tam={16} /></button><b>{plano.cupula!.tamanho.replace(' mm', '')}</b><button type="button" onClick={() => trocarCupula(1)} aria-label="Cúpula maior"><Icone nome="mais" tam={16} /></button>
          <span>Haste</span><button type="button" onClick={() => trocarHaste(-1)} aria-label="Haste menor"><Icone nome="menos" tam={16} /></button><b>{plano.haste!.tamanho}</b><button type="button" onClick={() => trocarHaste(1)} aria-label="Haste maior"><Icone nome="mais" tam={16} /></button>
        </div>
        <button type="button" className="v-btn primario" onClick={() => irPasso(passo + 1)}>{PASSOS[passo + 1]}<Icone nome="seta" tam={18} /></button>
      </>
    : passo < 3
    ? <button type="button" className="v-btn primario" onClick={() => irPasso(passo + 1)}>{PASSOS[passo + 1]}<Icone nome="seta" tam={18} /></button>
    : undefined

  const textoPront = () => textoDoLaudo(`quadril:${casoId}`, cartoesLaudo, !medidaReal, { ladoPadrao: lo, incidencia: 'bacia AP', implantes: implantesPront, extras: extrasPront })
  // a frase sob cada tamanho calculado diz o quanto confiar pela escala desta radiografia (v2/ExplicaTamanho.tsx)
  const escalaTam: CtxEscala = medidaReal ? { estado: 'medida', incertezaRel: plano.calibracao.origem.incertezaRelativa as number | undefined } : { estado: 'exemplo' }
  return (<EscalaTamanhoCtx.Provider value={escalaTam}>
    <Tela
    qualidade={propriaTut && imagem ? { incidencia: imagem.incidencia, versao: vez.current, largura: imagem.w, altura: imagem.h,
        inclinacaoPelve: av.alertas.some(a => a.startsWith('Linha interlágrimas inclinada')), escala: medidaReal ? 'medida' : calibrado ? 'conferir' : 'sem',
      pontos: pontos(plano).map(p => p.v) } : undefined}
    checklist={!catalogo && !prova && !previaAuto && !posOp && passo >= 2 && pronto(plano) ? () => checklistAtq(plano, medidaReal) : undefined}
      abrirPainelInteiro={passo >= 2 && !!medidasImplante} prontuario={prova ? undefined : { texto: textoPront }} rota="quadril" casoAtual={casoId} tituloProprio={casoId.startsWith('arquivo:') ? 'Sua radiografia' : undefined} passos={PASSOS.map((r, i) => ({ rot: r, feito: feitos[i], pendente: i === 0 && exemploEscala }))} passo={passo} aoPasso={irPasso} recomecar={{ aplicar: () => { snapRecomeco.current = hist; void abrirCaso(casoId) }, desfazer: () => { if (snapRecomeco.current) { setHist(snapRecomeco.current); setPasso(1) } } }}
      visor={visor} painel={<>{!prova && !(catalogo && passo >= 2) && tut.cartao}{passo === 1 && !prova && !auto && tut.guia}{painel}{teclado}{!prova && <LiteraturaAtq passo={passo} catalogo={!!catalogo} av={av} exemplo={exemploEscala || !escalaMedida(plano.calibracao)} />}</>} rodape={rodape} acoesExtras={tut.botao} aoTeclaT={tut.alternar}
      resumo={passo === 0 ? (rodapeCalibrar && ehMetodoAtq(ferr) && METODOS[ferr].minimo > 0 ? `${temp.length} de ${ferr === 'distancia' ? '2 pontas' : '3 a 8 pontos na borda'}` : exemploEscala ? 'Escala de exemplo, não medida' : calibrado ? `${medidaReal ? 'Escala medida' : 'Escala estimada'} ${plano.calibracao.mmPorPx.toFixed(3).replace('.', ',')} mm/px · ${SEM_REFERENCIA}` : undefined)
        : passo === 1 && prova ? (prova.fase === 'gabarito' ? resumoProva('gabarito', 0, 0, distanciasAoGabarito(pontosProva(plano), gabaritoProva(prova.gab, plano), calibrado ? plano.calibracao.mmPorPx : prova.gab.calibracao.mmPorPx)) : faltam.length ? `Modo prova · faltam: ${faltam.join(', ')}` : 'Modo prova · lado operado marcado')
        : passo === 1 && umAUm ? undefined
        : passo === 1 && auto && !auto.lendo && !auto.aplicado && auto.leitura ? (auto.restam.length ? `Prévia · fica para você: ${auto.restam.join(', ')}` : 'Prévia · confira e aplique')
        : passo === 1 ? (faltam.length ? `Faltam: ${faltam.join(', ')}` : resumoAtq(false))
          : catalogo ? 'Catálogo · conferir as referências' : pronto(plano) ? resumoAtq(true) : undefined}
      desfazer={desf} refazer={refa} podeDesfazer={hist[ativo].passado.length > 0 && !provaNoInicio} podeRefazer={hist[ativo].futuro.length > 0}
      exportar={[{ rot: 'Imagem com laudo (PNG)', acao: () => exportar('png') }, { rot: 'Imagem (JPEG)', acao: () => exportar() }, { rot: 'Relatório (PDF)', acao: () => exportar('pdf') }, { rot: 'Plano para abrir depois (JSON)', acao: salvarJSON }, ...(!catalogo && calibrado && pronto(plano) ? [{ rot: `Molde em escala, com régua (PDF, ${amp}%)`, acao: imprimirEscala }] : [])]}
      atalhos={ATALHOS_ATQ} recolher={umAUm ? umAUm.i : undefined}
      abrirArquivo={abrirArquivo} aoEscolherCaso={(c) => { if (c.caso) { history.replaceState(null, '', `#/quadril?caso=${c.caso}`); void abrirCaso(c.caso) } }} />
    {tut.dialogo}</EscalaTamanhoCtx.Provider>
  )
}
