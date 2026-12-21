import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { comprimentoAteCortical, degrauEGap } from '../../src/planejador/nucleo/radioDistal'
import {
  anguloDorsalUlnaProximal,
  distanciaAoLongoDoEixoAteReta,
  distanciaAReta,
  fiosBandaTensao,
  fracaoIncisura,
  REFERENCIAS_OLECRANO,
  type Eixo,
  type Fio,
} from '../../src/planejador/nucleo/olecrano'

const v = vec
const fio = (ex: number, ey: number, px: number, py: number): Fio => ({ entrada: v(ex, ey), ponta: v(px, py) })
const INC: Vec[] = [v(100, 0), v(70.7107, 70.7107), v(0, 100), v(-70.7107, 70.7107), v(-100, 0)]

describe('olecrano: degrau e gap (reaproveitado do rádio distal)', () => {
  it('1: gap 3 mm e degrau 1 mm', () => {
    const r = degrauEGap(v(0, 0), v(100, 0), v(50, 0), v(56, -2), 0.5)
    expect(r.gapMm).toBeCloseTo(3, 3)
    expect(r.degrauMm).toBeCloseTo(1, 3)
  })
})

describe('olecrano: fração da incisura', () => {
  it('2: metade', () => {
    const r = fracaoIncisura(INC, v(0, 100))!
    expect(r.fracao).toBeCloseTo(0.5, 3)
    expect(r.varreduraGraus).toBeCloseTo(180, 3)
  })
  it('3: um quarto', () => expect(fracaoIncisura(INC, v(70.7107, 70.7107))!.fracao).toBeCloseTo(0.25, 3))
  it('4: 0,8333', () => expect(fracaoIncisura(INC, v(-86.6025, 50))!.fracao).toBeCloseTo(0.8333, 3))
  it('5: traço fora do contorno, mesmo ângulo', () => expect(fracaoIncisura(INC, v(0, 110))!.fracao).toBeCloseTo(0.5, 3))
  it('6: dois pontos dão null', () => expect(fracaoIncisura(INC.slice(0, 2), v(0, 100))).toBeNull())
  it('7: ordem inversa', () => {
    const r = fracaoIncisura([...INC].reverse(), v(70.7107, 70.7107))!
    expect(r.fracao).toBeCloseTo(0.75, 3)
    expect(r.varreduraGraus).toBeCloseTo(180, 3)
  })
  it('traço antes do início dá fração negativa; depois do fim, maior que 1', () => {
    expect(fracaoIncisura(INC, v(70.7107, -70.7107))!.fracao).toBeCloseTo(-0.25, 3)
    expect(fracaoIncisura(INC, v(-70.7107, -70.7107))!.fracao).toBeCloseTo(1.25, 3)
  })
  it('pontos colineares dão null', () => expect(fracaoIncisura([v(0, 0), v(1, 1), v(2, 2)], v(0, 1))).toBeNull())
})

describe('olecrano: angulação dorsal da ulna proximal', () => {
  it('8: 6 graus, vértice e distância', () => {
    const r = anguloDorsalUlnaProximal(v(-10.5104, 0), v(0, 100), v(0, 100), v(0, 300), v(-10.5104, 0), 0.47)
    expect(r.graus).toBeCloseTo(6, 3)
    expect(r.vertice!.x).toBeCloseTo(0, 3)
    expect(r.vertice!.y).toBeCloseTo(100, 3)
    expect(r.pontaAoVerticeMm).toBeCloseTo(47.259, 3)
  })
  it('9: retas paralelas', () => {
    const r = anguloDorsalUlnaProximal(v(0, 0), v(0, 100), v(20, 0), v(20, 300), v(0, 0), 0.47)
    expect(r.graus).toBeCloseTo(0, 3)
    expect(r.vertice).toBeNull()
    expect(r.pontaAoVerticeMm).toBeNaN()
  })
  it('tangente degenerada dá NaN', () => {
    const r = anguloDorsalUlnaProximal(v(1, 1), v(1, 1), v(0, 100), v(0, 300), v(0, 0), 0.47)
    expect(r.graus).toBeNaN()
    expect(r.vertice).toBeNull()
  })
})

describe('olecrano: fios da banda de tensão', () => {
  const eixo: Eixo = { prox: v(0, 0), dist: v(300, 0) }
  const ca = v(0, 30)
  const cb = v(300, 30)
  const post = v(100, -20)
  it('10: fios paralelos além da cortical', () => {
    const r = fiosBandaTensao(fio(0, 0, 200, 40), fio(0, 10, 200, 50), eixo, ca, cb, post, 0.2)
    expect(r.anguloComEixo[0]).toBeCloseTo(11.31, 3)
    expect(r.anguloComEixo[1]).toBeCloseTo(11.31, 3)
    expect(r.paralelismoGraus).toBeCloseTo(0, 3)
    expect(r.separacaoPx).toBeCloseTo(9.806, 3)
    expect(r.separacaoMm).toBeCloseTo(1.961, 3)
    expect(r.alemDaCorticalMm[0]).toBeCloseTo(2, 3)
    expect(r.alemDaCorticalMm[1]).toBeCloseTo(4, 3)
    expect(r.cruzaCortical).toEqual([true, true])
  })
  it('11: fio divergente', () => {
    const r = fiosBandaTensao(fio(0, 0, 200, 40), fio(0, 10, 200, 70), eixo, ca, cb, post, 0.2)
    expect(r.anguloComEixo[1]).toBeCloseTo(16.699, 3)
    expect(r.paralelismoGraus).toBeCloseTo(5.389, 3)
    expect(r.alemDaCorticalMm[1]).toBeCloseTo(8, 3)
  })
  it('12: ponta aquém da cortical', () => {
    const r = fiosBandaTensao(fio(0, 0, 100, 20), fio(0, 10, 200, 50), eixo, ca, cb, post, 0.2)
    expect(r.alemDaCorticalMm[0]).toBeCloseTo(-2, 3)
    expect(r.cruzaCortical[0]).toBe(false)
  })
  it('o sinal depende de `posterior`, não do lado da tela', () => {
    const r = fiosBandaTensao(fio(0, 0, 200, 40), fio(0, 10, 200, 50), eixo, ca, cb, v(100, 80), 0.2)
    expect(r.alemDaCorticalMm[0]).toBeCloseTo(-2, 3)
    expect(r.cruzaCortical).toEqual([false, false])
  })
  it('dados degenerados dão NaN', () => {
    const r = fiosBandaTensao(fio(0, 0, 0, 0), fio(0, 10, 200, 50), eixo, ca, cb, post, 0.2)
    expect(r.separacaoPx).toBeNaN()
    expect(r.anguloComEixo[1]).toBeNaN()
    expect(fiosBandaTensao(fio(0, 0, 200, 40), fio(0, 10, 200, 50), { prox: v(1, 1), dist: v(1, 1) }, ca, cb, post, 0.2).paralelismoGraus).toBeNaN()
  })
})

describe('olecrano: distâncias ao longo do eixo e à reta', () => {
  const eixo: Eixo = { prox: v(-50, 50), dist: v(150, 50) }
  it('13: furo 40 mm distal ao traço', () => {
    const r = distanciaAoLongoDoEixoAteReta(v(40, 50), eixo, v(0, 0), v(0, 100), 1)!
    expect(r.px).toBeCloseTo(-40, 3)
    expect(r.mm).toBeCloseTo(-40, 3)
  })
  it('14: furo a 5 mm da cortical posterior', () => {
    expect(distanciaAReta(v(40, 50), v(-50, 45), v(150, 45), 1).mm).toBeCloseTo(5, 3)
  })
  it('15: ponta do parafuso 70 mm além do traço', () => {
    expect(distanciaAoLongoDoEixoAteReta(v(100, 50), eixo, v(0, 0), v(0, 100), 0.7)!.mm).toBeCloseTo(-70, 3)
  })
  it('traço distal ao ponto dá sinal positivo', () => {
    expect(distanciaAoLongoDoEixoAteReta(v(-20, 50), eixo, v(0, 0), v(0, 100), 1)!.px).toBeCloseTo(20, 3)
  })
  it('16: traço paralelo ao eixo dá null', () => {
    expect(distanciaAoLongoDoEixoAteReta(v(40, 50), eixo, v(0, 50), v(100, 50), 1)).toBeNull()
  })
  it('eixo ou reta degenerados', () => {
    expect(distanciaAoLongoDoEixoAteReta(v(40, 50), { prox: v(1, 1), dist: v(1, 1) }, v(0, 0), v(0, 100), 1)).toBeNull()
    expect(distanciaAoLongoDoEixoAteReta(v(40, 50), eixo, v(0, 0), v(0, 0), 1)).toBeNull()
    expect(distanciaAReta(v(1, 1), v(0, 0), v(0, 0), 1).px).toBeNaN()
  })
  it('sem calibração, mm é NaN e px continua', () => {
    const r = distanciaAoLongoDoEixoAteReta(v(40, 50), eixo, v(0, 0), v(0, 100), Number.NaN)!
    expect(r.mm).toBeNaN()
    expect(r.px).toBeCloseTo(-40, 3)
  })
})

describe('olecrano: comprimento de parafuso (reaproveitado do rádio distal)', () => {
  it('17: 15 mm', () => {
    const r = comprimentoAteCortical(v(0, 0), v(0, 10), v(-50, 60), v(50, 60), 0.25)!
    expect(r.px).toBeCloseTo(60, 3)
    expect(r.mm).toBeCloseTo(15, 3)
  })
})

describe('olecrano: referências e invariância', () => {
  it('as referências nunca vêm revisadas e sempre trazem fonte; sem fonte confirmada, valor null', () => {
    for (const r of Object.values(REFERENCIAS_OLECRANO)) {
      expect(r.revisado).toBe(false)
      expect(r.fonte.length).toBeGreaterThan(0)
      if (r.fonte.startsWith('sem fonte confirmada')) expect(r.valor).toBeNull()
    }
    expect(REFERENCIAS_OLECRANO.pontaAlemDaCorticalAnteriorMm.valor).toBeNull()
    expect(REFERENCIAS_OLECRANO.pudaMediaGraus.valor).toBe(5.7)
  })

  const th = (37 * Math.PI) / 180
  const R = (p: Vec): Vec => ({
    x: p.x * Math.cos(th) - p.y * Math.sin(th) + 250,
    y: p.x * Math.sin(th) + p.y * Math.cos(th) - 80,
  })
  const RE = (e: Eixo): Eixo => ({ prox: R(e.prox), dist: R(e.dist) })
  const RF = (f: Fio): Fio => ({ entrada: R(f.entrada), ponta: R(f.ponta) })

  it('girar e transladar não muda os resultados', () => {
    const f = fracaoIncisura(INC.map(R), R(v(0, 100)))!
    expect(f.fracao).toBeCloseTo(0.5, 9)
    expect(f.varreduraGraus).toBeCloseTo(180, 3)
    const p = anguloDorsalUlnaProximal(R(v(-10.5104, 0)), R(v(0, 100)), R(v(0, 100)), R(v(0, 300)), R(v(-10.5104, 0)), 0.47)
    expect(p.graus).toBeCloseTo(6, 3)
    expect(p.pontaAoVerticeMm).toBeCloseTo(47.259, 3)
    const eixo: Eixo = { prox: v(0, 0), dist: v(300, 0) }
    const b = fiosBandaTensao(RF(fio(0, 0, 200, 40)), RF(fio(0, 10, 200, 50)), RE(eixo), R(v(0, 30)), R(v(300, 30)), R(v(100, -20)), 0.2)
    expect(b.anguloComEixo[0]).toBeCloseTo(11.3099, 4)
    expect(b.separacaoPx).toBeCloseTo(9.8058, 4)
    expect(b.alemDaCorticalMm[1]).toBeCloseTo(4, 9)
    expect(b.cruzaCortical).toEqual([true, true])
    const d = distanciaAoLongoDoEixoAteReta(R(v(40, 50)), RE({ prox: v(-50, 50), dist: v(150, 50) }), R(v(0, 0)), R(v(0, 100)), 1)!
    expect(d.mm).toBeCloseTo(-40, 9)
  })
})
