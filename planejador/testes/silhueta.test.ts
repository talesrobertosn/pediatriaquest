import { describe, expect, it } from 'vitest'
import { HASTE_EDU_132, HASTE_EDU_127 } from '../../src/planejador/nucleo/implantes'
import { catmullRom, coloHaste, recortarAcima, silhuetaHaste, zonaPorosa } from '../../src/planejador/nucleo/silhueta'
import { dist, vec } from '../../src/planejador/nucleo/geometria'

describe('silhuetas de exibição', () => {
  it('Catmull-Rom passa pelos pontos de controle', () => {
    const p = [vec(0, 0), vec(10, 0), vec(10, 10), vec(0, 10)]
    const c = catmullRom(p, true, 5)
    for (const q of p) expect(Math.min(...c.map((x) => dist(x, q)))).toBeLessThan(1e-9)
  })
  it('a silhueta fica junto do contorno de medida (até 3 mm fora da caixa) e não muda o comprimento', () => {
    for (const m of [HASTE_EDU_132, HASTE_EDU_127]) for (const t of m.tamanhos) {
      const s = silhuetaHaste(t)
      const xs = t.contorno.map((p) => p.x), ys = t.contorno.map((p) => p.y)
      for (const p of s) {
        expect(p.x).toBeGreaterThan(Math.min(...xs) - 3); expect(p.x).toBeLessThan(Math.max(...xs) + 3)
        expect(p.y).toBeGreaterThan(Math.min(...ys) - 3); expect(p.y).toBeLessThanOrEqual(t.ponta.y + 1e-9)
      }
      expect(Math.max(...s.map((p) => p.y))).toBeCloseTo(t.ponta.y, 6)
    }
  })
  it('recorte pelo semiplano e zona porosa ficam no terço proximal', () => {
    const q = recortarAcima([vec(0, 0), vec(10, 0), vec(10, 10), vec(0, 10)], 4)
    expect(Math.max(...q.map((p) => p.y))).toBe(4)
    const t = HASTE_EDU_132.tamanhos[4]
    const z = zonaPorosa(t)
    expect(z.length).toBeGreaterThan(6)
    expect(Math.max(...z.map((p) => p.y))).toBeLessThan(t.calcar.y + (t.ponta.y - t.calcar.y) * 0.33)
  })
  it('o colo termina dentro da cabeça', () => {
    const t = HASTE_EDU_132.tamanhos[4]
    const h = t.variantes[0].centroCabeca0
    const c = coloHaste(t, h, 32)
    for (const p of c.slice(3, 5)) expect(dist(p, h)).toBeLessThan(16)
  })
})
