import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { comprimentoAteCortical, degrauEGap } from '../../src/planejador/nucleo/radioDistal'
import { anguloUmeroUlnar, linhaUmeralAnterior } from '../../src/planejador/nucleo/supracondiliana'
import {
  anguloUmeroTroclear,
  diferencaNivelPlacas,
  divergenciaColuna,
  inclinacaoAnteriorCapitulo,
  quadradoDeMuller,
  REFERENCIAS_UMERO_DISTAL,
  segmentoCruzaPoligono,
  type Eixo,
} from '../../src/planejador/nucleo/umeroDistal'

const v = vec
const H: Eixo = { prox: v(100, 0), dist: v(100, 400) }
const FOSSA: Vec[] = [v(90, 380), v(110, 380), v(110, 400), v(90, 400)]

describe('umeroDistal: ângulo úmero-troclear', () => {
  it('1: 84 graus e valgo 6', () => {
    const r = anguloUmeroTroclear(H, v(150, 400), v(50, 410.51))
    expect(r.anguloGraus).toBeCloseTo(84, 3)
    expect(r.valgoArticularGraus).toBeCloseTo(6, 3)
  })
  it('2: linha perpendicular ao eixo', () => {
    const r = anguloUmeroTroclear(H, v(150, 400), v(50, 400))
    expect(r.anguloGraus).toBeCloseTo(90, 3)
    expect(r.valgoArticularGraus).toBeCloseTo(0, 3)
  })
  it('20: eixo com prox = dist dá NaN', () => {
    const r = anguloUmeroTroclear({ prox: v(5, 5), dist: v(5, 5) }, v(150, 400), v(50, 400))
    expect(r.anguloGraus).toBeNaN()
    expect(r.valgoArticularGraus).toBeNaN()
  })
  it('linha com pontos coincidentes dá NaN', () => expect(anguloUmeroTroclear(H, v(1, 1), v(1, 1)).anguloGraus).toBeNaN())
})

describe('umeroDistal: divergência das colunas', () => {
  it('3: medial 45', () => expect(divergenciaColuna(H, v(100, 300), v(0, 400))).toBeCloseTo(45, 3))
  it('4: lateral 20', () => expect(divergenciaColuna(H, v(100, 300), v(136.397, 400))).toBeCloseTo(20, 3))
})

describe('umeroDistal: inclinação anterior do capítulo', () => {
  it('5: 40 graus', () => {
    expect(inclinacaoAnteriorCapitulo(H, v(100, 300), [v(203.91, 400), v(183.91, 420), v(163.91, 400)])).toBeCloseTo(40, 3)
  })
  it('6: dois pontos dão null', () => expect(inclinacaoAnteriorCapitulo(H, v(100, 300), [v(203.91, 400), v(183.91, 420)])).toBeNull())
  it('pontos colineares dão null', () => expect(inclinacaoAnteriorCapitulo(H, v(100, 300), [v(0, 0), v(1, 1), v(2, 2)])).toBeNull())
  it('eixo degenerado dá null', () => {
    expect(inclinacaoAnteriorCapitulo({ prox: v(1, 1), dist: v(1, 1) }, v(100, 300), [v(203.91, 400), v(183.91, 420), v(163.91, 400)])).toBeNull()
  })
})

describe('umeroDistal: reaproveitadas do úmero (supracondiliana)', () => {
  it('7: úmero-ulnar valgo +10', () => {
    expect(anguloUmeroUlnar(H, { prox: v(100, 400), dist: v(117.365, 498.481) }, v(150, 400))).toBeCloseTo(10, 3)
  })
  it('8: úmero-ulnar varo -10', () => {
    expect(anguloUmeroUlnar(H, { prox: v(100, 400), dist: v(82.635, 498.481) }, v(150, 400))).toBeCloseTo(-10, 3)
  })
  it('9: linha umeral anterior no terço médio', () => {
    const r = linhaUmeralAnterior(v(0, 0), v(0, 300), v(-50, 100), [v(20, 350), v(0, 370), v(-20, 350)], 1)!
    expect(r.fracao).toBeCloseTo(0.5, 3)
    expect(r.zona).toBe('terco_medio')
  })
  it('10: linha umeral anterior no terço posterior', () => {
    const r = linhaUmeralAnterior(v(0, 0), v(0, 300), v(-50, 100), [v(30, 350), v(10, 370), v(-10, 350)], 1)!
    expect(r.fracao).toBeCloseTo(0.25, 3)
    expect(r.zona).toBe('terco_posterior')
  })
})

describe('umeroDistal: quadrado de MÜLLER', () => {
  const eixo: Eixo = { prox: v(50, 0), dist: v(50, 500) }
  const medial = v(0, 500)
  const lateral = v(100, 500)
  it('11: traço dentro', () => {
    const r = quadradoDeMuller(medial, lateral, eixo, v(50, 450))
    expect(r.dentro).toBe(true)
    expect(r.fracaoLargura).toBeCloseTo(0.5, 3)
    expect(r.fracaoAltura).toBeCloseTo(0.5, 3)
  })
  it('12: traço alto demais', () => {
    const r = quadradoDeMuller(medial, lateral, eixo, v(50, 380))
    expect(r.dentro).toBe(false)
    expect(r.fracaoAltura).toBeCloseTo(1.2, 3)
  })
  it('13: traço largo demais', () => {
    const r = quadradoDeMuller(medial, lateral, eixo, v(120, 450))
    expect(r.dentro).toBe(false)
    expect(r.fracaoLargura).toBeCloseTo(1.2, 3)
  })
  it('traço distal à base dá altura negativa e fora', () => {
    const r = quadradoDeMuller(medial, lateral, eixo, v(50, 520))
    expect(r.dentro).toBe(false)
    expect(r.fracaoAltura).toBeCloseTo(-0.2, 3)
  })
  it('o lado proximal vem do eixo, não da ordem dos epicôndilos', () => {
    const r = quadradoDeMuller(lateral, medial, eixo, v(50, 450))
    expect(r.fracaoAltura).toBeCloseTo(0.5, 3)
    expect(r.dentro).toBe(true)
  })
  it('degenerados dão fora e NaN', () => {
    expect(quadradoDeMuller(medial, medial, eixo, v(50, 450))).toEqual({ dentro: false, fracaoLargura: NaN, fracaoAltura: NaN })
    expect(quadradoDeMuller(medial, lateral, { prox: v(1, 1), dist: v(1, 1) }, v(50, 450)).dentro).toBe(false)
    // eixo paralelo à base: sem lado proximal
    expect(quadradoDeMuller(medial, lateral, { prox: v(0, 0), dist: v(100, 0) }, v(50, 450)).fracaoAltura).toBeNaN()
  })
})

describe('umeroDistal: diferença de nível das placas', () => {
  it('14: 30 px e 6 mm', () => {
    const r = diferencaNivelPlacas(H, v(60, 150), v(140, 180), 0.2)
    expect(r.px).toBeCloseTo(30, 3)
    expect(r.mm).toBeCloseTo(6, 3)
  })
  it('B mais proximal dá sinal negativo; sem escala mm é NaN', () => {
    const r = diferencaNivelPlacas(H, v(140, 180), v(60, 150), Number.NaN)
    expect(r.px).toBeCloseTo(-30, 3)
    expect(r.mm).toBeNaN()
  })
  it('eixo degenerado dá NaN', () => expect(diferencaNivelPlacas({ prox: v(1, 1), dist: v(1, 1) }, v(0, 0), v(1, 1), 1).px).toBeNaN())
})

describe('umeroDistal: parafuso e fossa do olécrano', () => {
  it('15: cruza a fossa', () => expect(segmentoCruzaPoligono(v(50, 390), v(150, 390), FOSSA)).toBe(true))
  it('16: passa acima da fossa', () => expect(segmentoCruzaPoligono(v(50, 370), v(150, 370), FOSSA)).toBe(false))
  it('17: termina dentro', () => expect(segmentoCruzaPoligono(v(50, 390), v(100, 390), FOSSA)).toBe(true))
  it('segmento todo dentro', () => expect(segmentoCruzaPoligono(v(95, 385), v(105, 395), FOSSA)).toBe(true))
  it('toca o vértice', () => expect(segmentoCruzaPoligono(v(80, 370), v(90, 380), FOSSA)).toBe(true))
  it('polígono com menos de 3 vértices dá false', () => expect(segmentoCruzaPoligono(v(0, 0), v(1, 1), [v(0, 0), v(1, 1)])).toBe(false))
  it('coordenada NaN dá false', () => expect(segmentoCruzaPoligono(v(NaN, 0), v(1, 1), FOSSA)).toBe(false))
})

describe('umeroDistal: reaproveitadas do rádio distal', () => {
  it('18: comprimento até a cortical', () => {
    const r = comprimentoAteCortical(v(0, 0), v(1, 0), v(300, -100), v(300, 100), 0.2)!
    expect(r.px).toBeCloseTo(300, 3)
    expect(r.mm).toBeCloseTo(60, 3)
  })
  it('19: degrau e gap', () => {
    const r = degrauEGap(v(0, 0), v(100, 0), v(40, 0), v(43, 4), 0.5)
    expect(r.gapMm).toBeCloseTo(1.5, 3)
    expect(r.degrauMm).toBeCloseTo(2, 3)
  })
})

describe('umeroDistal: referências e invariância', () => {
  it('as referências nunca vêm revisadas, trazem fonte; sem fonte confirmada ou divergente, valor null', () => {
    for (const r of Object.values(REFERENCIAS_UMERO_DISTAL)) {
      expect(r.revisado).toBe(false)
      expect(r.fonte.length).toBeGreaterThan(0)
      if (r.fonte.startsWith('sem fonte confirmada')) expect(r.valor).toBeNull()
      if ('faixas' in r) {
        expect(r.valor).toBeNull()
        expect(r.faixas.length).toBeGreaterThan(1)
      }
    }
    expect(REFERENCIAS_UMERO_DISTAL.divergenciaColunaMedialGraus.valor).toBe(45)
    expect(REFERENCIAS_UMERO_DISTAL.anguloUmeroTroclearGraus.valor).toBeNull()
  })

  const th = (37 * Math.PI) / 180
  const R = (p: Vec): Vec => ({
    x: p.x * Math.cos(th) - p.y * Math.sin(th) + 250,
    y: p.x * Math.sin(th) + p.y * Math.cos(th) - 80,
  })
  const RE = (e: Eixo): Eixo => ({ prox: R(e.prox), dist: R(e.dist) })

  it('girar e transladar não muda ângulos, frações nem distâncias', () => {
    const r1 = anguloUmeroTroclear(RE(H), R(v(150, 400)), R(v(50, 410.51)))
    expect(r1.anguloGraus).toBeCloseTo(anguloUmeroTroclear(H, v(150, 400), v(50, 410.51)).anguloGraus, 9)
    expect(inclinacaoAnteriorCapitulo(RE(H), R(v(100, 300)), [v(203.91, 400), v(183.91, 420), v(163.91, 400)].map(R))).toBeCloseTo(
      inclinacaoAnteriorCapitulo(H, v(100, 300), [v(203.91, 400), v(183.91, 420), v(163.91, 400)])!,
      9,
    )
    const eixo: Eixo = { prox: v(50, 0), dist: v(50, 500) }
    const q = quadradoDeMuller(R(v(0, 500)), R(v(100, 500)), RE(eixo), R(v(50, 450)))
    expect(q.dentro).toBe(true)
    expect(q.fracaoLargura).toBeCloseTo(0.5, 9)
    expect(q.fracaoAltura).toBeCloseTo(0.5, 9)
    const d = diferencaNivelPlacas(RE(H), R(v(60, 150)), R(v(140, 180)), 0.2)
    expect(d.px).toBeCloseTo(30, 9)
    expect(d.mm).toBeCloseTo(6, 9)
    expect(segmentoCruzaPoligono(R(v(50, 390)), R(v(150, 390)), FOSSA.map(R))).toBe(true)
    expect(segmentoCruzaPoligono(R(v(50, 370)), R(v(150, 370)), FOSSA.map(R))).toBe(false)
  })
})

it('distingue varo e valgo com o mesmo ângulo agudo e preserva o sinal no espelho', () => {
  const valgo = anguloUmeroTroclear(H, v(150, 400), v(50, 410))
  const varo = anguloUmeroTroclear(H, v(150, 410), v(50, 400))
  const espelho = anguloUmeroTroclear(H, v(50, 410), v(150, 400))
  expect(valgo.anguloGraus).toBeCloseTo(varo.anguloGraus)
  expect(valgo.valgoArticularGraus).toBeGreaterThan(0)
  expect(varo.valgoArticularGraus).toBeCloseTo(-valgo.valgoArticularGraus)
  expect(espelho.valgoArticularGraus).toBeCloseTo(varo.valgoArticularGraus)
})
