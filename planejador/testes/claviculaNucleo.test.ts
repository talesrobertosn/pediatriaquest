import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { comprimentoAteCortical } from '../../src/planejador/nucleo/radioDistal'
import {
  anguloEntreFragmentos,
  aumentoPercentual,
  comprimentoFragmentoLateral,
  desvioEmLarguras,
  distanciaCC,
  encurtamentoHill,
  encurtamentoLazarides,
  encurtamentoSilva,
  REFERENCIAS_CLAVICULA,
  tercoDeAllman,
  type Eixo,
} from '../../src/planejador/nucleo/clavicula'

const v = vec
const eix = (a: Vec, b: Vec): Eixo => ({ prox: a, dist: b })

describe('clavicula: encurtamento', () => {
  it('1: HILL, sobreposição de 20 mm', () => {
    const r = encurtamentoHill(eix(v(0, 0), v(100, 0)), v(120, -10), v(100, 10), 1)
    expect(r.px).toBeCloseTo(20, 3)
    expect(r.mm).toBeCloseTo(20, 3)
  })
  it('2: HILL, afastamento', () => {
    expect(encurtamentoHill(eix(v(0, 0), v(100, 0)), v(95, 0), v(100, 5), 1).px).toBeCloseTo(-5, 3)
  })
  it('3: HILL, eixo oblíquo', () => {
    const r = encurtamentoHill(eix(v(0, 0), v(80, 60)), v(100, 75), v(80, 60), 0.5)
    expect(r.px).toBeCloseTo(25, 3)
    expect(r.mm).toBeCloseTo(12.5, 3)
  })
  it('HILL com eixo degenerado dá NaN', () => {
    expect(encurtamentoHill(eix(v(1, 1), v(1, 1)), v(5, 5), v(0, 0), 1).px).toBeNaN()
  })
  it('4: SILVA, direção média', () => {
    const r = encurtamentoSilva(eix(v(0, 0), v(100, 0)), eix(v(100, 10), v(180, 70)), v(120, 0), v(100, 0), 1)
    expect(r.mm).toBeCloseTo(18.974, 3)
  })
  it('SILVA com eixos opostos ou degenerados dá NaN', () => {
    expect(encurtamentoSilva(eix(v(0, 0), v(100, 0)), eix(v(100, 0), v(0, 0)), v(1, 0), v(0, 0), 1).mm).toBeNaN()
    expect(encurtamentoSilva(eix(v(0, 0), v(0, 0)), eix(v(0, 0), v(1, 0)), v(1, 0), v(0, 0), 1).mm).toBeNaN()
  })
  it('5: LAZARIDES, lesado mais curto', () => {
    expect(encurtamentoLazarides(v(0, 0), v(150, 0), v(300, 0), v(432, 0), 1).mm).toBeCloseTo(18, 3)
  })
  it('6: LAZARIDES, lesado mais longo', () => {
    expect(encurtamentoLazarides(v(0, 0), v(150, 0), v(300, 0), v(455, 0), 1).mm).toBeCloseTo(-5, 3)
  })
  it('sem calibração, mm é NaN e px continua', () => {
    const r = encurtamentoHill(eix(v(0, 0), v(100, 0)), v(120, -10), v(100, 10), Number.NaN)
    expect(r.mm).toBeNaN()
    expect(r.px).toBeCloseTo(20, 3)
  })
})

describe('clavicula: desvio e angulação', () => {
  it('7: 1,25 largura', () => {
    const r = desvioEmLarguras(v(0, 0), v(100, 0), v(110, 15), v(90, 0), v(90, 12), 1)
    expect(r.larguras).toBeCloseTo(1.25, 3)
    expect(r.translacaoMm).toBeCloseTo(15, 3)
  })
  it('8: meia largura', () => {
    expect(desvioEmLarguras(v(0, 0), v(100, 0), v(110, 6), v(90, 0), v(90, 12), 1).larguras).toBeCloseTo(0.5, 3)
  })
  it('9: largura zero dá NaN', () => {
    expect(desvioEmLarguras(v(0, 0), v(100, 0), v(110, 15), v(90, 5), v(90, 5), 1).larguras).toBeNaN()
  })
  it('cortical degenerada dá NaN', () => {
    expect(desvioEmLarguras(v(0, 0), v(0, 0), v(110, 15), v(90, 0), v(90, 12), 1).translacaoPx).toBeNaN()
  })
  it('10: angulação', () => {
    expect(anguloEntreFragmentos(eix(v(0, 0), v(100, 0)), eix(v(100, 10), v(180, 70)))).toBeCloseTo(36.87, 3)
  })
  it('angulação com eixo degenerado dá NaN', () => {
    expect(anguloEntreFragmentos(eix(v(0, 0), v(0, 0)), eix(v(100, 10), v(180, 70)))).toBeNaN()
  })
})

describe('clavicula: coracoclavicular e fragmento lateral', () => {
  it('11: DCC de 12 mm', () => {
    const r = distanciaCC(v(50, 40), v(50, 100), 0.2)
    expect(r.px).toBeCloseTo(60, 3)
    expect(r.mm).toBeCloseTo(12, 3)
  })
  it('12: aumento de 100%', () => expect(aumentoPercentual(24, 12)).toBeCloseTo(100, 3))
  it('13: aumento de 25%', () => expect(aumentoPercentual(15, 12)).toBeCloseTo(25, 3))
  it('aumento com sadio zero dá NaN', () => expect(aumentoPercentual(15, 0)).toBeNaN())
  it('14: fragmento lateral de 15 mm', () => {
    const r = comprimentoFragmentoLateral(eix(v(0, 0), v(100, 0)), v(100, 0), v(130, 0), 0.5)
    expect(r.px).toBeCloseTo(30, 3)
    expect(r.mm).toBeCloseTo(15, 3)
  })
  it('fragmento lateral com eixo degenerado dá NaN', () => {
    expect(comprimentoFragmentoLateral(eix(v(1, 1), v(1, 1)), v(100, 0), v(130, 0), 0.5).mm).toBeNaN()
  })
})

describe('clavicula: terço de ALLMAN', () => {
  it('15: terço médio', () => {
    const r = tercoDeAllman(v(0, 0), v(300, 0), v(150, 20))!
    expect(r.fracao).toBeCloseTo(0.5, 3)
    expect(r.terco).toBe('medio')
  })
  it('16: terço distal', () => {
    const r = tercoDeAllman(v(0, 0), v(300, 0), v(250, 0))!
    expect(r.fracao).toBeCloseTo(0.8333, 3)
    expect(r.terco).toBe('distal')
  })
  it('terço medial', () => expect(tercoDeAllman(v(0, 0), v(300, 0), v(50, 0))!.terco).toBe('medial'))
  it('esterno igual ao acrômio dá null', () => expect(tercoDeAllman(v(5, 5), v(5, 5), v(0, 0))).toBeNull())
})

describe('clavicula: comprimento de parafuso (reaproveitado do rádio distal)', () => {
  it('17: 16 mm', () => {
    const r = comprimentoAteCortical(v(0, 0), v(0, 10), v(-50, 80), v(50, 80), 0.2)!
    expect(r.px).toBeCloseTo(80, 3)
    expect(r.mm).toBeCloseTo(16, 3)
  })
})

describe('clavicula: referências e invariância', () => {
  it('as referências nunca vêm revisadas e sempre trazem fonte; sem fonte confirmada, valor null', () => {
    for (const r of Object.values(REFERENCIAS_CLAVICULA)) {
      expect(r.revisado).toBe(false)
      expect(r.fonte.length).toBeGreaterThan(0)
      if (r.fonte.startsWith('sem fonte confirmada')) expect(r.valor).toBeNull()
    }
    expect(REFERENCIAS_CLAVICULA.angulacaoEntreFragmentosGraus.valor).toBeNull()
    expect(REFERENCIAS_CLAVICULA.encurtamentoMaisDeMm.valor).toBe(20)
  })

  const th = (37 * Math.PI) / 180
  const R = (p: Vec): Vec => ({
    x: p.x * Math.cos(th) - p.y * Math.sin(th) + 250,
    y: p.x * Math.sin(th) + p.y * Math.cos(th) - 80,
  })
  const RE = (e: Eixo): Eixo => ({ prox: R(e.prox), dist: R(e.dist) })

  it('girar e transladar não muda os resultados', () => {
    expect(encurtamentoHill(RE(eix(v(0, 0), v(100, 0))), R(v(120, -10)), R(v(100, 10)), 1).mm).toBeCloseTo(20, 9)
    expect(encurtamentoSilva(RE(eix(v(0, 0), v(100, 0))), RE(eix(v(100, 10), v(180, 70))), R(v(120, 0)), R(v(100, 0)), 1).mm).toBeCloseTo(18.97366596, 6)
    expect(desvioEmLarguras(R(v(0, 0)), R(v(100, 0)), R(v(110, 15)), R(v(90, 0)), R(v(90, 12)), 1).larguras).toBeCloseTo(1.25, 9)
    expect(anguloEntreFragmentos(RE(eix(v(0, 0), v(100, 0))), RE(eix(v(100, 10), v(180, 70))))).toBeCloseTo(36.8698976, 6)
    expect(tercoDeAllman(R(v(0, 0)), R(v(300, 0)), R(v(150, 20)))!.fracao).toBeCloseTo(0.5, 9)
  })
})
