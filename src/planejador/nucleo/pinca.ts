/**
 * Pinça (dois dedos) nos módulos SVG da bancada. Só o viewBox muda: as coordenadas da imagem, os
 * marcos e a escala (mm por px da imagem) ficam intactos, então a calibração nunca é alterada.
 * Funções puras, testadas em planejador/testes/pinca.test.ts.
 */
export interface VB { x: number; y: number; w: number; h: number }
export interface Tela { left: number; top: number; width: number; height: number }
interface P { x: number; y: number }

export const ZOOM_MAX = 8

export function lerVB(s: string): VB {
  const [x, y, w, h] = s.trim().split(/[\s,]+/).map(Number)
  return { x, y, w, h }
}
export const textoVB = (v: VB) => `${v.x} ${v.y} ${v.w} ${v.h}`

/** Escala e margens do SVG com preserveAspectRatio="xMidYMid meet" (o padrão). */
function encaixe(v: VB, t: Tela) {
  const s = Math.min(t.width / v.w, t.height / v.h)
  return { s, padX: (t.width - v.w * s) / 2, padY: (t.height - v.h * s) / 2 }
}

/** Ponto da cena sob o ponto de tela c, com o viewBox v. */
export function cenaSob(v: VB, t: Tela, c: P): P {
  const { s, padX, padY } = encaixe(v, t)
  return { x: v.x + (c.x - t.left - padX) / s, y: v.y + (c.y - t.top - padY) / s }
}

/** Prende o viewBox dentro da cena base (sem afastar além dela nem aproximar além de ZOOM_MAX). */
export function prenderVB(v: VB, base: VB): VB {
  const w = Math.min(base.w, Math.max(base.w / ZOOM_MAX, v.w))
  const h = w * (base.h / base.w)
  const x = Math.min(Math.max(v.x, base.x), base.x + base.w - w)
  const y = Math.min(Math.max(v.y, base.y), base.y + base.h - h)
  return { x, y, w, h }
}

/**
 * Novo viewBox da pinça: os dedos começaram em a0/b0 com o viewBox v0 e estão em a1/b1. O ponto da
 * cena que estava sob o meio dos dedos continua sob o meio dos dedos (zoom e arraste juntos).
 */
export function pinca(v0: VB, base: VB, t: Tela, a0: P, b0: P, a1: P, b1: P): VB {
  const d0 = Math.hypot(a0.x - b0.x, a0.y - b0.y), d1 = Math.hypot(a1.x - b1.x, a1.y - b1.y)
  if (d0 < 1 || d1 < 1) return v0
  const m0 = { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 }, m1 = { x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 }
  return zoomEm(v0, base, t, m0, m1, d0 / d1)
}

/** Muda o tamanho do viewBox pelo fator r (r < 1 aproxima), mantendo a cena de m0 sob m1. */
export function zoomEm(v0: VB, base: VB, t: Tela, m0: P, m1: P, r: number): VB {
  const alvo = cenaSob(v0, t, m0)
  const w = Math.min(base.w, Math.max(base.w / ZOOM_MAX, v0.w * r))
  const rr = w / v0.w
  const { s, padX, padY } = encaixe(v0, t)
  // com o mesmo formato, as margens de encaixe não mudam e a escala vira s / rr
  const x = alvo.x - (m1.x - t.left - padX) * rr / s
  const y = alvo.y - (m1.y - t.top - padY) * rr / s
  return prenderVB({ x, y, w, h: v0.h * rr }, base)
}

export const fatorZoom = (v: VB, base: VB) => base.w / v.w

/**
 * Vista efetiva: o zoom gravado só vale para a cena em que foi feito. Se a cena muda (Comparar liga
 * ou desliga, outro caso), a vista volta à cena inteira nova, sem cortar nenhuma das imagens.
 */
export function vbDaVista(estado: { base: string; vb: VB } | null, base: string): VB {
  const b = lerVB(base)
  return estado && estado.base === base ? prenderVB(estado.vb, b) : b
}
