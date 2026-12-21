import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { degrauEGap } from '../../src/planejador/nucleo/radioDistal'
import {
  angulosCarpais,
  anguloIntraescafoide,
  comprimentoParafusoEscafoide,
  contarCriteriosCooney,
  desvioDoEixoCentral,
  localizacaoNoEscafoide,
  razaoAlturaComprimento,
  REFERENCIAS_ESCAFOIDE,
  type Eixo,
} from '../../src/planejador/nucleo/escafoide'

const v = vec
const E: Eixo = { prox: v(100, 500), dist: v(100, 300) }
const ESC_PROX = v(0, 300)
const ESC_DIST = v(-73.135, 231.8)

describe('escafoide: localização do traço', () => {
  it('1: meio', () => {
    const r = localizacaoNoEscafoide(v(0, 0), v(0, 300), v(10, 150))
    expect(r.t).toBeCloseTo(0.5, 3)
    expect(r.terco).toBe('medio')
  })
  it('2: proximal', () => {
    const r = localizacaoNoEscafoide(v(0, 0), v(0, 300), v(0, 60))
    expect(r.t).toBeCloseTo(0.2, 3)
    expect(r.terco).toBe('proximal')
  })
  it('3: distal', () => {
    const r = localizacaoNoEscafoide(v(0, 0), v(0, 300), v(0, 250))
    expect(r.t).toBeCloseTo(0.8333, 3)
    expect(r.terco).toBe('distal')
  })
  it('4: fora das pontas', () => {
    const r = localizacaoNoEscafoide(v(0, 0), v(0, 300), v(0, -10))
    expect(r.t).toBeCloseTo(-0.0333, 3)
    expect(r.terco).toBe('fora')
    expect(localizacaoNoEscafoide(v(0, 0), v(0, 300), v(0, 310)).terco).toBe('fora')
  })
  it('limites dos terços: 1/3 e 2/3 são médio; 0 proximal; 1 distal', () => {
    expect(localizacaoNoEscafoide(v(0, 0), v(0, 300), v(0, 100)).terco).toBe('medio')
    expect(localizacaoNoEscafoide(v(0, 0), v(0, 300), v(0, 200)).terco).toBe('medio')
    expect(localizacaoNoEscafoide(v(0, 0), v(0, 300), v(0, 0)).terco).toBe('proximal')
    expect(localizacaoNoEscafoide(v(0, 0), v(0, 300), v(0, 300)).terco).toBe('distal')
  })
  it('polos coincidentes dão NaN e fora', () => {
    const r = localizacaoNoEscafoide(v(5, 5), v(5, 5), v(0, 0))
    expect(r.t).toBeNaN()
    expect(r.terco).toBe('fora')
  })
})

describe('escafoide: ângulo intraescafoide', () => {
  it('5: 35 graus', () => expect(anguloIntraescafoide(v(0, 0), v(0, 100), v(200, 0), v(257.358, 81.915))).toBeCloseTo(35, 3))
  it('6: 45 graus', () => expect(anguloIntraescafoide(v(0, 0), v(0, 100), v(200, 0), v(270.711, 70.711))).toBeCloseTo(45, 3))
  it('7: paralelos dão 0', () => expect(anguloIntraescafoide(v(0, 0), v(0, 100), v(200, 0), v(200, 100))).toBeCloseTo(0, 3))
  it('diâmetro nulo dá NaN', () => expect(anguloIntraescafoide(v(0, 0), v(0, 0), v(200, 0), v(200, 100))).toBeNaN())
})

describe('escafoide: razão altura/comprimento', () => {
  it('8: 0,65; 6,5 mm; 10 mm', () => {
    const r = razaoAlturaComprimento(v(0, 0), v(100, 0), v(50, -65), 0.1)
    expect(r.razao).toBeCloseTo(0.65, 3)
    expect(r.alturaMm).toBeCloseTo(6.5, 3)
    expect(r.comprimentoMm).toBeCloseTo(10, 3)
  })
  it('sem escala a razão continua e os mm são NaN', () => {
    const r = razaoAlturaComprimento(v(0, 0), v(100, 0), v(50, -65), Number.NaN)
    expect(r.razao).toBeCloseTo(0.65, 3)
    expect(r.alturaMm).toBeNaN()
    expect(r.comprimentoMm).toBeNaN()
  })
  it('base nula dá NaN', () => expect(razaoAlturaComprimento(v(1, 1), v(1, 1), v(50, -65), 0.1).razao).toBeNaN())
})

describe('escafoide: ângulos do carpo', () => {
  it('9: SL 47 e RL 0', () => {
    const r = angulosCarpais(E, ESC_PROX, ESC_DIST, v(0, 200), v(40, 200))
    expect(r.sl).toBeCloseTo(47, 3)
    expect(r.rl).toBeCloseTo(0, 3)
    expect(r.cl).toBeNull()
  })
  it('10: SL 67 e RL +20 (extensão)', () => {
    const r = angulosCarpais(E, ESC_PROX, ESC_DIST, v(0, 200), v(37.588, 213.681))
    expect(r.sl).toBeCloseTo(67, 3)
    expect(r.rl).toBeCloseTo(20, 3)
  })
  it('11: SL 27 e RL -20 (flexão)', () => {
    const r = angulosCarpais(E, ESC_PROX, ESC_DIST, v(0, 200), v(37.588, 186.319))
    expect(r.sl).toBeCloseTo(27, 3)
    expect(r.rl).toBeCloseTo(-20, 3)
  })
  it('12: capitossemilunar 0', () => {
    expect(angulosCarpais(E, ESC_PROX, ESC_DIST, v(0, 200), v(40, 200), v(100, 200), v(100, 100)).cl).toBeCloseTo(0, 3)
  })
  it('capitato inclinado dá CL positivo', () => {
    expect(angulosCarpais(E, ESC_PROX, ESC_DIST, v(0, 200), v(40, 200), v(100, 200), v(123.445, 112.5)).cl).toBeCloseTo(15, 2)
  })
  it('13: cornos coincidentes dão NaN', () => {
    const r = angulosCarpais(E, ESC_PROX, ESC_DIST, v(0, 200), v(0, 200))
    expect(r.sl).toBeNaN()
    expect(r.rl).toBeNaN()
    expect(r.cl).toBeNull()
    expect(angulosCarpais(E, ESC_PROX, ESC_DIST, v(0, 200), v(0, 200), v(0, 0), v(0, 1)).cl).toBeNaN()
  })
  it('eixo do rádio nulo, ou cornos paralelos ao eixo, dão NaN', () => {
    expect(angulosCarpais({ prox: v(1, 1), dist: v(1, 1) }, ESC_PROX, ESC_DIST, v(0, 200), v(40, 200)).sl).toBeNaN()
    expect(angulosCarpais(E, ESC_PROX, ESC_DIST, v(0, 200), v(0, 150)).rl).toBeNaN()
  })
  it('capitato degenerado dá cl NaN', () => {
    expect(angulosCarpais(E, ESC_PROX, ESC_DIST, v(0, 200), v(40, 200), v(1, 1), v(1, 1)).cl).toBeNaN()
  })
  it('espelhar no eixo x mantém SL e |RL|', () => {
    const m = (p: Vec): Vec => v(200 - p.x, p.y)
    const a = angulosCarpais(E, ESC_PROX, ESC_DIST, v(0, 200), v(37.588, 213.681))
    const b = angulosCarpais({ prox: m(E.prox), dist: m(E.dist) }, m(ESC_PROX), m(ESC_DIST), m(v(0, 200)), m(v(37.588, 213.681)))
    expect(b.sl).toBeCloseTo(a.sl, 9)
    expect(Math.abs(b.rl)).toBeCloseTo(Math.abs(a.rl), 9)
  })
})

describe('escafoide: parafuso', () => {
  it('14: distâncias ao eixo central e ângulo', () => {
    const r = desvioDoEixoCentral(v(0, 0), v(0, 250), v(10, 20), v(-5, 220), 0.1)
    expect(r.entradaMm).toBeCloseTo(1, 3)
    expect(r.pontaMm).toBeCloseTo(0.5, 3)
    expect(r.maxMm).toBeCloseTo(1, 3)
    expect(r.anguloGraus).toBeCloseTo(4.289, 3)
  })
  it('eixo central nulo dá NaN', () => {
    const r = desvioDoEixoCentral(v(1, 1), v(1, 1), v(10, 20), v(-5, 220), 0.1)
    expect(r.entradaMm).toBeNaN()
    expect(r.maxMm).toBeNaN()
    expect(r.anguloGraus).toBeNaN()
  })
  it('15: comprimento medido 25 e descrito 21', () => {
    const r = comprimentoParafusoEscafoide(v(0, 0), v(0, 250), 0.1)
    expect(r.medidoMm).toBeCloseTo(25, 3)
    expect(r.descritoPelaFonteMm).toBeCloseTo(21, 3)
  })
  it('subtrair configurável (via palmar 5 mm)', () => {
    expect(comprimentoParafusoEscafoide(v(0, 0), v(0, 250), 0.1, 5).descritoPelaFonteMm).toBeCloseTo(20, 3)
  })
  it('16: sem escala, NaN', () => {
    const r = comprimentoParafusoEscafoide(v(0, 0), v(0, 250), Number.NaN)
    expect(r.medidoMm).toBeNaN()
    expect(r.descritoPelaFonteMm).toBeNaN()
  })
})

describe('escafoide: desvio e critérios', () => {
  it('17: degrau e gap (reaproveitado)', () => {
    const r = degrauEGap(v(0, 0), v(100, 0), v(50, 0), v(51, 1.5), 1)
    expect(r.gapMm).toBeCloseTo(1, 3)
    expect(r.degrauMm).toBeCloseTo(1.5, 3)
  })
  it('18: critérios de COONEY', () => {
    const r = contarCriteriosCooney({ desvioMaior1mm: true, intraescafoideMaior35: false, cominuicao: null, perilunar: false, disi: true, poloProximal: false })
    expect(r.sim).toBe(2)
    expect(r.desconhecidos).toBe(1)
  })
})

describe('escafoide: referências e invariância', () => {
  it('as referências nunca vêm revisadas, trazem fonte; sem fonte confirmada ou divergente, valor null', () => {
    for (const r of Object.values(REFERENCIAS_ESCAFOIDE)) {
      expect(r.revisado).toBe(false)
      expect(r.fonte.length).toBeGreaterThan(0)
      if (r.fonte.startsWith('sem fonte confirmada')) expect(r.valor).toBeNull()
      if ('faixas' in r) {
        expect(r.valor).toBeNull()
        expect(r.faixas.length).toBeGreaterThan(1)
      }
    }
    expect(REFERENCIAS_ESCAFOIDE.anguloIntraescafoideNormalGraus.valor).toBeNull()
    expect(REFERENCIAS_ESCAFOIDE.parafusoDistanciaEixoCentralMm.valor).toBeNull()
    expect(REFERENCIAS_ESCAFOIDE.desvioInstabilidadeMm.valor).toBe(1)
  })

  const th = (37 * Math.PI) / 180
  const R = (p: Vec): Vec => ({
    x: p.x * Math.cos(th) - p.y * Math.sin(th) + 250,
    y: p.x * Math.sin(th) + p.y * Math.cos(th) - 80,
  })

  it('girar e transladar não muda ângulos, frações nem distâncias', () => {
    const l = localizacaoNoEscafoide(R(v(0, 0)), R(v(0, 300)), R(v(10, 150)))
    expect(l.t).toBeCloseTo(0.5, 9)
    expect(l.terco).toBe('medio')
    expect(anguloIntraescafoide(R(v(0, 0)), R(v(0, 100)), R(v(200, 0)), R(v(257.358, 81.915)))).toBeCloseTo(
      anguloIntraescafoide(v(0, 0), v(0, 100), v(200, 0), v(257.358, 81.915)),
      9,
    )
    const rz = razaoAlturaComprimento(R(v(0, 0)), R(v(100, 0)), R(v(50, -65)), 0.1)
    expect(rz.razao).toBeCloseTo(0.65, 9)
    expect(rz.alturaMm).toBeCloseTo(6.5, 9)
    const k = angulosCarpais({ prox: R(E.prox), dist: R(E.dist) }, R(ESC_PROX), R(ESC_DIST), R(v(0, 200)), R(v(37.588, 213.681)))
    const k0 = angulosCarpais(E, ESC_PROX, ESC_DIST, v(0, 200), v(37.588, 213.681))
    expect(k.sl).toBeCloseTo(k0.sl, 9)
    expect(k.rl).toBeCloseTo(k0.rl, 9)
    const d = desvioDoEixoCentral(R(v(0, 0)), R(v(0, 250)), R(v(10, 20)), R(v(-5, 220)), 0.1)
    expect(d.entradaMm).toBeCloseTo(1, 9)
    expect(d.pontaMm).toBeCloseTo(0.5, 9)
    expect(d.anguloGraus).toBeCloseTo(Math.atan(15 / 200) * (180 / Math.PI), 9)
  })
})
