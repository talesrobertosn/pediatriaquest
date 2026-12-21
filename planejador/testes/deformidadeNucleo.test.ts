import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { girarEmTorno } from '../../src/planejador/nucleo/osteotomia'
import {
  ADTA,
  alturaCunhaPorLargura,
  aMPFA,
  anguloPorAltura,
  bissetrizCora,
  compararComReferencia,
  compararNiveis,
  coraOrientado,
  discrepancia,
  discrepanciaComBlocos,
  distanciaAoApice,
  foraDaFaixa,
  inclinacaoInterlinha,
  LDTA,
  mLPFA,
  nivelAoLongoDoEixo,
  obliquidadePelvica,
  PDFA,
  planoObliquo,
  PPTAdoSlope,
  REFERENCIAS_DEFORMIDADE,
  regraDePaley,
  tipoDeCunha,
  translacaoNoNivel,
  translacaoObliqua,
  variacaoComprimentoMembro,
  variacaoComprimentoOsso,
  type Eixo,
} from '../../src/planejador/nucleo/deformidade'

const v = vec

/** Gira e transla um ponto (invariância). */
const T = (p: Vec): Vec => {
  const r = girarEmTorno(p, v(0, 0), 37)
  return v(r.x + 250, r.y - 80)
}
const TE = (e: Eixo): Eixo => ({ prox: T(e.prox), dist: T(e.dist) })

const PROX: Eixo = { prox: v(0, -100), dist: v(0, 0) }
const DISTAL: Eixo = { prox: v(0, 0), dist: v(17.6327, 100) }
const ACA1 = v(50, -4.3744)

describe('deformidade: ângulos que faltam', () => {
  it('1: mLPFA 90', () => expect(mLPFA(v(100, 100), v(100, 500), v(150, 100))).toBeCloseTo(90, 3))
  it('2: mLPFA 75', () => expect(mLPFA(v(100, 100), v(100, 500), v(150, 113.397))).toBeCloseTo(75, 2))
  it('3: aMPFA 90', () => expect(aMPFA(v(100, 200), v(100, 400), v(150, 100), v(100, 100))).toBeCloseTo(90, 3))
  it('4: LDTA 90', () => expect(LDTA(v(100, 100), v(100, 500), v(80, 500), v(120, 500))).toBeCloseTo(90, 3))
  it('5: LDTA 95', () => expect(LDTA(v(100, 100), v(100, 500), v(80, 500), v(120, 503.4995))).toBeCloseTo(95, 2))
  it('6: ADTA 80', () => expect(ADTA(v(100, 100), v(100, 500), v(110, 496.4735), v(90, 500))).toBeCloseTo(80, 2))
  it('7: PDFA 90', () => expect(PDFA(v(100, 100), v(100, 500), v(110, 500), v(90, 500))).toBeCloseTo(90, 3))
  it('8: PPTA a partir do slope', () => expect(PPTAdoSlope(9)).toBe(81))
  it('39: mLPFA com quadril = joelho é NaN', () => expect(mLPFA(v(100, 100), v(100, 100), v(150, 100))).toBeNaN())
  it('entrada não finita é NaN, sem lançar', () => {
    expect(LDTA(v(NaN, 0), v(0, 1), v(0, 0), v(1, 0))).toBeNaN()
    expect(PPTAdoSlope(NaN)).toBeNaN()
  })
})

describe('deformidade: referências', () => {
  it('9: compararComReferencia fora da faixa', () => {
    const r = compararComReferencia(93, { valor: 87, faixa: [85, 90] })
    expect(r.desvioDaMedia).toBeCloseTo(6, 3)
    expect(r.dentro).toBe(false)
  })
  it('10: NaN dá desvio NaN e dentro null', () => {
    const r = compararComReferencia(NaN, { valor: 87, faixa: [85, 90] })
    expect(r.desvioDaMedia).toBeNaN()
    expect(r.dentro).toBeNull()
  })
  it('referência sem média (divergente): desvio NaN, mas faixa ainda vale quando existe', () => {
    expect(compararComReferencia(88, { valor: null, faixa: [85, 90] })).toEqual({ desvioDaMedia: NaN, dentro: true })
    expect(compararComReferencia(88, { valor: null, faixa: null }).dentro).toBeNull()
  })
  it('todas as referências têm fonte e revisado false; divergência tem valor null e faixas', () => {
    for (const [nome, ref] of Object.entries(REFERENCIAS_DEFORMIDADE)) {
      const r = ref as { valor: number | null; faixas?: unknown[]; fonte: string; revisado: boolean }
      expect(r.fonte.length, nome).toBeGreaterThan(3)
      expect(r.revisado, nome).toBe(false)
      if (r.faixas) expect(r.valor, nome).toBeNull()
    }
  })
  it('a divergência do mLDFA (87 x 88) fica como faixas, sem valor único', () => {
    const m = REFERENCIAS_DEFORMIDADE.mLDFA
    expect(m.valor).toBeNull()
    expect(m.faixas.map((f) => f.valor)).toEqual([87, 88, 88])
  })
  it('valores principais da tabela', () => {
    expect(REFERENCIAS_DEFORMIDADE.mLPFA).toMatchObject({ valor: 90, faixa: [85, 95] })
    expect(REFERENCIAS_DEFORMIDADE.MPTA).toMatchObject({ valor: 87, faixa: [85, 90] })
    expect(REFERENCIAS_DEFORMIDADE.PPTA).toMatchObject({ valor: 81, faixa: [77, 84] })
    expect(REFERENCIAS_DEFORMIDADE.NSA.faixas.map((f) => f.valor)).toEqual([130, 135])
  })
  it('foraDaFaixa lista só o que sai de todas as faixas e ignora o que não tem faixa', () => {
    const r = foraDaFaixa({ MPTA: 93, mLPFA: 90, mLDFA: 91, LDTA: 95, aLDFA: 81, PPTA: NaN })
    expect(r.map((x) => x.nome).sort()).toEqual(['LDTA', 'MPTA', 'mLDFA'])
    // 86 está fora da faixa do LDTA (88 a 92) e não há outra faixa: listado; 7,5 no femorotibial cabe em uma faixa: não
    expect(foraDaFaixa({ anguloFemorotibialAnatomico: 7.5 })).toEqual([])
    expect(foraDaFaixa({ anguloFemorotibialAnatomico: 9 })).toHaveLength(1)
    expect(foraDaFaixa({ NSA: 150 })).toHaveLength(1)
  })
})

describe('deformidade: CORA', () => {
  it('11: CORA no cruzamento, sem inversão', () => {
    const r = coraOrientado(PROX, DISTAL)!
    expect(r.ponto.x).toBeCloseTo(0, 3)
    expect(r.ponto.y).toBeCloseTo(0, 3)
    expect(r.magnitudeGraus).toBeCloseTo(10, 3)
    expect(r.invertido).toBe(false)
    expect(r.quaseParalelo).toBe(false)
  })
  it('12: eixo distal invertido dá o mesmo CORA e avisa', () => {
    const r = coraOrientado(PROX, { prox: DISTAL.dist, dist: DISTAL.prox })!
    expect(r.magnitudeGraus).toBeCloseTo(10, 3)
    expect(r.invertido).toBe(true)
    expect(r.ponto.x).toBeCloseTo(0, 3)
  })
  it('13: eixos paralelos e eixo nulo dão null', () => {
    expect(coraOrientado(PROX, { prox: v(10, 0), dist: v(10, 100) })).toBeNull()
    expect(coraOrientado(PROX, { prox: v(5, 5), dist: v(5, 5) })).toBeNull()
  })
  it('eixos quase paralelos avisam (θ < 1°)', () => {
    const r = coraOrientado(PROX, { prox: v(0, 0), dist: v(1, 100) })!
    expect(r.quaseParalelo).toBe(true)
  })
  it('14: bissetriz passa pelo CORA, perpendicular a u + v', () => {
    const b = bissetrizCora(PROX, DISTAL)!
    expect(b.ponto.x).toBeCloseTo(0, 3)
    expect(b.ponto.y).toBeCloseTo(0, 3)
    expect(Math.abs(b.direcao.x)).toBeCloseTo(0.99619, 4)
    expect(Math.abs(b.direcao.y)).toBeCloseTo(0.08716, 4)
    expect(b.direcao.x * b.direcao.y).toBeLessThan(0)
  })
  it('bissetriz com eixo distal invertido é a mesma reta', () => {
    const a = bissetrizCora(PROX, DISTAL)!
    const b = bissetrizCora(PROX, { prox: DISTAL.dist, dist: DISTAL.prox })!
    expect(Math.abs(a.direcao.x * b.direcao.y - a.direcao.y * b.direcao.x)).toBeLessThan(1e-9)
  })
  it('distância ao ápice', () => {
    const r = distanciaAoApice(v(0, 0), v(30, 40), 0.5)
    expect(r.px).toBeCloseTo(50, 6)
    expect(r.mm).toBeCloseTo(25, 6)
    expect(distanciaAoApice(v(0, 0), v(30, 40), NaN).mm).toBeNaN()
  })
})

describe('deformidade: nível, plano e translação', () => {
  it('15: nível ao longo do eixo', () => {
    const r = nivelAoLongoDoEixo(v(50, 300), v(0, 100), v(100, 100), { prox: v(50, 0), dist: v(50, 600) }, 0.5)
    expect(r.px).toBeCloseTo(200, 3)
    expect(r.mm).toBeCloseTo(100, 3)
  })
  it('nível proximal à linha é negativo; eixo paralelo à linha é NaN', () => {
    expect(nivelAoLongoDoEixo(v(50, 50), v(0, 100), v(100, 100), { prox: v(50, 0), dist: v(50, 600) }, 1).px).toBeCloseTo(-50, 6)
    expect(nivelAoLongoDoEixo(v(50, 50), v(0, 100), v(0, 200), { prox: v(50, 0), dist: v(50, 600) }, 1).px).toBeNaN()
  })
  it('16: níveis 65 e 66 com tolerância 2', () => {
    const r = compararNiveis(65, 66, 2)
    expect(r.diferencaMm).toBeCloseTo(1, 6)
    expect(r.mesmoNivel).toBe(true)
    expect(compararNiveis(65, 70, 2).mesmoNivel).toBe(false)
    expect(compararNiveis(NaN, 70, 2).mesmoNivel).toBeNull()
  })
  it('17: plano oblíquo 6 e 17', () => {
    const r = planoObliquo(6, 17)
    expect(r.magnitudeGraus).toBeCloseTo(17.916, 2)
    expect(r.direcaoGraus).toBeCloseTo(71.028, 2)
  })
  it('18 e 19: casos de um plano só e zero', () => {
    expect(planoObliquo(10, 0)).toEqual({ magnitudeGraus: expect.closeTo(10, 6), direcaoGraus: 0 })
    expect(planoObliquo(0, 0)).toEqual({ magnitudeGraus: 0, direcaoGraus: 0 })
  })
  it('plano oblíquo com ângulo ≥ 90 ou NaN é NaN', () => {
    expect(planoObliquo(90, 5).magnitudeGraus).toBeNaN()
    expect(planoObliquo(5, NaN).direcaoGraus).toBeNaN()
  })
  it('20: translação no nível', () => {
    const r = translacaoNoNivel({ prox: v(100, 0), dist: v(100, 300) }, { prox: v(110, 300), dist: v(110, 600) }, v(110, 300), 0.5)
    expect(r.px).toBeCloseTo(10, 3)
    expect(r.mm).toBeCloseTo(5, 3)
    const neg = translacaoNoNivel({ prox: v(100, 0), dist: v(100, 300) }, { prox: v(90, 300), dist: v(90, 600) }, v(90, 300), 0.5)
    expect(neg.px).toBeCloseTo(-10, 3)
  })
  it('translação com eixo nulo é NaN', () => {
    expect(translacaoNoNivel({ prox: v(0, 0), dist: v(0, 0) }, DISTAL, v(0, 0), 1).px).toBeNaN()
  })
  it('21: translação oblíqua 3-4-5', () => expect(translacaoObliqua(3, 4)).toBeCloseTo(5, 6))
})

describe('deformidade: regras de Paley', () => {
  it('22: ACA na bissetriz e corte pelo ACA = regra 1', () => {
    const r = regraDePaley(PROX, DISTAL, ACA1, v(-50, 4.3744), v(50, -4.3744), 1)!
    expect(r.regra).toBe(1)
  })
  it('23: ACA na bissetriz e corte em outro nível = regra 2', () => {
    const r = regraDePaley(PROX, DISTAL, ACA1, v(-50, 60), v(50, 60), 1)!
    expect(r.regra).toBe(2)
  })
  it('24: ACA fora da bissetriz = regra 3', () => {
    const r = regraDePaley(PROX, DISTAL, v(0, 60), v(-50, 60), v(50, 60), 1)!
    expect(r.regra).toBe(3)
    expect(r.distAcaBissetrizPx).toBeCloseTo(59.772, 2)
  })
  it('entrada degenerada: null', () => {
    expect(regraDePaley(PROX, { prox: v(10, 0), dist: v(10, 100) }, ACA1, v(0, 0), v(1, 0), 1)).toBeNull()
    expect(regraDePaley(PROX, DISTAL, ACA1, v(1, 1), v(1, 1), 1)).toBeNull()
    expect(regraDePaley(PROX, DISTAL, ACA1, v(0, 0), v(1, 0), -1)).toBeNull()
  })
})

describe('deformidade: cunha', () => {
  it('25: abertura', () => expect(tipoDeCunha(v(50, 0), v(0, 0), v(0, 100), 10)).toBe('abertura'))
  it('26: fechamento', () => expect(tipoDeCunha(v(50, 0), v(0, 0), v(0, 100), -10)).toBe('fechamento'))
  it('27: neutra', () => expect(tipoDeCunha(v(50, 0), v(0, 0), v(0, 100), 0)).toBe('neutra'))
  it('refDistal do outro lado inverte o tipo; sobre a linha do corte ou corte nulo é null', () => {
    expect(tipoDeCunha(v(50, 0), v(0, 0), v(0, -100), 10)).toBe('fechamento')
    expect(tipoDeCunha(v(50, 0), v(0, 0), v(80, 0), 10)).toBeNull()
    expect(tipoDeCunha(v(0, 0), v(0, 0), v(0, 100), 10)).toBeNull()
  })
  it('28: altura por largura 57 mm e 10°', () => {
    const r = alturaCunhaPorLargura(57, 10)
    expect(r.cordaMm).toBeCloseTo(9.936, 3)
    expect(r.tangenteMm).toBeCloseTo(10.051, 3)
    expect(r.fator002Mm).toBeCloseTo(11.4, 3)
    expect(r.umPorGrauMm).toBeCloseTo(10, 3)
  })
  it('29: altura por largura 40 mm e 10°', () => {
    const r = alturaCunhaPorLargura(40, 10)
    expect(r.tangenteMm).toBeCloseTo(7.053, 3)
    expect(r.fator002Mm).toBeCloseTo(8.0, 3)
  })
  it('altura por largura negativa é NaN', () => expect(alturaCunhaPorLargura(-1, 10).cordaMm).toBeNaN())
  it('30: ângulo por altura', () => expect(anguloPorAltura(10, 57)).toBeCloseTo(10.065, 2))
  it('31: altura maior que 2L é NaN', () => {
    expect(anguloPorAltura(200, 57)).toBeNaN()
    expect(anguloPorAltura(10, 0)).toBeNaN()
  })
})

describe('deformidade: comprimento', () => {
  const eixo: Eixo = { prox: v(0, -100), dist: v(0, 100) }
  it('32: variação do osso com ACA na cortical', () => {
    const r = variacaoComprimentoOsso(v(25, 0), v(0, 0), 10, eixo, 1)
    expect(r.px).toBeCloseTo(4.341, 3)
    expect(r.mm).toBeCloseTo(4.341, 3)
  })
  it('33: centro = ACA, cunha neutra, variação zero', () => {
    expect(variacaoComprimentoOsso(v(0, 0), v(0, 0), 10, eixo, 1).px).toBeCloseTo(0, 9)
  })
  it('eixo nulo é NaN', () => {
    expect(variacaoComprimentoOsso(v(25, 0), v(0, 0), 10, { prox: v(1, 1), dist: v(1, 1) }, 1).px).toBeNaN()
  })
  it('34: variação do membro', () => {
    const novo = girarEmTorno(v(0, 1000), v(30, 500), 5)
    expect(novo.x).toBeCloseTo(-43.4637, 3)
    expect(variacaoComprimentoMembro(v(0, 0), v(0, 1000), novo, 1).mm).toBeCloseTo(-3.569, 2)
  })
  it('35: interlinha perpendicular ao eixo = 0', () => {
    expect(inclinacaoInterlinha(v(0, 500), v(100, 500), v(50, 0), v(50, 1000))).toBeCloseTo(0, 6)
  })
  it('interlinha inclinada 10° dá 10', () => {
    const lat = girarEmTorno(v(100, 500), v(0, 500), 10)
    expect(inclinacaoInterlinha(v(0, 500), lat, v(50, 0), v(50, 1000))).toBeCloseTo(10, 6)
  })
  it('interlinha com pontos coincidentes é NaN', () => {
    expect(inclinacaoInterlinha(v(0, 500), v(0, 500), v(50, 0), v(50, 1000))).toBeNaN()
  })
})

describe('deformidade: discrepância', () => {
  const D = { quadril: v(100, 100), joelho: v(100, 550), tornozelo: v(100, 950) }
  const E = { quadril: v(300, 100), joelho: v(300, 540), tornozelo: v(300, 930) }
  it('36: D − E, membro esquerdo mais curto', () => {
    const r = discrepancia(D, E, 1)
    expect(r.femurMm).toBeCloseTo(10, 3)
    expect(r.tibiaMm).toBeCloseTo(10, 3)
    expect(r.totalMm).toBeCloseTo(20, 3)
    expect(r.maisCurto).toBe('E')
    expect(discrepancia(E, D, 1).maisCurto).toBe('D')
    expect(discrepancia(D, D, 1).maisCurto).toBe('iguais')
  })
  it('sem calibração: mm NaN, maisCurto continua pelo px', () => {
    const r = discrepancia(D, E, NaN)
    expect(r.totalMm).toBeNaN()
    expect(r.maisCurto).toBe('E')
  })
  it('37: obliquidade pélvica', () => {
    const r = obliquidadePelvica(v(100, 100), v(300, 112), v(0, 1000), v(400, 1000), v(200, 0), 0.5)
    expect(r.mm).toBeCloseTo(6, 3)
    expect(r.maisBaixo).toBe('E')
  })
  it('obliquidade com a horizontal desenhada ao contrário dá o mesmo lado', () => {
    const r = obliquidadePelvica(v(100, 100), v(300, 112), v(400, 1000), v(0, 1000), v(200, 0), 0.5)
    expect(r.maisBaixo).toBe('E')
  })
  it('obliquidade com referência degenerada: NaN e null', () => {
    const r = obliquidadePelvica(v(100, 100), v(300, 112), v(0, 1000), v(0, 1000), v(200, 0), 0.5)
    expect(r.mm).toBeNaN()
    expect(r.maisBaixo).toBeNull()
  })
  it('38: com blocos', () => expect(discrepanciaComBlocos(10, 6)).toBe(16))
})

describe('deformidade: invariância a rotação e translação', () => {
  it('casos 1, 11, 22 e 36', () => {
    expect(mLPFA(T(v(100, 100)), T(v(100, 500)), T(v(150, 100)))).toBeCloseTo(90, 9)
    const c = coraOrientado(TE(PROX), TE(DISTAL))!
    const c0 = coraOrientado(PROX, DISTAL)!
    expect(c.magnitudeGraus).toBeCloseTo(c0.magnitudeGraus, 9)
    expect(c.ponto.x).toBeCloseTo(T(c0.ponto).x, 6)
    expect(c.ponto.y).toBeCloseTo(T(c0.ponto).y, 6)
    const r = regraDePaley(TE(PROX), TE(DISTAL), T(ACA1), T(v(-50, 4.3744)), T(v(50, -4.3744)), 1)!
    expect(r.regra).toBe(1)
    const r3 = regraDePaley(TE(PROX), TE(DISTAL), T(v(0, 60)), T(v(-50, 60)), T(v(50, 60)), 1)!
    expect(r3.regra).toBe(3)
    expect(r3.distAcaBissetrizPx).toBeCloseTo(59.772, 2)
    const D = { quadril: T(v(100, 100)), joelho: T(v(100, 550)), tornozelo: T(v(100, 950)) }
    const E = { quadril: T(v(300, 100)), joelho: T(v(300, 540)), tornozelo: T(v(300, 930)) }
    const d = discrepancia(D, E, 1)
    expect(d.totalMm).toBeCloseTo(20, 6)
    expect(d.maisCurto).toBe('E')
  })
  it('translação no nível, nível e comprimento também são invariantes', () => {
    const t0 = translacaoNoNivel({ prox: v(100, 0), dist: v(100, 300) }, { prox: v(110, 300), dist: v(110, 600) }, v(110, 300), 0.5)
    const t1 = translacaoNoNivel(
      TE({ prox: v(100, 0), dist: v(100, 300) }),
      TE({ prox: v(110, 300), dist: v(110, 600) }),
      T(v(110, 300)),
      0.5,
    )
    expect(t1.px).toBeCloseTo(t0.px, 6)
    const n = nivelAoLongoDoEixo(T(v(50, 300)), T(v(0, 100)), T(v(100, 100)), TE({ prox: v(50, 0), dist: v(50, 600) }), 0.5)
    expect(n.mm).toBeCloseTo(100, 6)
    const l = variacaoComprimentoOsso(T(v(25, 0)), T(v(0, 0)), 10, TE({ prox: v(0, -100), dist: v(0, 100) }), 1)
    expect(l.px).toBeCloseTo(4.341, 3)
    expect(tipoDeCunha(T(v(50, 0)), T(v(0, 0)), T(v(0, 100)), 10)).toBe('abertura')
  })
  it('espelhar em x não muda os ângulos articulares', () => {
    const e = (p: Vec) => v(-p.x, p.y)
    expect(mLPFA(e(v(100, 100)), e(v(100, 500)), e(v(150, 113.397)))).toBeCloseTo(75, 2)
    expect(LDTA(e(v(100, 100)), e(v(100, 500)), e(v(80, 500)), e(v(120, 503.4995)))).toBeCloseTo(95, 2)
  })
})
