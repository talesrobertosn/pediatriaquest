import { describe, expect, it } from 'vitest'
import { houghCirculo, pontosDeBorda, type ImagemCinza } from '../../src/planejador/nucleo/visao'
import { ajustarCirculo } from '../../src/planejador/nucleo/geometria'
import { vec } from '../../src/planejador/nucleo/geometria'

/** "Radiografia" sintética: cabeça clara num fundo com gradiente, ruído e um acetábulo parcial. */
function sintetica(cx: number, cy: number, r: number, ruido: number, semente = 3): ImagemCinza {
  const w = 160, h = 140, px = new Float32Array(w * h)
  let s = semente; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot(x - cx, y - cy)
    let v = 0.25 + 0.15 * (x / w)
    v += 0.35 / (1 + Math.exp((d - r) / 0.8)) // cabeça com borda suave
    if (Math.abs(d - (r + 4)) < 1.5 && y < cy) v += 0.12 // teto acetabular
    px[y * w + x] = v + ruido * rnd()
  }
  return { w, h, px }
}
describe('visão clássica: cabeça femoral', () => {
  it('Hough acha o centro e o raio (ruído leve)', () => {
    const c = houghCirculo(sintetica(78.3, 66.6, 31.2, 0.05), 20, 45)!
    expect(Math.hypot(c.cx - 78.3, c.cy - 66.6)).toBeLessThan(1.5)
    expect(Math.abs(c.r - 31.2)).toBeLessThanOrEqual(1.5)
    expect(c.confianca).toBeGreaterThan(0.7)
  })
  it('pontos de borda refinam até < 0,5 px no ajuste', () => {
    const im = sintetica(78.3, 66.6, 31.2, 0.05)
    const c = houghCirculo(im, 20, 45)!
    const p = pontosDeBorda(im, c, 16)
    const f = ajustarCirculo(p.map((q) => vec(q.x, q.y)))
    expect(Math.hypot(f.centro.x - 78.3, f.centro.y - 66.6)).toBeLessThan(0.5)
    expect(Math.abs(f.raio - 31.2)).toBeLessThan(0.6)
  })
  it('sem círculo, a confiança é baixa', () => {
    const w = 120, h = 100, px = new Float32Array(w * h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[y * w + x] = x < 60 ? 0.3 : 0.6 // só uma borda reta
    const c = houghCirculo({ w, h, px }, 15, 40)
    expect(!c || c.confianca < 0.5).toBe(true)
  })
})
import { circuloPorRaios } from '../../src/planejador/nucleo/visao'
describe('raios + RANSAC', () => {
  it('acha a cabeça a partir de cliques fora do centro', () => {
    const im = sintetica(78.3, 66.6, 31.2, 0.08)
    for (const [dx, dy] of [[0, 0], [10, -6], [-12, 9]]) {
      const c = circuloPorRaios(im, { x: 78.3 + dx, y: 66.6 + dy }, 20, 45)!
      expect(Math.hypot(c.cx - 78.3, c.cy - 66.6)).toBeLessThan(1)
      expect(Math.abs(c.r - 31.2)).toBeLessThan(1)
    }
  })
})
