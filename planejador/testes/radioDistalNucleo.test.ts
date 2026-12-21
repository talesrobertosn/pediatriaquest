import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import {
  alinhamentoCarpal,
  alturaRadial,
  anguloGotaLagrima,
  caixaRadial,
  compararContralateral,
  comprimentoAteCortical,
  contarLafontaine,
  corticaisProximais,
  degrauEGap,
  distanciaAP,
  estiloideUlnar,
  grauSoong,
  inclinacaoRadial,
  labioDorsalPA,
  profundidadeCavidade,
  razaoApSemilunar,
  razaoCominuicao,
  REFERENCIAS_RADIO_DISTAL,
  tiltVolar,
  translacaoCoronal,
  varianciaUlnar,
  type Eixo,
} from '../../src/planejador/nucleo/radioDistal'

const E: Eixo = { prox: vec(100, 500), dist: vec(100, 300) }
const v = vec

describe('radioDistal: inclinação radial', () => {
  it('1: 45 graus', () => expect(inclinacaoRadial(E, v(150, 200), v(100, 150))).toBeCloseTo(45, 3))
  it('2: 0 graus', () => expect(inclinacaoRadial(E, v(150, 200), v(50, 200))).toBeCloseTo(0, 3))
  it('3: negativa', () => expect(inclinacaoRadial(E, v(150, 200), v(50, 250))).toBeCloseTo(-26.565, 3))
  it('4: eixo girado 90 graus', () => {
    const E2: Eixo = { prox: v(500, 100), dist: v(300, 100) }
    expect(inclinacaoRadial(E2, v(200, 150), v(150, 100))).toBeCloseTo(45, 3)
  })
  it('41: eixo degenerado dá NaN', () => {
    expect(inclinacaoRadial({ prox: v(1, 1), dist: v(1, 1) }, v(0, 0), v(1, 1))).toBeNaN()
  })
})

describe('radioDistal: altura radial e variância ulnar', () => {
  it('5: altura radial', () => {
    const r = alturaRadial(E, v(50, 150), v(200, 260), 0.1)
    expect(r.px).toBeCloseTo(110, 3)
    expect(r.mm).toBeCloseTo(11, 3)
  })
  it('6: sem escala', () => {
    const r = alturaRadial(E, v(50, 150), v(200, 260), Number.NaN)
    expect(r.px).toBeCloseTo(110, 3)
    expect(r.mm).toBeNaN()
  })
  it('7: variância negativa', () => {
    const r = varianciaUlnar(E, v(150, 200), v(200, 210), 0.1)
    expect(r.px).toBeCloseTo(-10, 3)
    expect(r.mm).toBeCloseTo(-1, 3)
  })
  it('8: variância positiva', () => expect(varianciaUlnar(E, v(150, 200), v(200, 180), 0.1).mm).toBeCloseTo(2, 3))
})

describe('radioDistal: tilt volar', () => {
  it('9: +45', () => expect(tiltVolar(E, v(80, 220), v(100, 200))).toBeCloseTo(45, 3))
  it('10: +30', () => expect(tiltVolar(E, v(0, 300), v(173.2051, 200))).toBeCloseTo(30, 3))
  it('11: -30 (tilt dorsal)', () => expect(tiltVolar(E, v(0, 200), v(173.2051, 300))).toBeCloseTo(-30, 3))
  it('12: 0', () => expect(tiltVolar(E, v(0, 200), v(100, 200))).toBeCloseTo(0, 3))
})

describe('radioDistal: degrau e gap', () => {
  it('13: tangente horizontal', () => {
    const r = degrauEGap(v(0, 100), v(100, 100), v(50, 100), v(53, 96), 0.5)
    expect(r.degrauPx).toBeCloseTo(4, 3)
    expect(r.gapPx).toBeCloseTo(3, 3)
    expect(r.degrauMm).toBeCloseTo(2, 3)
    expect(r.gapMm).toBeCloseTo(1.5, 3)
  })
  it('14: tangente a 45 graus', () => {
    const r = degrauEGap(v(0, 0), v(100, 100), v(0, 0), v(10, 0), 1)
    expect(r.degrauMm).toBeCloseTo(7.0711, 3)
    expect(r.gapMm).toBeCloseTo(7.0711, 3)
  })
})

describe('radioDistal: gota de lágrima', () => {
  it('15: 60', () => expect(anguloGotaLagrima(E, v(50, 250), v(136.6025, 200))).toBeCloseTo(60, 3))
  it('16: 90', () => expect(anguloGotaLagrima(E, v(50, 250), v(150, 250))).toBeCloseTo(90, 3))
  it('17: 120', () => expect(anguloGotaLagrima(E, v(50, 250), v(136.6025, 300))).toBeCloseTo(120, 3))
})

describe('radioDistal: faceta e semilunar', () => {
  it('18: distância AP', () => {
    const r = distanciaAP(v(0, 0), v(120, 160), 0.1)
    expect(r.px).toBeCloseTo(200, 3)
    expect(r.mm).toBeCloseTo(20, 3)
  })
  it('19: profundidade', () => {
    const r = profundidadeCavidade(v(0, 0), v(200, 0), v(100, 30), 0.1)
    expect(r.px).toBeCloseTo(30, 3)
    expect(r.mm).toBeCloseTo(3, 3)
  })
  it('20: razão AP/semilunar', () => {
    expect(razaoApSemilunar(v(0, 0), v(208, 0), [v(100, 0), v(0, 100), v(-100, 0)])).toBeCloseTo(1.04, 3)
  })
  it('21: com 2 pontos dá NaN', () => expect(razaoApSemilunar(v(0, 0), v(208, 0), [v(100, 0), v(0, 100)])).toBeNaN())
})

describe('radioDistal: alinhamento carpal e caixa radial', () => {
  const eixo: Eixo = { prox: v(50, 500), dist: v(50, 300) }
  it('22: interseção dentro do carpo', () => {
    const r = alinhamentoCarpal(eixo, v(40, 150), v(60, 50), v(50, 200), v(50, 0))
    expect(r.intersecao!.x).toBeCloseTo(50, 3)
    expect(r.intersecao!.y).toBeCloseTo(100, 3)
    expect(r.dentro).toBe(true)
    expect(r.anguloGraus).toBeCloseTo(11.31, 2)
  })
  it('23: interseção fora do carpo', () => {
    const r = alinhamentoCarpal(eixo, v(40, 150), v(42, 50), v(50, 200), v(50, 0))
    expect(r.intersecao!.x).toBeCloseTo(50, 3)
    expect(r.intersecao!.y).toBeCloseTo(-350, 3)
    expect(r.dentro).toBe(false)
    expect(r.anguloGraus).toBeCloseTo(1.146, 3)
  })
  it('24: retas paralelas', () => {
    const r = alinhamentoCarpal(eixo, v(60, 150), v(60, 50), v(50, 200), v(50, 0))
    expect(r.intersecao).toBeNull()
    expect(r.dentro).toBeNull()
    expect(r.anguloGraus).toBeCloseTo(0, 3)
  })
  it('25: caixa radial dentro', () => {
    const r = caixaRadial(v(0, 500), v(0, 300), v(100, 500), v(100, 300), v(50, 100))
    expect(r.fracao).toBeCloseTo(0.5, 3)
    expect(r.dentro).toBe(true)
  })
  it('26: caixa radial fora', () => {
    const r = caixaRadial(v(0, 500), v(0, 300), v(100, 500), v(100, 300), v(120, 100))
    expect(r.fracao).toBeCloseTo(1.2, 3)
    expect(r.dentro).toBe(false)
  })
})

describe('radioDistal: translação, cominuição, lábio dorsal, estiloide ulnar', () => {
  it('27: translação coronal', () => {
    const r = translacaoCoronal(v(100, 500), v(100, 300), v(60, 200), v(160, 200))
    expect(r.fracaoRadial).toBeCloseTo(0.4, 3)
    expect(r.fracaoUlnar).toBeCloseTo(0.6, 3)
  })
  it('28: razão de cominuição', () => expect(razaoCominuicao(v(0, 0), v(0, 30), v(0, 0), v(0, 50))).toBeCloseTo(0.6, 3))
  it('29: lábio dorsal no PA', () => expect(labioDorsalPA(E, v(120, 160), v(120, 200), 0.1).mm).toBeCloseTo(4, 3))
  it('30: estiloide ulnar', () => {
    const r = estiloideUlnar(v(0, 100), v(0, 0), v(0, 75), 0.1)
    expect(r.nivel).toBeCloseTo(0.25, 3)
    expect(r.comprimentoMm).toBeCloseTo(10, 3)
  })
})

describe('radioDistal: LAFONTAINE e contralateral', () => {
  it('31: contagem', () => {
    expect(contarLafontaine({ dorsalMaior20: true, cominuicaoDorsal: true, articular: false, ulna: null, idadeMaior60: true })).toEqual({
      sim: 3,
      desconhecidos: 1,
    })
  })
  it('32: lesado menos sadio', () => {
    expect(compararContralateral({ a: 20, b: 11 }, { a: 23, b: 12 })).toEqual({ a: -3, b: -1 })
  })
})

describe('radioDistal: SOONG', () => {
  const cA = v(0, 500)
  const cB = v(0, 300)
  const labio = v(-10, 150)
  const dorsal = v(100, 400)
  it('33: grau 0', () => {
    const r = grauSoong(cA, cB, labio, dorsal, v(-5, 200), E, 0.1)
    expect(r.grau).toBe(0)
    expect(r.alemDaLinhaMm).toBeCloseTo(-0.5, 3)
    expect(r.distalAoLabioMm).toBeCloseTo(-5, 3)
  })
  it('34: grau 1', () => {
    const r = grauSoong(cA, cB, labio, dorsal, v(-14, 200), E, 0.1)
    expect(r.grau).toBe(1)
    expect(r.alemDaLinhaMm).toBeCloseTo(0.4, 3)
    expect(r.distalAoLabioMm).toBeCloseTo(-5, 3)
  })
  it('35: grau 2 no nível do lábio', () => {
    const r = grauSoong(cA, cB, labio, dorsal, v(-12, 150), E, 0.1)
    expect(r.grau).toBe(2)
    expect(r.distalAoLabioMm).toBeCloseTo(0, 3)
  })
  it('36: grau 2 distal ao lábio mesmo sem passar a linha', () => {
    expect(grauSoong(cA, cB, labio, dorsal, v(-5, 140), E, 0.1).grau).toBe(2)
  })
})

describe('radioDistal: parafusos', () => {
  it('37: perpendicular', () => {
    const r = comprimentoAteCortical(v(0, 0), v(10, 0), v(200, -100), v(200, 100), 0.1)!
    expect(r.px).toBeCloseTo(200, 3)
    expect(r.mm).toBeCloseTo(20, 3)
  })
  it('38: a 45 graus', () => {
    const r = comprimentoAteCortical(v(0, 0), v(10, 10), v(200, -100), v(200, 100), 0.1)!
    expect(r.px).toBeCloseTo(282.843, 3)
    expect(r.mm).toBeCloseTo(28.284, 3)
  })
  it('39: paralela dá null', () => {
    expect(comprimentoAteCortical(v(0, 0), v(0, 10), v(200, -100), v(200, 100), 0.1)).toBeNull()
  })
  it('40: corticais proximais', () => expect(corticaisProximais(3)).toBe(6))
})

describe('radioDistal: referências e invariância', () => {
  it('as referências nunca vêm revisadas e sempre trazem fonte', () => {
    for (const r of Object.values(REFERENCIAS_RADIO_DISTAL)) {
      expect(r.revisado).toBe(false)
      expect(r.fonte.length).toBeGreaterThan(0)
    }
  })

  const th = (37 * Math.PI) / 180
  const T = (p: Vec): Vec => ({
    x: p.x * Math.cos(th) - p.y * Math.sin(th) + 250,
    y: p.x * Math.sin(th) + p.y * Math.cos(th) - 80,
  })
  const TE = (e: Eixo): Eixo => ({ prox: T(e.prox), dist: T(e.dist) })

  it('girar e transladar não muda ângulos nem distâncias', () => {
    expect(inclinacaoRadial(TE(E), T(v(150, 200)), T(v(100, 150)))).toBeCloseTo(45, 9)
    expect(tiltVolar(TE(E), T(v(80, 220)), T(v(100, 200)))).toBeCloseTo(45, 9)
    // compara com o valor sem girar (a entrada 136.6025 é arredondada, o resultado não é exatamente 60)
    expect(anguloGotaLagrima(TE(E), T(v(50, 250)), T(v(136.6025, 200)))).toBeCloseTo(anguloGotaLagrima(E, v(50, 250), v(136.6025, 200)), 9)
    const eixo: Eixo = { prox: v(50, 500), dist: v(50, 300) }
    const r = alinhamentoCarpal(TE(eixo), T(v(40, 150)), T(v(60, 50)), T(v(50, 200)), T(v(50, 0)))
    expect(r.dentro).toBe(true)
    expect(r.anguloGraus).toBeCloseTo(11.3099324740, 9)
    const p = T(v(50, 100))
    expect(r.intersecao!.x).toBeCloseTo(p.x, 9)
    expect(r.intersecao!.y).toBeCloseTo(p.y, 9)
  })
})
