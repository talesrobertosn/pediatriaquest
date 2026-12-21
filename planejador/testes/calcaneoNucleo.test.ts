import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { compararContralateral, comprimentoAteCortical, degrauEGap } from '../../src/planejador/nucleo/radioDistal'
import { anguloUmeroUlnar } from '../../src/planejador/nucleo/supracondiliana'
import {
  alturaCalcaneo,
  anguloBohler,
  anguloGissane,
  desvioMm,
  fracaoSuperficie,
  larguraPerpendicularAoEixo,
  REFERENCIAS_CALCANEO,
  type Eixo,
} from '../../src/planejador/nucleo/calcaneo'

const v = vec
const A = v(100, 17.6327)
const T = v(-100, 36.397)

describe('calcaneo: ângulo de BÖHLER', () => {
  it('1: 30 graus', () => expect(anguloBohler(A, v(0, 0), T, v(0, 200))).toBeCloseTo(30, 3))
  it('2: invertido, -14.671', () => expect(anguloBohler(A, v(0, 40), T, v(0, 200))).toBeCloseTo(-14.671, 3))
  it('3: faceta sobre a reta dá 0', () => expect(anguloBohler(A, v(0, 27.0149), T, v(0, 200))).toBeCloseTo(0, 2))
  it('4: faceta igual ao processo anterior dá NaN', () => expect(anguloBohler(A, A, T, v(0, 200))).toBeNaN())
  it('o sinal vem do ponto plantar, não do lado da tela', () => {
    expect(anguloBohler(A, v(0, 0), T, v(0, -200))).toBeCloseTo(-30, 3)
    expect(anguloBohler(A, v(0, 40), T, v(0, -200))).toBeCloseTo(14.671, 3)
  })
  it('plantar sobre a reta ou processo igual à tuberosidade dá NaN', () => {
    expect(anguloBohler(v(0, 0), v(50, -10), v(100, 0), v(50, 0))).toBeNaN()
    expect(anguloBohler(A, v(0, 0), A, v(0, 200))).toBeNaN()
  })
})

describe('calcaneo: ângulo crítico de GISSANE', () => {
  it('5: 115 graus', () => expect(anguloGissane(v(0, 0), v(-100, -100), v(100, -36.397))).toBeCloseTo(115, 3))
  it('6: 105 graus', () => expect(anguloGissane(v(0, 0), v(-100, -100), v(100, -57.735))).toBeCloseTo(105, 3))
  it('vértice coincidente com um ponto dá NaN', () => expect(anguloGissane(v(0, 0), v(0, 0), v(100, -57.735))).toBeNaN())
})

describe('calcaneo: altura e largura', () => {
  it('7: altura 250 px e 50 mm', () => {
    const r = alturaCalcaneo(v(50, 0), v(0, 250), v(200, 250), 0.2)
    expect(r.px).toBeCloseTo(250, 3)
    expect(r.mm).toBeCloseTo(50, 3)
  })
  it('8: tangente plantar inclinada', () => {
    // a spec arredonda 254,6624 para 254,663 e 50,9325 para 50,933 (erro de arredondamento): vale o valor exato
    const r = alturaCalcaneo(v(50, 0), v(0, 250), v(200, 300), 0.2)
    expect(r.px).toBeCloseTo(52500 / Math.sqrt(42500), 9)
    expect(r.px).toBeCloseTo(254.6624, 3)
    expect(r.mm).toBeCloseTo(50.9325, 3)
  })
  it('tangente nula dá NaN', () => expect(alturaCalcaneo(v(50, 0), v(1, 1), v(1, 1), 0.2).px).toBeNaN())
  it('9: largura perpendicular ao eixo', () => {
    const r = larguraPerpendicularAoEixo({ prox: v(100, 0), dist: v(100, 400) }, v(40, 200), v(170, 220), 0.25)
    expect(r.px).toBeCloseTo(130, 3)
    expect(r.mm).toBeCloseTo(32.5, 3)
  })
  it('eixo degenerado dá NaN', () => {
    const r = larguraPerpendicularAoEixo({ prox: v(1, 1), dist: v(1, 1) }, v(40, 200), v(170, 220), 0.25)
    expect(r.px).toBeNaN()
    expect(r.mm).toBeNaN()
  })
})

describe('calcaneo: varo e valgo da tuberosidade (anguloUmeroUlnar reaproveitado)', () => {
  const corpo: Eixo = { prox: v(100, 0), dist: v(100, 200) }
  it('10: valgo +10', () => expect(anguloUmeroUlnar(corpo, { prox: v(100, 200), dist: v(117.365, 298.481) }, v(150, 100))).toBeCloseTo(10, 3))
  it('11: varo -10', () => expect(anguloUmeroUlnar(corpo, { prox: v(100, 200), dist: v(82.635, 298.481) }, v(150, 100))).toBeCloseTo(-10, 3))
})

describe('calcaneo: fração da superfície, desvio', () => {
  it('12: 0,3', () => expect(fracaoSuperficie(v(0, 0), v(100, 0), v(0, 0), v(30, 0))).toBeCloseTo(0.3, 3))
  it('13: pontos fora da reta são projetados', () => expect(fracaoSuperficie(v(0, 0), v(100, 0), v(0, 5), v(30, -5))).toBeCloseTo(0.3, 3))
  it('14: superfície nula dá NaN', () => expect(fracaoSuperficie(v(0, 0), v(0, 0), v(0, 0), v(30, 0))).toBeNaN())
  it('fragmento maior que a superfície passa de 1', () => expect(fracaoSuperficie(v(0, 0), v(100, 0), v(-20, 0), v(130, 0))).toBeCloseTo(1.5, 3))
  it('15: desvio 50 px e 10 mm', () => {
    const r = desvioMm(v(0, 0), v(30, 40), 0.2)
    expect(r.px).toBeCloseTo(50, 3)
    expect(r.mm).toBeCloseTo(10, 3)
  })
  it('sem escala o desvio em mm é NaN', () => expect(desvioMm(v(0, 0), v(30, 40), Number.NaN).mm).toBeNaN())
})

describe('calcaneo: reaproveitadas do rádio distal', () => {
  it('16: degrau e gap da faceta', () => {
    const r = degrauEGap(v(0, 0), v(100, 0), v(50, 0), v(52, -4), 0.5)
    expect(r.gapMm).toBeCloseTo(1, 3)
    expect(r.degrauMm).toBeCloseTo(2, 3)
  })
  it('17: comprimento do parafuso até a cortical', () => {
    const r = comprimentoAteCortical(v(0, 0), v(1, 0.1), v(400, -200), v(400, 200), 0.2)!
    expect(r.px).toBeCloseTo(401.995, 3)
    expect(r.mm).toBeCloseTo(80.399, 3)
  })
  it('18: comparação com o lado sadio', () => {
    const r = compararContralateral({ bohler: 12, alturaMm: 38 }, { bohler: 32, alturaMm: 45 })
    expect(r.bohler).toBe(-20)
    expect(r.alturaMm).toBe(-7)
  })
})

describe('calcaneo: referências e invariância', () => {
  it('as referências nunca vêm revisadas, trazem fonte; sem fonte confirmada ou divergente, valor null', () => {
    for (const r of Object.values(REFERENCIAS_CALCANEO)) {
      expect(r.revisado).toBe(false)
      expect(r.fonte.length).toBeGreaterThan(0)
      if (r.fonte.startsWith('sem fonte confirmada')) expect(r.valor).toBeNull()
      if ('faixas' in r) {
        expect(r.valor).toBeNull()
        expect(r.faixas.length).toBeGreaterThan(1)
      }
    }
    expect(REFERENCIAS_CALCANEO.bohlerGraus.valor).toBeNull()
    expect(REFERENCIAS_CALCANEO.gissaneGraus.valor).toBeNull()
    expect(REFERENCIAS_CALCANEO.alturaCalcaneoMm.valor).toBeNull()
  })

  const th = (37 * Math.PI) / 180
  const R = (p: Vec): Vec => ({
    x: p.x * Math.cos(th) - p.y * Math.sin(th) + 250,
    y: p.x * Math.sin(th) + p.y * Math.cos(th) - 80,
  })

  it('girar e transladar não muda ângulos, frações nem distâncias', () => {
    expect(anguloBohler(R(A), R(v(0, 0)), R(T), R(v(0, 200)))).toBeCloseTo(anguloBohler(A, v(0, 0), T, v(0, 200)), 9)
    expect(anguloBohler(R(A), R(v(0, 40)), R(T), R(v(0, 200)))).toBeCloseTo(anguloBohler(A, v(0, 40), T, v(0, 200)), 9)
    expect(anguloGissane(R(v(0, 0)), R(v(-100, -100)), R(v(100, -36.397)))).toBeCloseTo(anguloGissane(v(0, 0), v(-100, -100), v(100, -36.397)), 9)
    const h = alturaCalcaneo(R(v(50, 0)), R(v(0, 250)), R(v(200, 300)), 0.2)
    expect(h.px).toBeCloseTo(alturaCalcaneo(v(50, 0), v(0, 250), v(200, 300), 0.2).px, 9)
    const e: Eixo = { prox: R(v(100, 0)), dist: R(v(100, 400)) }
    const l = larguraPerpendicularAoEixo(e, R(v(40, 200)), R(v(170, 220)), 0.25)
    expect(l.px).toBeCloseTo(130, 9)
    expect(l.mm).toBeCloseTo(32.5, 9)
  })
})
