import { describe, expect, it } from 'vitest'
import { A, L, cobertura, transferir } from '../../src/planejador/nucleo/motor/tinyRoma'

function campo(dx = 0, certeza = 1) {
  const c = new Float32Array(L * A * 3)
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
    c.set([(x + dx + 0.5) * 2 / L - 1, (y + 0.5) * 2 / A - 1, certeza], (y * L + x) * 3)
  }
  return c
}
const marco = { polo: { x: 40.5 / L, y: 70.5 / A } }
const testar = (ida: Float32Array, volta: Float32Array, espelho = false) =>
  transferir(ida, volta, marco, 2 * L, 3 * A, espelho)

describe('transferência experimental do Tiny RoMa', () => {
  it('compensa a escala e o centro do pixel em uma translação reversível', () => {
    const [r] = testar(campo(8), campo(-8))
    expect(r.id).toBe('polo')
    expect(r.p.x).toBeCloseTo(97)
    expect(r.p.y).toBeCloseTo(211.5)
    expect(testar(campo(8), campo(-8), true)[0].p.x).toBeCloseTo(2 * L - 97)
  })
  it('recusa campo truncado, não finito, incerto ou inconsistente', () => {
    const c = campo()
    for (const outro of [new Float32Array(), campo(NaN), campo(0, 0.1), campo(18)]) {
      expect(testar(c, outro)).toEqual([])
      expect(testar(outro, c)).toEqual([])
    }
  })
  it('recusa um ponto isolado mesmo com boa cobertura global', () => {
    const c = campo()
    for (let y = 67; y <= 73; y++) for (let x = 37; x <= 43; x++) {
      if (x !== 40 || y !== 70) c[(y * L + x) * 3 + 2] = 0
    }
    expect(cobertura(c, c)).toBeGreaterThan(0.95)
    expect(testar(c, c)).toEqual([])
  })
})
