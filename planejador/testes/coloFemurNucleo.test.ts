import { describe, expect, it } from 'vitest'
import { girar, radianos, vec, type Vec } from '../../src/planejador/nucleo/geometria'
import {
  anguloPauwels,
  avaliarCanulados,
  grupoPauwels,
  indiceGardenAp,
  indiceGardenPerfil,
  offsetFemoral,
  REFERENCIAS_COLO_FEMUR,
  tiltPosteriorPalm,
} from '../../src/planejador/nucleo/coloFemur'

const v = vec
const R3 = Math.sqrt(3)
const CABECA = [v(25, 0), v(0, 25), v(-25, 0), v(0, -25)]
const CORTES = [
  { anterior: v(20, 40), posterior: v(0, 40) },
  { anterior: v(20, 50), posterior: v(0, 50) },
  { anterior: v(20, 60), posterior: v(0, 60) },
]

describe('coloFemur: índice de Garden', () => {
  it('1: AP', () => {
    expect(indiceGardenAp(v(0, 0), v(34.202, -93.969), v(0, 0), v(0, 100))).toBeCloseTo(160, 2)
    expect(indiceGardenAp(v(0, 0), v(0, -100), v(0, 0), v(0, 100))).toBeCloseTo(180, 2)
  })
  it('2: perfil', () => {
    expect(indiceGardenPerfil(v(0, 0), v(0, -10), v(0, -20), v(3.473, -39.696))).toBeCloseTo(170, 2)
    expect(indiceGardenPerfil(v(0, 0), v(0, -10), v(0, -20), v(0, -40))).toBeCloseTo(180, 2)
  })
})

describe('coloFemur: Pauwels', () => {
  it('3: perpendicular à diáfise', () => {
    const a = anguloPauwels(v(0, 0), v(1, -R3), v(0, 0), v(0, 100), 'perpendicularDiafise')
    expect(a).toBeCloseTo(60, 2)
    expect(grupoPauwels(a)).toBe('III')
    expect(anguloPauwels(v(0, 0), v(R3, -1), v(0, 0), v(0, 100), 'perpendicularDiafise')).toBeCloseTo(30, 2)
  })
  it('4: diáfise inclinada 10 graus, convenções diferentes', () => {
    expect(anguloPauwels(v(0, 0), v(0.5, -0.866), v(0, 0), v(17.633, 100), 'perpendicularDiafise')).toBeCloseTo(50, 1)
    expect(anguloPauwels(v(0, 0), v(0.5, -0.866), v(0, 0), v(100, 0), 'horizontal')).toBeCloseTo(60, 1)
  })
  it('5: grupos (limites provisórios)', () => {
    expect(grupoPauwels(29.9)).toBe('I')
    expect(grupoPauwels(50)).toBe('II')
    expect(grupoPauwels(50.1)).toBe('III')
    expect(grupoPauwels(Number.NaN)).toBeNull()
  })
})

describe('coloFemur: tilt posterior de Palm', () => {
  it('6: tilt positivo, negativo e zero', () => {
    const r = tiltPosteriorPalm(CABECA, CORTES)!
    expect(r.centro.x).toBeCloseTo(0, 3)
    expect(r.centro.y).toBeCloseTo(0, 3)
    expect(r.raio).toBeCloseTo(25, 3)
    expect(r.pontoMcl.x).toBeCloseTo(10, 3)
    expect(r.pontoMcl.y).toBeCloseTo(22.913, 2)
    expect(r.tiltGraus).toBeCloseTo(23.58, 2)
    const inv = tiltPosteriorPalm(CABECA, CORTES.map((c) => ({ anterior: c.posterior, posterior: c.anterior })))!
    expect(inv.tiltGraus).toBeCloseTo(-23.58, 2)
    const zero = tiltPosteriorPalm(CABECA, CORTES.map((c) => ({ anterior: v(10, c.anterior.y), posterior: v(-10, c.anterior.y) })))!
    expect(zero.tiltGraus).toBeCloseTo(0, 2)
  })
  it('9a: bordas dão null', () => {
    expect(tiltPosteriorPalm([v(25, 0), v(0, 25)], CORTES)).toBeNull()
    expect(tiltPosteriorPalm(CABECA, [CORTES[0]])).toBeNull()
    expect(tiltPosteriorPalm([v(0, 0), v(1, 1), v(2, 2)], CORTES)).toBeNull()
    // MCL fora do círculo
    const longe = CORTES.map((c) => ({ anterior: v(c.anterior.x + 100, c.anterior.y), posterior: v(c.posterior.x + 100, c.posterior.y) }))
    expect(tiltPosteriorPalm(CABECA, longe)).toBeNull()
    // pontos médios todos coincidentes
    expect(tiltPosteriorPalm(CABECA, [CORTES[0], CORTES[0]])).toBeNull()
  })
})

describe('coloFemur: parafusos canulados', () => {
  const s1 = { entrada: v(0, 0), ponta: v(100, 0) }
  const s2 = { entrada: v(0, 20), ponta: v(100, 20) }
  const s3 = { entrada: v(0, 10), ponta: v(100, 12) }
  const e = {
    parafusos: [s1, s2, s3],
    mmPorPx: 0.5,
    diametroMm: 7,
    corticalRef: [v(0, 30), v(100, 30)] as [Vec, Vec],
    indiceReferencia: 1,
    cabeca: { centro: v(120, 10), raio: 30 },
    diafAlta: v(0, -100),
    diafBaixa: v(0, 100),
    trocanterMenor: v(-20, 15),
  }
  it('7: paralelismo, cortical, espaçamento, ponta e entrada', () => {
    const r = avaliarCanulados(e)
    expect(r.paralelismoMaxGraus).toBeCloseTo(1.146, 3)
    expect(r.eixoCorticalMm!).toBeCloseTo(5, 2)
    expect(r.bordaCorticalMm!).toBeCloseTo(1.5, 2)
    expect(r.espacamentoMm).toHaveLength(3)
    expect(r.espacamentoMm[0]).toBeCloseTo(10, 2)
    expect(r.pontaSubcondralMm![0]).toBeCloseTo(3.82, 2)
    expect(r.entradaAbaixoTrocanterMenorMm!).toBeCloseTo(2.5, 2)
  })
  it('7b: campos opcionais só saem com os dados', () => {
    const r = avaliarCanulados({ parafusos: [s1, s2], mmPorPx: 0.5 })
    expect(r.eixoCorticalMm).toBeUndefined()
    expect(r.bordaCorticalMm).toBeUndefined()
    expect(r.pontaSubcondralMm).toBeUndefined()
    expect(r.entradaAbaixoTrocanterMenorMm).toBeUndefined()
    expect(r.paralelismoMaxGraus).toBeCloseTo(0, 6)
  })
  it('9c: parafuso de comprimento zero dá NaN sem lançar', () => {
    const r = avaliarCanulados({ parafusos: [s1, { entrada: v(5, 5), ponta: v(5, 5) }], mmPorPx: 0.5 })
    expect(r.paralelismoMaxGraus).toBeNaN()
    expect(r.espacamentoMm[0]).toBeNaN()
  })
})

describe('coloFemur: offset femoral', () => {
  it('8: módulo 40 mm e sinal oposto no lado espelhado', () => {
    const a = offsetFemoral(v(-80, 0), v(0, -100), v(0, 100), 0.5)
    const b = offsetFemoral(v(80, 0), v(0, -100), v(0, 100), 0.5)
    expect(Math.abs(a)).toBeCloseTo(40, 2)
    expect(Math.abs(b)).toBeCloseTo(40, 2)
    expect(Math.sign(a)).toBe(-Math.sign(b))
  })
  it('9b: eixo degenerado dá NaN', () => expect(offsetFemoral(v(1, 1), v(2, 2), v(2, 2), 0.5)).toBeNaN())
})

describe('coloFemur: bordas e degenerados', () => {
  it('ângulos com vetor nulo dão NaN', () => {
    expect(indiceGardenAp(v(0, 0), v(0, 0), v(0, 0), v(0, 1))).toBeNaN()
    expect(indiceGardenPerfil(v(1, 1), v(1, 1), v(0, 0), v(0, 1))).toBeNaN()
    expect(anguloPauwels(v(1, 1), v(1, 1), v(0, 0), v(0, 1), 'horizontal')).toBeNaN()
  })
})

describe('coloFemur: invariância a rotação e translação', () => {
  const t = (p: Vec): Vec => {
    const g = girar(p, radianos(-52))
    return v(g.x - 77, g.y + 310)
  }
  it('as medidas não mudam quando todos os pontos são girados e deslocados', () => {
    expect(indiceGardenAp(t(v(0, 0)), t(v(34.202, -93.969)), t(v(0, 0)), t(v(0, 100)))).toBeCloseTo(160, 2)
    expect(indiceGardenPerfil(t(v(0, 0)), t(v(0, -10)), t(v(0, -20)), t(v(3.473, -39.696)))).toBeCloseTo(170, 2)
    expect(anguloPauwels(t(v(0, 0)), t(v(1, -R3)), t(v(0, 0)), t(v(0, 100)), 'perpendicularDiafise')).toBeCloseTo(60, 3)
    const r = tiltPosteriorPalm(
      CABECA.map(t),
      CORTES.map((c) => ({ anterior: t(c.anterior), posterior: t(c.posterior) })),
    )!
    expect(r.tiltGraus).toBeCloseTo(23.58, 2)
    expect(r.raio).toBeCloseTo(25, 3)
    const s = avaliarCanulados({
      parafusos: [
        { entrada: t(v(0, 0)), ponta: t(v(100, 0)) },
        { entrada: t(v(0, 20)), ponta: t(v(100, 20)) },
        { entrada: t(v(0, 10)), ponta: t(v(100, 12)) },
      ],
      mmPorPx: 0.5,
      diametroMm: 7,
      corticalRef: [t(v(0, 30)), t(v(100, 30))],
      indiceReferencia: 1,
      cabeca: { centro: t(v(120, 10)), raio: 30 },
      diafAlta: t(v(0, -100)),
      diafBaixa: t(v(0, 100)),
      trocanterMenor: t(v(-20, 15)),
    })
    expect(s.paralelismoMaxGraus).toBeCloseTo(1.146, 3)
    expect(s.eixoCorticalMm!).toBeCloseTo(5, 3)
    expect(s.espacamentoMm[0]).toBeCloseTo(10, 3)
    expect(s.pontaSubcondralMm![0]).toBeCloseTo(3.82, 2)
    expect(s.entradaAbaixoTrocanterMenorMm!).toBeCloseTo(2.5, 3)
    expect(Math.abs(offsetFemoral(t(v(-80, 0)), t(v(0, -100)), t(v(0, 100)), 0.5))).toBeCloseTo(40, 3)
  })
})

describe('coloFemur: referências', () => {
  it('todas têm fonte e revisado false', () => {
    for (const r of Object.values(REFERENCIAS_COLO_FEMUR)) {
      expect(r.fonte.length).toBeGreaterThan(10)
      expect(r.revisado).toBe(false)
    }
  })
})
