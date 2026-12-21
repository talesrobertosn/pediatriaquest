import { describe, expect, it } from 'vitest'
import { vec as v } from '../../src/planejador/nucleo/geometria'
import {
  anguloSouthwick, indiceAcetabular, linhaDeKlein, migracaoReimers, quadrantePerkin, REFERENCIAS_QUADRIL_INFANTIL,
} from '../../src/planejador/nucleo/quadrilInfantil'

// bacia em AP: quadril da esquerda da imagem; trirradiadas em y = 500, borda lateral do teto em x = 300
const triM = v(400, 500)
const triO = v(600, 500)
const teto = v(300, 450)
const caudal = v(350, 800)

describe('índice acetabular', () => {
  it('mede o ângulo entre Hilgenreiner e a reta ao teto', () => {
    expect(indiceAcetabular(triM, triO, teto)).toBeCloseTo((Math.atan(50 / 100) * 180) / Math.PI, 6)
  })
  it('não depende do lado nem do espelhamento', () => {
    const esp = (p: { x: number; y: number }) => v(1000 - p.x, p.y)
    expect(indiceAcetabular(esp(triM), esp(triO), esp(teto))).toBeCloseTo(indiceAcetabular(triM, triO, teto), 9)
  })
  it('acompanha a pelve inclinada', () => {
    const g = (12 * Math.PI) / 180
    const r = (p: { x: number; y: number }) => v(p.x * Math.cos(g) - p.y * Math.sin(g), p.x * Math.sin(g) + p.y * Math.cos(g))
    expect(indiceAcetabular(r(triM), r(triO), r(teto))).toBeCloseTo(indiceAcetabular(triM, triO, teto), 9)
  })
  it('dá NaN com linha nula', () => {
    expect(indiceAcetabular(triM, triM, teto)).toBeNaN()
    expect(indiceAcetabular(triM, triO, triM)).toBeNaN()
  })
})

describe('quadrantes de Hilgenreiner e Perkin', () => {
  it('acha os quatro quadrantes', () => {
    expect(quadrantePerkin(v(320, 560), triM, triO, teto, caudal)).toBe('inferomedial')
    expect(quadrantePerkin(v(250, 520), triM, triO, teto, caudal)).toBe('inferolateral')
    expect(quadrantePerkin(v(250, 480), triM, triO, teto, caudal)).toBe('superolateral')
    expect(quadrantePerkin(v(330, 480), triM, triO, teto, caudal)).toBe('superomedial')
  })
  it('vale com a imagem espelhada', () => {
    const esp = (p: { x: number; y: number }) => v(1000 - p.x, p.y)
    expect(quadrantePerkin(esp(v(250, 520)), esp(triM), esp(triO), esp(teto), esp(caudal))).toBe('inferolateral')
  })
  it('null sobre a linha ou com entrada degenerada', () => {
    expect(quadrantePerkin(v(300, 560), triM, triO, teto, caudal)).toBeNull()
    expect(quadrantePerkin(v(320, 500), triM, triO, teto, caudal)).toBeNull()
    expect(quadrantePerkin(v(320, 560), triM, triM, teto, caudal)).toBeNull()
  })
})

describe('índice de migração de Reimers', () => {
  it('parte lateral a Perkin sobre a largura da cabeça', () => {
    expect(migracaoReimers(triM, triO, teto, v(320, 520), v(240, 520))).toBeCloseTo(75, 9)
    expect(migracaoReimers(triM, triO, teto, v(360, 520), v(280, 520))).toBeCloseTo(25, 9)
  })
  it('0 com a cabeça toda medial e 100 com ela toda lateral (luxada)', () => {
    expect(migracaoReimers(triM, triO, teto, v(390, 520), v(310, 520))).toBe(0)
    expect(migracaoReimers(triM, triO, teto, v(290, 520), v(200, 520))).toBe(100)
  })
  it('não depende da ordem dos pontos da cabeça nem do lado', () => {
    expect(migracaoReimers(triM, triO, teto, v(240, 520), v(320, 520))).toBeCloseTo(75, 9)
    const esp = (p: { x: number; y: number }) => v(1000 - p.x, p.y)
    expect(migracaoReimers(esp(triM), esp(triO), esp(teto), esp(v(320, 520)), esp(v(240, 520)))).toBeCloseTo(75, 9)
  })
  it('NaN com cabeça sem largura ou Perkin sobre a trirradiada', () => {
    expect(migracaoReimers(triM, triO, teto, v(300, 520), v(300, 560))).toBeNaN()
    expect(migracaoReimers(triM, triO, v(400, 450), v(320, 520), v(240, 520))).toBeNaN()
  })
})

describe('linha de Klein', () => {
  const a = v(0, 300)
  const b = v(100, 300)
  const dentro = v(50, 350)
  it('positiva quando a reta corta a epífise', () => {
    const k = linhaDeKlein(a, b, dentro, v(120, 290), 0.2)
    expect(k.px).toBeCloseTo(10, 9)
    expect(k.mm).toBeCloseTo(2, 9)
  })
  it('negativa quando a epífise não passa da reta', () => {
    expect(linhaDeKlein(a, b, dentro, v(120, 305), 0.2).px).toBeCloseTo(-5, 9)
  })
  it('não depende da ordem dos pontos da reta', () => {
    expect(linhaDeKlein(b, a, dentro, v(120, 290), 0.2).px).toBeCloseTo(10, 9)
  })
  it('mm NaN sem calibração; NaN com reta nula', () => {
    expect(linhaDeKlein(a, b, dentro, v(120, 290), Number.NaN).mm).toBeNaN()
    expect(linhaDeKlein(a, a, dentro, v(120, 290), 0.2).px).toBeNaN()
    expect(linhaDeKlein(a, b, v(50, 300), v(120, 290), 0.2).px).toBeNaN()
  })
})

describe('ângulo de Southwick', () => {
  it('0 com a fise perpendicular à diáfise', () => {
    expect(anguloSouthwick(v(0, 0), v(0, 100), v(-10, 50), v(10, 50))).toBeCloseTo(0, 9)
  })
  it('mede a inclinação da fise', () => {
    const g = (40 * Math.PI) / 180
    expect(anguloSouthwick(v(0, 0), v(0, 100), v(0, 0), v(Math.cos(g), Math.sin(g)))).toBeCloseTo(40, 9)
    expect(anguloSouthwick(v(0, 100), v(0, 0), v(Math.cos(g), Math.sin(g)), v(0, 0))).toBeCloseTo(40, 9)
  })
  it('NaN com reta nula', () => {
    expect(anguloSouthwick(v(0, 0), v(0, 0), v(0, 0), v(1, 0))).toBeNaN()
  })
})

describe('referências', () => {
  it('têm fonte e ficam como a conferir', () => {
    for (const r of Object.values(REFERENCIAS_QUADRIL_INFANTIL)) expect(r.revisado).toBe(false)
    expect(REFERENCIAS_QUADRIL_INFANTIL.indiceAcetabularGraus.faixas.every((f) => f.fonte.length > 0)).toBe(true)
  })
})
