import { describe, it, expect } from 'vitest'
import { catalogoFibula, moldeFibula, tubular } from '../../src/planejador/v2/fraturas/placasFibula'
import { IMPL_TZ_PLANO } from '../../src/planejador/v2/fraturas/tornozeloPlano'

describe('Placas de fíbula e projeção AP', () => {
  const a = { x: 1, y: 500 }, b = { x: 1, y: 10 }
  it('separa códigos de tamanhos e distingue 14 furos totais dos 5 da diáfise', () => {
    expect(catalogoFibula.filter(i => tubular(i.id)).map(i => i.tamanho)).toEqual(
      Array.from({ length: 8 }, (_, i) => (i + 5) + ' furos · ' + (80105 + i).toString().padStart(6, '0')))
    for (const id of [51, 52]) {
      const m = IMPL_TZ_PLANO.medidas({ placaA: a, placaB: b }, 0.2, { modeloFibula: id, sind: 1 })
      expect(m).toHaveLength(1)
      expect(m[0]).toMatchObject({ val: '93', un: 'mm', nota: expect.stringContaining('14 furos') })
      expect(m[0].rot).toContain('A-4954.' + id)
      expect(IMPL_TZ_PLANO.ocultos?.({ modeloFibula: id })).toEqual(['sindA', 'sindB'])
    }
  })
  it('mantém os 93 mm entre escalas e orienta a aba para a tíbia', () => {
    for (const escala of [0.1, 0.25, 1]) {
      const d = moldeFibula(a, b, { x: 500, y: 30 }, escala)!
      const e = moldeFibula(a, b, { x: -500, y: 30 }, escala)!
      expect(d.matriz[0]).toBeCloseTo(-e.matriz[0])
      expect(d.matriz[0]).toBeGreaterThan(0)
      expect(d.fim).toEqual(e.fim)
      expect((a.y - d.fim.y) * escala).toBeCloseTo(93)
    }
    expect(moldeFibula(a, a, b, 1)).toBeNull()
    expect(moldeFibula(a, b, a, 0)).toBeNull()
  })
})
