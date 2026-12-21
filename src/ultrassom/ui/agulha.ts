/**
 * A agulha (Etapa D, 04/12/2026): procedimentos guiados por ultrassom, no plano e fora do plano.
 *
 * A agulha entra pela pele ao lado do transdutor e fica parada no corpo: mexer o transdutor tira a agulha do plano,
 * como na vida real. Só aparece na imagem o pedaço que está dentro da espessura do feixe; no plano, a haste inteira
 * brilha (com as reverberações embaixo); fora do plano, só um ponto, que pode ser a ponta ou o corpo da agulha.
 */
import type { Vec3 } from '../motor/math'
import { planeToPixel, type ImageView } from '../motor/simulate'
import type { Quadro } from '../cena/mensagens'

export type ModoAgulha = 'no-plano' | 'fora-do-plano'

export interface Agulha {
  modo: ModoAgulha
  /** Onde entra na pele (mm do motor). */
  entrada: Vec3
  /** Os eixos guardados na entrada: ao longo da pele, no sentido em que a agulha anda, e para dentro. */
  aoLongo: Vec3
  paraDentro: Vec3
  /** Ângulo com a pele (graus). */
  anguloDeg: number
  /** Quanto da agulha já entrou (mm). */
  inseridaMm: number
}

/** Meia espessura do feixe (mm): fora disso, a agulha não aparece na imagem (desenho de ensino). */
export const MEIA_ESPESSURA_MM = 1
/** Quanto o botão Avançar ou Recuar anda (mm) e quanto o ângulo muda a cada toque (graus). */
export const PASSO_MM = 3
export const PASSO_GRAUS = 5
export const COMPRIMENTO_MAXIMO_MM = 90

const soma = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const pontoEscalar = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/**
 * Põe a agulha ao lado do transdutor. No plano, entra pela ponta da face do lado `lado` (+1: o lado do marcador) e
 * anda por baixo dela; fora do plano, entra no meio da face, um pouco antes dela, e cruza o plano em profundidade.
 */
export function inserirAgulha(q: Quadro, modo: ModoAgulha, anguloDeg: number, meiaFaceMm: number, lado: 1 | -1 = 1): Agulha {
  const paraDentro = q.beam
  if (modo === 'no-plano') {
    const entrada = soma(q.origin, q.lateral, lado * (meiaFaceMm + 3))
    return { modo, entrada, aoLongo: [-lado * q.lateral[0], -lado * q.lateral[1], -lado * q.lateral[2]], paraDentro, anguloDeg, inseridaMm: 0 }
  }
  const afastamento = 7
  return { modo, entrada: soma(q.origin, q.elevation, -afastamento), aoLongo: q.elevation, paraDentro, anguloDeg, inseridaMm: 0 }
}

/**
 * A agulha no plano que, avançando, passa pelo ponto (a, d) do plano: entra pela ponta da face do lado `lado` e o
 * ângulo sai do triângulo entre a entrada e o alvo (entre 10° e 75°).
 */
export function agulhaAteOAlvo(q: Quadro, a: number, d: number, meiaFaceMm: number, lado: 1 | -1): Agulha {
  const base = inserirAgulha(q, 'no-plano', 30, meiaFaceMm, lado)
  const horizontal = Math.max(1, Math.abs(lado * (meiaFaceMm + 3) - a))
  const graus = (Math.atan2(d, horizontal) * 180) / Math.PI
  return { ...base, anguloDeg: Math.min(75, Math.max(10, Math.round(graus))) }
}

export function direcaoDaAgulha(a: Agulha): Vec3 {
  const t = (a.anguloDeg * Math.PI) / 180
  const d: Vec3 = [
    a.aoLongo[0] * Math.cos(t) + a.paraDentro[0] * Math.sin(t),
    a.aoLongo[1] * Math.cos(t) + a.paraDentro[1] * Math.sin(t),
    a.aoLongo[2] * Math.cos(t) + a.paraDentro[2] * Math.sin(t),
  ]
  const l = Math.hypot(...d) || 1
  return [d[0] / l, d[1] / l, d[2] / l]
}

export function pontaDaAgulha(a: Agulha): Vec3 {
  return soma(a.entrada, direcaoDaAgulha(a), a.inseridaMm)
}

/** Onde um ponto do corpo cai no plano da imagem: a (lateral), d (profundidade) e a distância ao plano. */
function noPlano(q: Quadro, p: Vec3) {
  const v: Vec3 = [p[0] - q.origin[0], p[1] - q.origin[1], p[2] - q.origin[2]]
  return { a: pontoEscalar(v, q.lateral), d: pontoEscalar(v, q.beam), off: pontoEscalar(v, q.elevation) }
}

/**
 * A ponta está dentro da espessura do feixe? Com a vista da imagem (e a profundidade escolhida), também precisa
 * cair dentro do campo: de lado ou funda demais, ela atravessa o plano fora da tela.
 */
export function pontaNoPlano(a: Agulha, q: Quadro, v?: ImageView, profundidadeMm = Infinity): boolean {
  const p = noPlano(q, pontaDaAgulha(a))
  if (Math.abs(p.off) > MEIA_ESPESSURA_MM) return false
  if (!v) return true
  if (p.d < 0 || p.d > profundidadeMm) return false
  const { x, y } = planeToPixel(v, p.a, p.d)
  return x >= 0 && x < v.width && y >= 0 && y < v.height
}

/** Quanto da agulha (mm) está dentro da espessura do feixe. */
export function trechoVisivelMm(a: Agulha, q: Quadro): number {
  const dir = direcaoDaAgulha(a)
  let n = 0
  for (let t = 0; t <= a.inseridaMm; t += 0.5) if (Math.abs(noPlano(q, soma(a.entrada, dir, t)).off) <= MEIA_ESPESSURA_MM) n += 0.5
  return n
}

/**
 * O líquido injetado (a mancha anecoica): a parte da esfera que o plano corta, escura e de borda macia. O centro é
 * o ponto do corpo onde a ponta estava ao injetar; o líquido fica ali quando a agulha anda ou sai.
 */
export function desenharLiquido(ctx: CanvasRenderingContext2D, centro: Vec3, raioMm: number, q: Quadro, v: ImageView): void {
  if (raioMm <= 0) return
  const p = noPlano(q, centro)
  const c = planeToPixel(v, p.a, p.d)
  const r = Math.sqrt(Math.max(0, raioMm * raioMm - p.off * p.off)) / v.mmPerPixel
  if (r <= 0.5) return
  ctx.save()
  const g = ctx.createRadialGradient(c.x, c.y, r * 0.2, c.x, c.y, r)
  g.addColorStop(0, 'rgba(0, 0, 0, 0.92)')
  g.addColorStop(0.8, 'rgba(0, 0, 0, 0.75)')
  g.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.ellipse(c.x, c.y, r * 1.25, r, 0, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

/**
 * Desenha a agulha na imagem do ultrassom (pixels da imagem): a haste brilhante onde ela cruza o feixe, as
 * reverberações embaixo e a ponta.
 */
export function desenharAgulha(ctx: CanvasRenderingContext2D, a: Agulha, q: Quadro, v: ImageView): void {
  const dir = direcaoDaAgulha(a)
  const px = (p: Vec3) => { const r = noPlano(q, p); return { ...planeToPixel(v, r.a, r.d), off: r.off } }
  const mm = v.mmPerPixel
  ctx.save()
  // A haste: a especular brilha mais quanto mais deitada (perpendicular ao feixe).
  const brilho = 0.45 + 0.55 * Math.abs(pontoEscalar(dir, q.lateral))
  const largura = Math.max(1.2, 0.7 / mm)
  ctx.lineCap = 'round'
  for (const [eco, alfa] of [[0, 1], [1, 0.26], [2, 0.11]] as const) {
    const desvio = (eco * 1.6) / mm
    ctx.lineWidth = eco ? largura * 0.6 : largura
    let anterior: { x: number; y: number } | null = null
    for (let t = 0; t <= a.inseridaMm + 0.01; t += 0.4) {
      const p = px(soma(a.entrada, dir, t))
      const dentro = Math.abs(p.off) <= MEIA_ESPESSURA_MM
      if (dentro && anterior) {
        const forca = brilho * alfa * (1 - 0.6 * (Math.abs(p.off) / MEIA_ESPESSURA_MM))
        ctx.strokeStyle = `rgba(255, 255, 255, ${forca.toFixed(3)})`
        ctx.beginPath(); ctx.moveTo(anterior.x, anterior.y + desvio); ctx.lineTo(p.x, p.y + desvio); ctx.stroke()
      }
      anterior = dentro ? p : null
    }
  }
  // Fora do plano, o cruzamento com o feixe é um ponto brilhante (e um "rabo de cometa" curto embaixo).
  if (a.modo === 'fora-do-plano') {
    for (let t = 0; t <= a.inseridaMm; t += 0.3) {
      const p = px(soma(a.entrada, dir, t))
      if (Math.abs(p.off) > MEIA_ESPESSURA_MM * 0.6) continue
      const r = Math.max(1.5, 0.6 / mm)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)'
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill()
      for (let k = 1; k <= 4; k++) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.4 / k).toFixed(3)})`
        ctx.beginPath(); ctx.arc(p.x, p.y + (k * 1.4) / mm, r * 0.8, 0, Math.PI * 2); ctx.fill()
      }
      break
    }
  }
  ctx.restore()
}

/**
 * Um procedimento guiado (Etapa D): em que corte começa, por onde a agulha entra e onde a ponta tem de chegar. Os
 * textos são de ensino; doses e volumes não entram (o simulador não ensina dose).
 */
export interface Procedimento {
  id: string
  nome: string
  /** O corte onde o procedimento começa. */
  vista: string
  modo: ModoAgulha
  anguloDeg: number
  /** De que lado da imagem a agulha entra no plano: +1 o lado do marcador, −1 o outro. */
  lado: 1 | -1
  texto: string
  /** A ponta tem de estar numa destas estruturas (ids do volume)... */
  alvos?: string[]
  /** ...ou a menos de `mm` de uma destas, sem estar dentro dela. */
  perto?: { ids: string[]; mm: number }
  /** Estruturas que a ponta não pode tocar, com o aviso. */
  evitar?: { ids: string[]; aviso: string }[]
  /** A frase de quando a ponta chega. */
  certo: string
}

export interface Sondagem {
  /** O id da estrutura na ponta (do volume) e o nome dela. */
  id: string
  nome: string
  /** Distância (mm) da ponta até as estruturas de `perto` (a menor), se pedida. */
  distanciaMm?: number
}

export interface Avaliacao {
  estado: 'certo' | 'perigo' | 'andando'
  texto: string
}

/** O que dizer da ponta da agulha, pelo procedimento. */
export function avaliarPonta(p: Procedimento, s: Sondagem): Avaliacao {
  for (const e of p.evitar ?? []) if (e.ids.includes(s.id)) return { estado: 'perigo', texto: e.aviso }
  if (p.alvos?.includes(s.id)) return { estado: 'certo', texto: p.certo }
  // Alvo fino (uma bolsa, um recesso): basta a ponta chegar a 1,5 mm dele.
  if (!p.perto && p.alvos && s.distanciaMm !== undefined && Number.isFinite(s.distanciaMm)) {
    if (s.distanciaMm <= 1.5) return { estado: 'certo', texto: p.certo }
    if (s.distanciaMm < 15) return { estado: 'andando', texto: `A ponta está em: ${s.nome.toLowerCase()}, a ${Math.round(s.distanciaMm)} mm do alvo.` }
  }
  if (p.perto && s.distanciaMm !== undefined) {
    if (p.perto.ids.includes(s.id)) return { estado: 'perigo', texto: 'A ponta está dentro do nervo: recue 1 a 2 mm antes de injetar.' }
    if (s.distanciaMm <= p.perto.mm) return { estado: 'certo', texto: p.certo }
    if (s.distanciaMm < 15) return { estado: 'andando', texto: `A ponta está em: ${s.nome.toLowerCase()}, a ${Math.round(s.distanciaMm)} mm do alvo.` }
  }
  return { estado: 'andando', texto: `A ponta está em: ${s.nome.toLowerCase()}.` }
}
