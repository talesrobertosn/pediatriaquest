/**
 * Modo "praticar" do tutorial: a distância de um toque ao ponto do caso pronto, o veredito (bom, quase, refaça), a
 * dica de direção e a nota do fim. Puro (testado em planejador/testes/tutorial.test.ts). Critério do app, exposto na
 * tela: não é régua clínica; o limite de "quase" é o mesmo do modo prova (LIMITE_PROVA_MM).
 */
import { dist, projetarNaReta, type Vec } from '../../nucleo/geometria'
import type { Livre, PontoTut } from './tipos'

export type Veredito = 'bom' | 'quase' | 'refaca'
/** limites em mm (com escala) e em % do maior lado da vista (sem escala) */
export const LIMITES = { mm: { bom: 3, quase: 5 }, pct: { bom: 1, quase: 2 } } as const
/** folga ao longo de uma reta livre (fração do trecho, para cada lado) */
const FOLGA_RETA = 0.15

/** o ponto aceitável mais perto do toque: o próprio ponto, o pé da perpendicular na reta ou o ponto do contorno */
export function alvoMaisPerto(toque: Vec, p: Vec, livre?: Livre): Vec {
  if (!livre) return p
  if (livre.tipo === 'circulo') {
    const d = dist(toque, livre.c)
    if (d < 1e-9) return p
    return { x: livre.c.x + ((toque.x - livre.c.x) / d) * livre.r, y: livre.c.y + ((toque.y - livre.c.y) / d) * livre.r }
  }
  const { a, b } = livre, L = dist(a, b)
  if (L < 1e-9) return p
  const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L
  const t = (toque.x - a.x) * ux + (toque.y - a.y) * uy
  const tc = Math.max(-FOLGA_RETA * L, Math.min((1 + FOLGA_RETA) * L, t))
  return t === tc ? projetarNaReta(toque, a, b) : { x: a.x + ux * tc, y: a.y + uy * tc }
}

export interface Toque { dist: number; un: 'mm' | '%'; veredito: Veredito; dica: string; alvo: Vec }

/**
 * Avalia um toque. `mmPorPx` finito dá a distância em mm; senão, em % de `refPx` (o maior lado da vista do caso).
 */
export function avaliarToque(toque: Vec, ponto: Pick<PontoTut, 'p' | 'livre'>, mmPorPx: number | undefined, refPx: number): Toque {
  const alvo = alvoMaisPerto(toque, ponto.p, ponto.livre)
  const px = dist(toque, alvo)
  const comMm = mmPorPx !== undefined && Number.isFinite(mmPorPx) && mmPorPx > 0
  const d = comMm ? px * mmPorPx! : (px / Math.max(1, refPx)) * 100
  const lim = comMm ? LIMITES.mm : LIMITES.pct
  const veredito: Veredito = d < lim.bom ? 'bom' : d < lim.quase ? 'quase' : 'refaca'
  return { dist: d, un: comMm ? 'mm' : '%', veredito, dica: veredito === 'bom' ? '' : direcao(toque, alvo), alvo }
}

/** "Vá um pouco mais para cima e para a esquerda." (na imagem: y cresce para baixo) */
export function direcao(de: Vec, para: Vec): string {
  const dx = para.x - de.x, dy = para.y - de.y, m = Math.hypot(dx, dy)
  if (m < 1e-9) return ''
  const partes: string[] = []
  if (Math.abs(dy) / m > 0.38) partes.push(dy < 0 ? 'para cima' : 'para baixo')
  if (Math.abs(dx) / m > 0.38) partes.push(dx < 0 ? 'para a esquerda' : 'para a direita')
  return `Vá mais ${partes.join(' e ')}.`
}

export const PESO: Record<Veredito, number> = { bom: 1, quase: 0.5, refaca: 0 }

/** nota de 0 a 10 (uma casa), pela primeira tentativa de cada ponto */
export function nota(vs: Veredito[]): number {
  if (!vs.length) return 0
  return Math.round((vs.reduce((s, v) => s + PESO[v], 0) / vs.length) * 100) / 10
}

export const ROT_VEREDITO: Record<Veredito, string> = { bom: 'Bom', quase: 'Quase', refaca: 'Refaça' }

/** número com vírgula e uma casa */
export const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1).replace('.', ',').replace(/^-/, '−') : '—')
