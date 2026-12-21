import { describe, expect, it } from 'vitest'
import { aplicar, compor, escala, radianos, rotacao, translacao, vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { blackburnePeel, catonDeschamps, FAIXAS_ALTURA_PATELAR, insallSalvati, medirPerfil, situacaoFaixa, slopeTibial, type MarcosPerfil } from '../../src/planejador/nucleo/perfilJoelho'

/**
 * Geometria sintética (y para baixo, tíbia vertical, anterior = x negativo):
 *  - eixo da tíbia: de (0,0) a (0,100) (distal = +y);
 *  - planalto: A=(-40,0), P=(40, 80*tan(slope)): desce para trás `slope` graus;
 *  - patela: superfície articular de (-90,-150) a (-90,-50) (comprimento 100); maior diagonal 120;
 *  - tendão: do polo inferior (-95,-40) à tuberosidade (-95,80): 120 -> Insall-Salvati = 1,0.
 */
function caso(slopeGraus = 7): MarcosPerfil {
  return {
    patelaSup: vec(-95, -160), patelaInf: vec(-95, -40),
    articularSup: vec(-90, -150), articularInf: vec(-90, -50),
    tuberosidade: vec(-95, 80),
    cantoTibia: vec(-40, 0),
    planaltoA: vec(-40, 0), planaltoP: vec(40, 80 * Math.tan(radianos(slopeGraus))),
    eixoProx: vec(0, 0), eixoDist: vec(0, 100),
  }
}
const mapear = (m: MarcosPerfil, f: (p: Vec) => Vec): MarcosPerfil =>
  Object.fromEntries(Object.entries(m).map(([k, v]) => [k, f(v as Vec)])) as unknown as MarcosPerfil

describe('Insall-Salvati', () => {
  it('tendão 120 / patela 120 = 1', () => expect(insallSalvati(caso())).toBeCloseTo(1, 10))
  it('tendão 180 / patela 120 = 1,5 (acima da faixa)', () => {
    expect(insallSalvati({ ...caso(), tuberosidade: vec(-95, 140) })).toBeCloseTo(1.5, 10)
    expect(situacaoFaixa(1.5, FAIXAS_ALTURA_PATELAR.insallSalvati)).toBe('alta')
  })
  it('marcos coincidentes: NaN', () => expect(insallSalvati({ ...caso(), patelaSup: vec(-95, -40) })).toBeNaN())
})

describe('Caton-Deschamps', () => {
  it('polo articular (-90,-50) ao canto (-40,0): raiz de 5000 / 100', () => {
    expect(catonDeschamps(caso())).toBeCloseTo(Math.hypot(50, 50) / 100, 10)
  })
  it('canto 100 abaixo do polo, articular 100 -> 1', () => {
    expect(catonDeschamps({ ...caso(), cantoTibia: vec(-90, 50) })).toBeCloseTo(1, 10)
  })
})

describe('Blackburne-Peel', () => {
  it('polo 50 acima da linha horizontal do planalto, articular 100 -> 0,5', () => {
    expect(blackburnePeel({ ...caso(0), planaltoP: vec(40, 0) })).toBeCloseTo(0.5, 10)
  })
  it('polo abaixo da linha dá valor negativo', () => {
    const m = { ...caso(0), planaltoP: vec(40, 0), articularInf: vec(-90, 20), articularSup: vec(-90, -80) }
    expect(blackburnePeel(m)).toBeCloseTo(-0.2, 10)
  })
  it('independe da ordem A/P (o lado proximal vem do eixo)', () => {
    const m = { ...caso(0), planaltoP: vec(40, 0) }
    expect(blackburnePeel({ ...m, planaltoA: m.planaltoP, planaltoP: m.planaltoA })).toBeCloseTo(0.5, 10)
  })
})

describe('slope tibial posterior', () => {
  it('planalto perpendicular ao eixo: 0°', () => expect(slopeTibial({ ...caso(0), planaltoP: vec(40, 0) })).toBeCloseTo(0, 10))
  it.each([3, 7, 10, 15])('planalto desce para trás %i°', (g) => {
    expect(slopeTibial(caso(g))).toBeCloseTo(g, 8)
  })
  it('sobe para trás: negativo', () => expect(slopeTibial(caso(-5))).toBeCloseTo(-5, 8))
  it('imagem espelhada mantém o slope', () => {
    expect(slopeTibial(mapear(caso(8), (p) => vec(-p.x, p.y)))).toBeCloseTo(8, 8)
  })
})

describe('invariância a escala, rotação e translação', () => {
  const base = caso(9)
  const r0 = medirPerfil(base)
  it.each([
    ['escala 2,7', escala(2.7)],
    ['rotação 37°', rotacao(radianos(37))],
    ['translação', translacao(530, -210)],
    ['tudo junto', compor(translacao(100, 300), compor(rotacao(radianos(-123)), escala(0.4)))],
  ])('%s', (_n, T) => {
    const r = medirPerfil(mapear(base, (p) => aplicar(T, p)))
    expect(r.insallSalvati).toBeCloseTo(r0.insallSalvati, 9)
    expect(r.catonDeschamps).toBeCloseTo(r0.catonDeschamps, 9)
    expect(r.blackburnePeel).toBeCloseTo(r0.blackburnePeel, 9)
    expect(r.slopeGraus).toBeCloseTo(r0.slopeGraus, 8)
  })
})

describe('faixas citadas', () => {
  it('limites publicados', () => {
    expect(FAIXAS_ALTURA_PATELAR.insallSalvati).toMatchObject({ min: 0.8, max: 1.2 })
    expect(FAIXAS_ALTURA_PATELAR.catonDeschamps).toMatchObject({ min: 0.6, max: 1.2 })
    expect(FAIXAS_ALTURA_PATELAR.blackburnePeel).toMatchObject({ min: 0.54, max: 1.06 })
  })
  it('situação', () => {
    const f = FAIXAS_ALTURA_PATELAR.catonDeschamps
    expect([0.5, 0.9, 1.3, NaN].map((v) => situacaoFaixa(v, f))).toEqual(['baixa', 'dentro', 'alta', 'indefinida'])
  })
})
