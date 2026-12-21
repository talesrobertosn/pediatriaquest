import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { mMPTA, type MarcosMembro } from '../../src/planejador/nucleo/membro'
import { slopeTibial } from '../../src/planejador/nucleo/perfilJoelho'
import {
  abaixoDaLinha,
  afundamento,
  alargamentoLateral,
  alargamentoTotal,
  anguloComInterlinha,
  anguloFemorotibial,
  contarColunasLuo,
  desnivelPlanaltos,
  distanciaSubcondral,
  fracaoAfundada,
  fragmentoPosteromedial,
  inclinacaoFragmento,
  mpta,
  REFERENCIAS_PLANALTO,
  slopeNoPlanalto,
  sugerirSchatzker,
  type Eixo,
} from '../../src/planejador/nucleo/planaltoTibial'
import { comprimentoAteCortical, degrauEGap } from '../../src/planejador/nucleo/radioDistal'

const v = vec
const T: Eixo = { prox: v(300, 100), dist: v(300, 500) }

describe('planaltoTibial: afundamento', () => {
  it('1: abaixo da linha', () => {
    const r = afundamento(T, v(100, 200), v(500, 200), v(300, 230), 0.2)
    expect(r.px).toBeCloseTo(30, 3)
    expect(r.mm).toBeCloseTo(6, 3)
  })
  it('2: acima da linha é negativo', () => {
    const r = afundamento(T, v(100, 200), v(500, 200), v(300, 190), 0.2)
    expect(r.px).toBeCloseTo(-10, 3)
    expect(r.mm).toBeCloseTo(-2, 3)
  })
  it('3: linha oblíqua, perpendicular e não euclidiana', () => {
    const r = afundamento(T, v(0, 0), v(400, 300), v(100, 175), 0.1)
    expect(r.px).toBeCloseTo(80, 3)
    expect(r.mm).toBeCloseTo(8, 3)
  })
  it('4: o sinal não depende da ordem dos pontos da linha', () => {
    expect(afundamento(T, v(500, 200), v(100, 200), v(300, 230), 0.2).px).toBeCloseTo(30, 3)
  })
  it('5: refA igual a refB dá NaN', () => {
    expect(afundamento(T, v(100, 200), v(100, 200), v(300, 230), 0.2).px).toBeNaN()
  })
  it('sem calibração: px vale, mm NaN', () => {
    const r = afundamento(T, v(100, 200), v(500, 200), v(300, 230), Number.NaN)
    expect(r.px).toBeCloseTo(30, 3)
    expect(r.mm).toBeNaN()
  })
  it('eixo degenerado ou linha paralela ao eixo dá NaN, sem lançar', () => {
    expect(abaixoDaLinha({ prox: v(1, 1), dist: v(1, 1) }, v(0, 0), v(10, 0), v(5, 5))).toBeNaN()
    expect(abaixoDaLinha(T, v(100, 100), v(100, 300), v(120, 200))).toBeNaN()
  })
  it('28: pino do fixador contra a interlinha', () => {
    expect(afundamento(T, v(100, 200), v(500, 200), v(300, 270), 0.2).mm).toBeCloseTo(14, 3)
  })
})

describe('planaltoTibial: extensão e alargamento', () => {
  it('6: 60%', () => expect(fracaoAfundada(v(300, 200), v(500, 200), v(340, 215), v(460, 215))).toBeCloseTo(0.6, 3))
  it('7: 50%', () => expect(fracaoAfundada(v(300, 200), v(500, 200), v(350, 215), v(450, 215))).toBeCloseTo(0.5, 3))
  it('fração com planalto degenerado dá NaN', () => expect(fracaoAfundada(v(1, 1), v(1, 1), v(0, 0), v(5, 0))).toBeNaN())
  it('8: tíbia além do fêmur', () => {
    const r = alargamentoLateral(v(100, 300), v(500, 300), v(520, 305), v(490, 200), 0.25)
    expect(r.px).toBeCloseTo(30, 3)
    expect(r.mm).toBeCloseTo(7.5, 3)
  })
  it('9: tíbia aquém do fêmur é negativo', () => {
    const r = alargamentoLateral(v(100, 300), v(500, 300), v(480, 300), v(490, 200), 0.25)
    expect(r.px).toBeCloseTo(-10, 3)
    expect(r.mm).toBeCloseTo(-2.5, 3)
  })
  it('10: imagem espelhada', () => {
    expect(alargamentoLateral(v(500, 300), v(100, 300), v(80, 305), v(110, 200), 0.25).mm).toBeCloseTo(7.5, 3)
  })
  it('alargamento lateral com interlinha degenerada dá NaN', () => {
    expect(alargamentoLateral(v(5, 5), v(5, 5), v(0, 0), v(1, 1), 0.25).mm).toBeNaN()
  })
  it('11: alargamento total', () => {
    const r = alargamentoTotal(v(100, 300), v(500, 300), v(120, 200), v(470, 200), 0.2)
    expect(r.px).toBeCloseTo(50, 3)
    expect(r.mm).toBeCloseTo(10, 3)
  })
})

describe('planaltoTibial: fragmento, desnível, ângulos', () => {
  it('12: inclinação do fragmento', () => {
    expect(inclinacaoFragmento(v(0, 0), v(100, 0), v(0, 0), v(100, 17.6327))).toBeCloseTo(10, 3)
  })
  it('inclinação com reta degenerada dá NaN', () => {
    expect(inclinacaoFragmento(v(0, 0), v(0, 0), v(0, 0), v(1, 1))).toBeNaN()
  })
  it('13: lateral mais alto', () => {
    const r = desnivelPlanaltos(T, v(150, 210), v(450, 200), 0.2)
    expect(r.px).toBeCloseTo(10, 3)
    expect(r.mm).toBeCloseTo(2, 3)
  })
  it('14: lateral mais baixo é negativo', () => {
    expect(desnivelPlanaltos(T, v(150, 200), v(450, 205), 0.2).mm).toBeCloseTo(-1, 3)
  })
  it('15: MPTA 90', () => expect(mpta(T, v(100, 200), v(500, 200))).toBeCloseTo(90, 3))
  it('16: MPTA 60', () => expect(mpta(T, v(0, 200), v(173.2051, 100))).toBeCloseTo(60, 3))
  it('17: MPTA 95,711', () => expect(mpta(T, v(0, 90), v(100, 100))).toBeCloseTo(95.711, 3))
  it('18: igual a mMPTA de membro.ts', () => {
    const marcos = {
      joelhoTibia: T.prox,
      joelhoFemur: T.prox,
      tornozelo: T.dist,
      planaltoMedial: v(0, 200),
      planaltoLateral: v(173.2051, 100),
    } as unknown as MarcosMembro
    expect(mMPTA(marcos)).toBeCloseTo(60, 3)
    expect(mpta(T, marcos.planaltoMedial, marcos.planaltoLateral)).toBeCloseTo(mMPTA(marcos), 9)
  })
  it('MPTA degenerado dá NaN', () => {
    expect(mpta({ prox: v(1, 1), dist: v(1, 1) }, v(0, 0), v(1, 0))).toBeNaN()
    expect(mpta(T, v(5, 5), v(5, 5))).toBeNaN()
  })
  const fem: Eixo = { prox: v(300, 0), dist: v(300, 200) }
  const tib: Eixo = { prox: v(300, 250), dist: v(334.7296, 446.9616) }
  it('19: valgo positivo', () => expect(anguloFemorotibial(fem, tib, v(100, 240), v(500, 240))).toBeCloseTo(10, 3))
  it('20: varo negativo', () => expect(anguloFemorotibial(fem, tib, v(500, 240), v(100, 240))).toBeCloseTo(-10, 3))
  it('femorotibial degenerado dá NaN', () => {
    expect(anguloFemorotibial({ prox: v(1, 1), dist: v(1, 1) }, tib, v(100, 240), v(500, 240))).toBeNaN()
  })
  const eixoPerfil: Eixo = { prox: v(200, 100), dist: v(200, 500) }
  it('21: slope posterior', () => {
    expect(slopeTibial({ eixoProx: eixoPerfil.prox, eixoDist: eixoPerfil.dist, planaltoA: v(100, 100), planaltoP: v(300, 117.4977) })).toBeCloseTo(5, 3)
    expect(slopeNoPlanalto(eixoPerfil, v(100, 100), v(300, 117.4977))).toBeCloseTo(5, 3)
  })
  it('22: slope anterior (inversão)', () => {
    expect(slopeNoPlanalto(eixoPerfil, v(100, 100), v(300, 82.5023))).toBeCloseTo(-5, 3)
  })
  it('slope com eixo degenerado dá NaN, sem lançar', () => {
    expect(slopeNoPlanalto({ prox: v(1, 1), dist: v(1, 1) }, v(0, 0), v(1, 1))).toBeNaN()
  })
})

describe('planaltoTibial: fragmento posteromedial e parafusos', () => {
  it('23: altura e ângulo sagital', () => {
    const r = fragmentoPosteromedial(T, v(0, 0), v(100, 0), v(50, 0), v(80, 100), 0.45)
    expect(r.alturaPx).toBeCloseTo(100, 3)
    expect(r.alturaMm).toBeCloseTo(45, 3)
    expect(r.anguloSagital).toBeCloseTo(73.301, 3)
  })
  it('posteromedial degenerado dá NaN', () => {
    const r = fragmentoPosteromedial({ prox: v(1, 1), dist: v(1, 1) }, v(0, 0), v(100, 0), v(50, 0), v(50, 0), 0.45)
    expect(r.alturaPx).toBeNaN()
    expect(r.anguloSagital).toBeNaN()
  })
  it('24: parafuso paralelo à subcondral', () => {
    const r = distanciaSubcondral(v(0, 100), v(400, 100), v(50, 120), v(350, 112), 0.25)
    expect(r.px).toBeCloseTo(12, 3)
    expect(r.mm).toBeCloseTo(3, 3)
    expect(r.cruza).toBe(false)
  })
  it('25: parafuso que cruza a linha', () => {
    const r = distanciaSubcondral(v(0, 100), v(400, 100), v(50, 120), v(350, 90), 0.25)
    expect(r.px).toBe(0)
    expect(r.cruza).toBe(true)
  })
  it('subcondral degenerada dá NaN', () => {
    expect(distanciaSubcondral(v(1, 1), v(1, 1), v(0, 0), v(5, 5), 0.25).px).toBeNaN()
  })
  it('26: ângulo com a interlinha', () => {
    expect(anguloComInterlinha(v(0, 100), v(400, 100), v(50, 120), v(350, 112))).toBeCloseTo(1.528, 3)
  })
  it('ângulo com a interlinha degenerado dá NaN', () => {
    expect(anguloComInterlinha(v(0, 0), v(0, 0), v(50, 120), v(350, 112))).toBeNaN()
  })
  it('27: comprimento até a cortical (função do rádio)', () => {
    const r = comprimentoAteCortical(v(500, 300), v(-1, 0), v(100, 200), v(120, 400), 0.2)!
    expect(r.px).toBeCloseTo(390, 3)
    expect(r.mm).toBeCloseTo(78, 3)
  })
  it('29: degrau e gap (função do rádio)', () => {
    const r = degrauEGap(v(0, 100), v(100, 100), v(50, 100), v(53, 96), 0.5)
    expect(r.degrauMm).toBeCloseTo(2, 3)
    expect(r.gapMm).toBeCloseTo(1.5, 3)
  })
})

describe('planaltoTibial: classificações como critério', () => {
  it('30: duas colunas', () => expect(contarColunasLuo({ lateral: true, medial: false, posterior: true })).toEqual({ colunas: 2, desconhecidos: 0 }))
  it('31: zero colunas e uma dúvida', () => expect(contarColunasLuo({ lateral: false, medial: false, posterior: null })).toEqual({ colunas: 0, desconhecidos: 1 }))
  it('32: SCHATZKER II', () => expect(sugerirSchatzker({ planalto: 'lateral', cunha: true, afundamento: true, blocoPresoDiafise: null })).toEqual(['II']))
  it('33: II ou III', () => expect(sugerirSchatzker({ planalto: 'lateral', cunha: null, afundamento: true, blocoPresoDiafise: null })).toEqual(['II', 'III']))
  it('34: VI', () => expect(sugerirSchatzker({ planalto: 'ambos', cunha: null, afundamento: null, blocoPresoDiafise: false })).toEqual(['VI']))
  it('35: IV', () => expect(sugerirSchatzker({ planalto: 'medial', cunha: null, afundamento: null, blocoPresoDiafise: null })).toEqual(['IV']))
  it('36: sem fratura lateral descrita pede revisão', () => {
    expect(sugerirSchatzker({ planalto: 'lateral', cunha: false, afundamento: false, blocoPresoDiafise: null })).toEqual([])
  })
  it('I, III, V e as dúvidas (escolhas além da especificação)', () => {
    const r = (p: 'lateral' | 'ambos', c: boolean | null, a: boolean | null, b: boolean | null) =>
      sugerirSchatzker({ planalto: p, cunha: c, afundamento: a, blocoPresoDiafise: b })
    expect(r('lateral', true, false, null)).toEqual(['I'])
    expect(r('lateral', false, true, null)).toEqual(['III'])
    expect(r('lateral', true, null, null)).toEqual(['I', 'II'])
    expect(r('lateral', null, null, null)).toEqual(['I', 'II', 'III'])
    expect(r('ambos', null, null, true)).toEqual(['V'])
    expect(r('ambos', null, null, null)).toEqual(['V', 'VI'])
    expect(sugerirSchatzker({ planalto: null, cunha: null, afundamento: null, blocoPresoDiafise: null })).toHaveLength(6)
  })
})

describe('planaltoTibial: referências e invariância', () => {
  it('as referências nunca vêm revisadas e sempre trazem fonte; sem fonte confirmada, valor null', () => {
    for (const r of Object.values(REFERENCIAS_PLANALTO)) {
      expect(r.revisado).toBe(false)
      expect(r.fonte.length).toBeGreaterThan(0)
      if (r.fonte.startsWith('sem fonte confirmada')) {
        expect(r.valor).toBeNull()
        expect(r.faixa).toBeNull()
      }
    }
    expect(REFERENCIAS_PLANALTO.desnivelNormalMm.valor).toBeNull()
  })

  const th = (37 * Math.PI) / 180
  const R = (p: Vec): Vec => ({
    x: p.x * Math.cos(th) - p.y * Math.sin(th) + 250,
    y: p.x * Math.sin(th) + p.y * Math.cos(th) - 80,
  })
  const RE = (e: Eixo): Eixo => ({ prox: R(e.prox), dist: R(e.dist) })

  it('girar e transladar não muda ângulos, distâncias nem sinais', () => {
    expect(afundamento(RE(T), R(v(100, 200)), R(v(500, 200)), R(v(300, 230)), 0.2).mm).toBeCloseTo(6, 9)
    expect(afundamento(RE(T), R(v(0, 0)), R(v(400, 300)), R(v(100, 175)), 0.1).mm).toBeCloseTo(8, 9)
    expect(afundamento(RE(T), R(v(100, 200)), R(v(500, 200)), R(v(300, 190)), 0.2).mm).toBeCloseTo(-2, 9)
    expect(desnivelPlanaltos(RE(T), R(v(150, 210)), R(v(450, 200)), 0.2).mm).toBeCloseTo(2, 9)
    expect(mpta(RE(T), R(v(0, 200)), R(v(173.2051, 100)))).toBeCloseTo(mpta(T, v(0, 200), v(173.2051, 100)), 9)
    const fem: Eixo = { prox: v(300, 0), dist: v(300, 200) }
    const tib: Eixo = { prox: v(300, 250), dist: v(334.7296, 446.9616) }
    expect(anguloFemorotibial(RE(fem), RE(tib), R(v(100, 240)), R(v(500, 240)))).toBeCloseTo(anguloFemorotibial(fem, tib, v(100, 240), v(500, 240)), 9)
    const f = fragmentoPosteromedial(RE(T), R(v(0, 0)), R(v(100, 0)), R(v(50, 0)), R(v(80, 100)), 0.45)
    expect(f.alturaMm).toBeCloseTo(45, 9)
    expect(f.anguloSagital).toBeCloseTo(73.3008, 3)
    expect(alargamentoLateral(R(v(100, 300)), R(v(500, 300)), R(v(520, 305)), R(v(490, 200)), 0.25).mm).toBeCloseTo(7.5, 9)
    expect(distanciaSubcondral(R(v(0, 100)), R(v(400, 100)), R(v(50, 120)), R(v(90, 90)), 0.25).cruza).toBe(true)
  })

  it('espelhar x (trocando medial e lateral) mantém o valor', () => {
    const E = (p: Vec): Vec => ({ x: 600 - p.x, y: p.y })
    expect(alargamentoLateral(E(v(100, 300)), E(v(500, 300)), E(v(520, 305)), E(v(490, 200)), 0.25).mm).toBeCloseTo(7.5, 9)
    expect(desnivelPlanaltos({ prox: E(T.prox), dist: E(T.dist) }, E(v(150, 210)), E(v(450, 200)), 0.2).mm).toBeCloseTo(2, 9)
    const fem: Eixo = { prox: E(v(300, 0)), dist: E(v(300, 200)) }
    const tib: Eixo = { prox: E(v(300, 250)), dist: E(v(334.7296, 446.9616)) }
    expect(anguloFemorotibial(fem, tib, E(v(100, 240)), E(v(500, 240)))).toBeCloseTo(10, 3)
  })
})
