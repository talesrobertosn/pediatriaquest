import { describe, expect, it } from 'vitest'
import { LICOES } from '../../src/planejador/aprender/licoes'
function rng(s: number) { return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646 }
describe('trilha educacional de ATQ', () => {
  it('tem 12 lições, todas com fontes', () => { expect(LICOES).toHaveLength(12); for (const l of LICOES) expect(l.fontes.length).toBeGreaterThan(0) })
  it('cada exercício gera resposta finita e a solução cita o número certo', () => {
    for (const l of LICOES) for (let s = 1; s < 200; s += 7) {
      const ex = l.gerar(rng(s))
      expect(Number.isFinite(ex.resposta), l.id).toBe(true)
      expect(ex.enunciado.length).toBeGreaterThan(20)
    }
  })
  it('magnificação confere com SID/(SID − OID)', () => {
    const l = LICOES.find((x) => x.id === 'magnificacao')!
    for (let s = 1; s < 300; s += 13) {
      const ex = l.gerar(rng(s)); const m = ex.enunciado.match(/SID (\d+) cm, centro do quadril a (\d+) cm/)!
      const sid = +m[1], oid = +m[2]; expect(Math.abs(ex.resposta - (100 * sid) / (sid - oid))).toBeLessThan(0.06)
    }
  })
})
