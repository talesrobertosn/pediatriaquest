import { describe, expect, it } from 'vitest'
import { girar, radianos, vec, type Vec } from '../../src/planejador/nucleo/geometria'
import {
  anguloColoDiafise,
  anguloParafusoDiafise,
  apiceCalcar,
  apiceDaCabeca,
  calTad,
  comprimentoMm,
  deslocamentoEntrada,
  distanciaPontaApice,
  distanciaPontaCortical,
  espessuraParedeLateral,
  fatorPeloDiametro,
  razaoParker,
  REFERENCIAS_FEMUR_PROXIMAL,
  type IncidenciaTad,
} from '../../src/planejador/nucleo/femurProximal'

const v = vec

const AP: IncidenciaTad = { ponta: v(200, 300), apice: v(230, 300), bordaParafusoA: v(180, 290), bordaParafusoB: v(180, 310) }
const PERFIL: IncidenciaTad = { ponta: v(500, 300), apice: v(500, 284), bordaParafusoA: v(480, 292), bordaParafusoB: v(496, 292) }

describe('femurProximal: ápice, fator e TAD', () => {
  it('1: ápice da cabeça', () => {
    const a = apiceDaCabeca(v(0, 0), 50, v(-60, 80))
    expect(a.x).toBeCloseTo(30, 2)
    expect(a.y).toBeCloseTo(-40, 2)
  })
  it('2: fator pelo diâmetro', () => expect(fatorPeloDiametro(v(180, 290), v(180, 310), 10)).toBeCloseTo(0.5, 2))
  it('3: TAD com correção pelo parafuso', () => {
    const r = distanciaPontaApice(AP, PERFIL, 10)
    expect(r.apMm).toBeCloseTo(15, 2)
    expect(r.perfilMm).toBeCloseTo(10, 2)
    expect(r.tadMm).toBeCloseTo(25, 2)
    expect(r.fatorAp).toBeCloseTo(0.5, 2)
    expect(r.fatorPerfil).toBeCloseTo(0.625, 3)
  })
  it('3b: sem correção (escala da esfera 0,5 nas duas) dá 23 mm, por isso a correção importa', () => {
    const semCorrecao = (30 + 16) * 0.5
    expect(semCorrecao).toBeCloseTo(23, 2)
    expect(distanciaPontaApice(AP, PERFIL, 10).tadMm).not.toBeCloseTo(semCorrecao, 0)
  })
})

describe('femurProximal: Cal-TAD', () => {
  it('4: ápice do calcar pela paralela ao colo', () => {
    const p = apiceCalcar(v(0, 0), 50, v(1, 0), v(-40, 30))
    expect(p).not.toBeNull()
    expect(p!.x).toBeCloseTo(40, 2)
    expect(p!.y).toBeCloseTo(30, 2)
  })
  it('4b: paralela que não toca o círculo dá null', () => {
    expect(apiceCalcar(v(0, 0), 50, v(1, 0), v(-40, 60))).toBeNull()
  })
  it('5: Cal-TAD e TAD do mesmo parafuso', () => {
    const r = calTad(v(10, 0), v(40, 30), v(180, 290), v(180, 310), PERFIL, 10)
    expect(r.apMm).toBeCloseTo(21.21, 2)
    expect(r.calTadMm).toBeCloseTo(31.21, 2)
    const tad = distanciaPontaApice({ ...AP, ponta: v(10, 0), apice: v(50, 0) }, PERFIL, 10)
    expect(tad.tadMm).toBeCloseTo(30, 2)
  })
})

describe('femurProximal: Parker e ângulos', () => {
  it('6: Parker', () => {
    expect(razaoParker(v(5, 60), v(0, 100), v(0, 0))).toBeCloseTo(40, 2)
    expect(razaoParker(v(7, 100), v(0, 100), v(0, 0))).toBeCloseTo(0, 2)
    expect(razaoParker(v(-3, 0), v(0, 100), v(0, 0))).toBeCloseTo(100, 2)
  })
  it('7: colo-diáfise e diferença para o contralateral', () => {
    const fr = anguloColoDiafise(v(0, 0), v(100, 100), v(0, 0), v(0, 100))
    const sao = anguloColoDiafise(v(0, 0), v(Math.sqrt(3) * 100, 100), v(0, 0), v(0, 100))
    expect(fr).toBeCloseTo(135, 2)
    expect(sao).toBeCloseTo(120, 2)
    expect(fr - sao).toBeCloseTo(15, 2)
  })
  it('9: parafuso e diáfise', () => {
    expect(anguloParafusoDiafise(v(0, 0), v(100, -100), v(0, -50), v(0, 50))).toBeCloseTo(135, 2)
  })
})

describe('femurProximal: parede lateral (Hsu)', () => {
  const base = { tuberculoInominado: v(0, -60), diafAlta: v(0, -100), diafBaixa: v(0, 100), centroCabeca: v(100, -150), mmPorPx: 0.5 }
  it('8a: traço 1', () => {
    const r = espessuraParedeLateral({ ...base, tracoA: v(20, -60), tracoB: v(60, -20) })
    expect(r.referencia.x).toBeCloseTo(0, 2)
    expect(r.referencia.y).toBeCloseTo(0, 2)
    expect(r.intersecao!.x).toBeCloseTo(40, 2)
    expect(r.intersecao!.y).toBeCloseTo(-40, 2)
    expect(r.espessuraMm!).toBeCloseTo(28.28, 2)
  })
  it('8b: traço 2', () => {
    const r = espessuraParedeLateral({ ...base, tracoA: v(10, -30), tracoB: v(30, -10) })
    expect(r.intersecao!.x).toBeCloseTo(20, 2)
    expect(r.espessuraMm!).toBeCloseTo(14.14, 2)
  })
  it('8c: traço que a semirreta não encontra (a reta infinita encontraria) dá null', () => {
    const r = espessuraParedeLateral({ ...base, tracoA: v(100, -10), tracoB: v(120, -10) })
    expect(r.intersecao).toBeNull()
    expect(r.espessuraMm).toBeNull()
  })
  it('8d: lado espelhado', () => {
    const r = espessuraParedeLateral({ ...base, centroCabeca: v(-100, -150), tracoA: v(-20, -60), tracoB: v(-60, -20) })
    expect(r.espessuraMm!).toBeCloseTo(28.28, 2)
  })
  it('8e: distância de referência e ângulo configuráveis', () => {
    const r = espessuraParedeLateral({ ...base, tracoA: v(20, -60), tracoB: v(60, -20), distanciaRefMm: 30, anguloGraus: 135 })
    expect(r.espessuraMm!).toBeCloseTo(28.28, 2)
  })
})

describe('femurProximal: comprimento, entrada e cortical', () => {
  it('10: comprimento', () => expect(comprimentoMm(v(0, 0), v(60, -80), 0.5)).toBeCloseTo(50, 2))
  it('11: deslocamento da entrada, positivo medial', () => {
    expect(deslocamentoEntrada(v(100, 50), v(92, 52), v(100, 0), v(100, 300), v(200, 0), 0.5)).toBeCloseTo(-4, 2)
    expect(deslocamentoEntrada(v(100, 50), v(92, 52), v(100, 0), v(100, 300), v(0, 0), 0.5)).toBeCloseTo(4, 2)
  })
  it('12: ponta à cortical anterior', () => {
    expect(distanciaPontaCortical(v(10, 0), v(30, -50), v(30, 50), 0.5)).toBeCloseTo(10, 2)
  })
})

describe('femurProximal: bordas degeneradas', () => {
  it('13: pontos coincidentes dão NaN e não lançam', () => {
    expect(fatorPeloDiametro(v(1, 1), v(1, 1), 10)).toBeNaN()
    expect(fatorPeloDiametro(v(0, 0), v(0, 10), 0)).toBeNaN()
    expect(distanciaPontaApice({ ...AP, bordaParafusoB: AP.bordaParafusoA }, PERFIL, 10).tadMm).toBeNaN()
    expect(razaoParker(v(1, 1), v(2, 2), v(2, 2))).toBeNaN()
    expect(anguloColoDiafise(v(0, 0), v(1, 1), v(5, 5), v(5, 5))).toBeNaN()
    expect(anguloParafusoDiafise(v(0, 0), v(0, 0), v(0, 0), v(0, 1))).toBeNaN()
    expect(deslocamentoEntrada(v(0, 0), v(1, 1), v(5, 5), v(5, 5), v(9, 9), 0.5)).toBeNaN()
    expect(distanciaPontaCortical(v(0, 0), v(1, 1), v(1, 1), 0.5)).toBeNaN()
    expect(apiceDaCabeca(v(3, 3), 10, v(3, 3)).x).toBeNaN()
    expect(apiceCalcar(v(0, 0), 50, v(0, 0), v(1, 1))).toBeNull()
    const r = espessuraParedeLateral({ tuberculoInominado: v(0, 0), diafAlta: v(1, 1), diafBaixa: v(1, 1), centroCabeca: v(9, 9), tracoA: v(0, 0), tracoB: v(1, 0), mmPorPx: 0.5 })
    expect(r.espessuraMm).toBeNull()
  })
})

describe('femurProximal: invariância a rotação e translação', () => {
  const mover = (p: Vec): Vec => {
    const g = girar(p, radianos(37))
    return v(g.x + 123, g.y - 45)
  }
  it('as medidas não mudam quando todos os pontos são girados e deslocados', () => {
    const t = mover
    expect(anguloColoDiafise(t(v(0, 0)), t(v(100, 100)), t(v(0, 0)), t(v(0, 100)))).toBeCloseTo(135, 3)
    expect(razaoParker(t(v(5, 60)), t(v(0, 100)), t(v(0, 0)))).toBeCloseTo(40, 3)
    expect(anguloParafusoDiafise(t(v(0, 0)), t(v(100, -100)), t(v(0, -50)), t(v(0, 50)))).toBeCloseTo(135, 3)
    expect(comprimentoMm(t(v(0, 0)), t(v(60, -80)), 0.5)).toBeCloseTo(50, 3)
    expect(distanciaPontaCortical(t(v(10, 0)), t(v(30, -50)), t(v(30, 50)), 0.5)).toBeCloseTo(10, 3)
    expect(deslocamentoEntrada(t(v(100, 50)), t(v(92, 52)), t(v(100, 0)), t(v(100, 300)), t(v(200, 0)), 0.5)).toBeCloseTo(-4, 3)
    const tad = distanciaPontaApice(
      { ponta: t(AP.ponta), apice: t(AP.apice), bordaParafusoA: t(AP.bordaParafusoA), bordaParafusoB: t(AP.bordaParafusoB) },
      { ponta: t(PERFIL.ponta), apice: t(PERFIL.apice), bordaParafusoA: t(PERFIL.bordaParafusoA), bordaParafusoB: t(PERFIL.bordaParafusoB) },
      10,
    )
    expect(tad.tadMm).toBeCloseTo(25, 3)
    const w = espessuraParedeLateral({
      tuberculoInominado: t(v(0, -60)), diafAlta: t(v(0, -100)), diafBaixa: t(v(0, 100)), centroCabeca: t(v(100, -150)),
      tracoA: t(v(20, -60)), tracoB: t(v(60, -20)), mmPorPx: 0.5,
    })
    expect(w.espessuraMm!).toBeCloseTo(28.28, 2)
    const c = apiceCalcar(t(v(0, 0)), 50, girar(v(1, 0), radianos(37)), t(v(-40, 30)))
    const esperado = t(v(40, 30))
    expect(c!.x).toBeCloseTo(esperado.x, 3)
    expect(c!.y).toBeCloseTo(esperado.y, 3)
  })
})

describe('femurProximal: referências', () => {
  it('todas têm fonte e revisado false', () => {
    for (const r of Object.values(REFERENCIAS_FEMUR_PROXIMAL)) {
      expect(r.fonte.length).toBeGreaterThan(10)
      expect(r.revisado).toBe(false)
    }
  })
})
