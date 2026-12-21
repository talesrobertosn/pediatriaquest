/**
 * Cabeça femoral pelo detector CLÁSSICO, semeado pelo motor por atlas (15/12/2026, "o medir sozinho ainda não
 * funciona"). O motor por atlas acerta a região da cabeça (erro mediano de ~6 mm nas pelves do app), mas a janela
 * local de um ponto de BORDA da cabeça quase nunca "confirma" (o contorno é liso: o pico da correlação desliza ao
 * longo dele e o ponto ficava "marque você" em todas as pelves). Aqui o círculo é procurado de verdade, pelos
 * raios + RANSAC de visao.ts, só perto do que o atlas propôs (centro a até 0,5 raio, raio de 0,65 a 1,4 vezes o do
 * atlas), e cada candidato leva a nota do detector da ATQ (autoMarcos: concordância dos raios, borda no arco superior
 * e fenda articular), com o raio refinado por dentro. Puro (sem DOM): roda no WebWorker e nos testes.
 */
import type { Vec } from '../geometria'
import { circuloPorRaios, suavizar, type ImagemCinza } from '../visao'
import { formaDoContorno, refinarRaio, type CandCabeca } from '../autoMarcos'
import type { Cinza } from './cinza'

export interface CabecaClassica { centro: Vec; raio: number; conf: number; bordaSup: number; fenda: number; nota: number; /** distância do centro ao do atlas, em raios do atlas */ desvio: number }

function recorte(im: ImagemCinza, x0: number, y0: number, w: number, h: number): ImagemCinza {
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0))
  w = Math.max(1, Math.min(im.w - x0, Math.floor(w))); h = Math.max(1, Math.min(im.h - y0, Math.floor(h)))
  const px = new Float32Array(w * h)
  for (let y = 0; y < h; y++) px.set(im.px.subarray((y0 + y) * im.w + x0, (y0 + y) * im.w + x0 + w), y * w)
  return { w, h, px }
}
function reduzir(im: ImagemCinza, f: number): ImagemCinza {
  if (f >= 1) return im
  const w = Math.max(1, Math.round(im.w * f)), h = Math.max(1, Math.round(im.h * f)), px = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xa = Math.floor(x / f), xb = Math.min(im.w, Math.floor((x + 1) / f)), ya = Math.floor(y / f), yb = Math.min(im.h, Math.floor((y + 1) / f))
    let s = 0, n = 0
    for (let yy = ya; yy < Math.max(ya + 1, yb); yy++) for (let xx = xa; xx < Math.max(xa + 1, xb); xx++) { s += im.px[yy * im.w + xx]; n++ }
    px[y * w + x] = s / n
  }
  return { w, h, px }
}

/** A imagem do motor (Cinza, 0 a 1) no formato do detector clássico (visao.ts). */
export const paraVisao = (c: Cinza): ImagemCinza => ({ w: c.w, h: c.h, px: c.d })

/**
 * Círculo da cabeça perto de `c0` (centro proposto pelo atlas) com raio perto de `r0`, em px da imagem recebida.
 * undefined se nenhum círculo coerente aparece ali.
 */
export function cabecaSemeada(im: ImagemCinza, c0: Vec, r0: number): CabecaClassica | undefined {
  if (!(r0 > 3)) return undefined
  const m = 2.2 * r0
  const x0 = Math.max(0, Math.floor(c0.x - m)), y0 = Math.max(0, Math.floor(c0.y - m))
  const rec = recorte(im, x0, y0, 2 * m, 2 * m)
  if (rec.w < r0 * 1.5 || rec.h < r0 * 1.5) return undefined
  // reduzido até o maior raio procurado ter ~30 px (rápido e menos sensível ao trabeculado)
  const rMin = 0.65 * r0, rMax = 1.4 * r0, f = Math.min(1, 30 / rMax)
  const red = reduzir(rec, f)
  const sementes: Vec[] = [{ x: c0.x, y: c0.y }]
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; sementes.push({ x: c0.x + 0.3 * r0 * Math.cos(a), y: c0.y + 0.3 * r0 * Math.sin(a) }) }
  const vistos: CandCabeca[] = []
  for (const [i, s] of sementes.entries()) {
    const c = circuloPorRaios(red, { x: (s.x - x0) * f, y: (s.y - y0) * f }, rMin * f, rMax * f, { raios: 72, tentativas: 700, semente: 7 + i })
    if (!c || c.confianca < 0.25) continue
    const cx = x0 + c.cx / f, cy = y0 + c.cy / f, r = c.r / f
    if (Math.hypot(cx - c0.x, cy - c0.y) > 0.5 * r0) continue
    const pts = c.pontos.map((p) => ({ x: x0 + p.x / f, y: y0 + p.y / f }))
    const igual = vistos.find((v) => Math.hypot(v.cx - cx, v.cy - cy) < 0.15 * r && Math.abs(v.r / r - 1) < 0.1)
    if (igual) { if (c.confianca > igual.conf) Object.assign(igual, { cx, cy, r, conf: c.confianca, pts }); continue }
    vistos.push({ cx, cy, r, conf: c.confianca, pts, bordaSup: 0, fenda: 0, nota: 0 })
  }
  if (!vistos.length) return undefined
  // forma do contorno e raio refinado no recorte em resolução cheia (coordenadas do recorte)
  const suave = suavizar(rec)
  const noRec = vistos.map((v) => ({ ...v, cx: v.cx - x0, cy: v.cy - y0, pts: v.pts.map((p) => ({ x: p.x - x0, y: p.y - y0 })) }))
  for (const v of noRec) {
    Object.assign(v, formaDoContorno(suave, v))
    v.nota = v.conf + 0.3 * v.bordaSup + 0.3 * v.fenda
  }
  noRec.sort((a, b) => b.nota - a.nota)
  const ref = refinarRaio(suave, noRec[0])
  const centro = { x: ref.cx + x0, y: ref.cy + y0 }
  return { centro, raio: ref.r, conf: noRec[0].conf, bordaSup: noRec[0].bordaSup, fenda: noRec[0].fenda, nota: noRec[0].nota, desvio: Math.hypot(centro.x - c0.x, centro.y - c0.y) / r0 }
}

