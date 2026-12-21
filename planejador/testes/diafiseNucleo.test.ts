import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import {
  anguloTracoComPerpendicular,
  comprimentoHasteMm,
  desvioAngular,
  desvioEntradaFemurMm,
  diametroIstmoMm,
  distanciaAoTracoMm,
  encurtamentoMm,
  entradaTibiaAP,
  folgaFresagemMm,
  REFERENCIAS_DIAFISE,
  tamanhosVizinhos,
  translacaoPct,
} from '../../src/planejador/nucleo/diafise'

const v = vec

describe('diafise: comprimento e tamanhos', () => {
  it('haste reta', () => expect(comprimentoHasteMm([v(100, 50), v(100, 550)], 0.8)).toBeCloseTo(400, 2))
  it('haste com curva', () => expect(comprimentoHasteMm([v(100, 50), v(100, 300), v(130, 550)], 0.8)).toBeCloseTo(401.43, 2))
  it('poucos pontos ou escala inválida', () => {
    expect(comprimentoHasteMm([v(0, 0)], 1)).toBeNaN()
    expect(comprimentoHasteMm([v(0, 0), v(1, 1)], 0)).toBeNaN()
  })
  it('tamanhos vizinhos', () => {
    const L = [360, 380, 400, 420]
    expect(tamanhosVizinhos(392, L)).toEqual({ abaixo: 380, acima: 400 })
    expect(tamanhosVizinhos(400, L)).toEqual({ abaixo: 400, acima: 400 })
    expect(tamanhosVizinhos(350, L)).toEqual({ acima: 360 })
    expect(tamanhosVizinhos(450, L)).toEqual({ abaixo: 420 })
    expect(tamanhosVizinhos(392, [])).toEqual({})
    expect(tamanhosVizinhos(Number.NaN, L)).toEqual({})
  })
  it('lista fora de ordem', () => expect(tamanhosVizinhos(392, [420, 360, 400, 380])).toEqual({ abaixo: 380, acima: 400 }))
})

describe('diafise: istmo e fresagem', () => {
  it('menor largura do istmo', () => {
    const r = diametroIstmoMm([[v(40, 100), v(52, 103)], [v(41, 200), v(52, 200)], [v(40, 300), v(54, 300)]], v(46, 0), v(46, 400), 0.9)
    expect(r.mm).toBeCloseTo(9.9, 2)
    expect(r.indice).toBe(1)
  })
  it('sem pares ou eixo degenerado', () => {
    expect(diametroIstmoMm([], v(0, 0), v(0, 10), 1)).toEqual({ mm: Number.NaN, indice: -1 })
    expect(diametroIstmoMm([[v(0, 0), v(1, 0)]], v(3, 3), v(3, 3), 1).indice).toBe(-1)
  })
  it('folga de fresagem', () => {
    expect(folgaFresagemMm(10, 11.5)).toBeCloseTo(1.5, 6)
    expect(folgaFresagemMm(11, 10)).toBeCloseTo(-1, 6)
  })
})

describe('diafise: desvio angular, encurtamento e translação', () => {
  it('distal desviado para +x: ápice negativo', () => {
    const r = desvioAngular(v(0, 0), v(0, 100), v(0, 100), v(10, 200), v(1, 0))
    expect(r.graus).toBeCloseTo(5.71, 2)
    expect(r.apice).toBe('negativo')
  })
  it('referência invertida: ápice positivo', () => {
    expect(desvioAngular(v(0, 0), v(0, 100), v(0, 100), v(10, 200), v(-1, 0)).apice).toBe('positivo')
  })
  it('eixos paralelos', () => {
    const r = desvioAngular(v(0, 0), v(0, 100), v(5, 100), v(5, 200), v(1, 0))
    expect(r.graus).toBeCloseTo(0, 6)
    expect(r.apice).toBe('nenhum')
  })
  it('sentido do eixo distal invertido dá o mesmo resultado', () => {
    const r = desvioAngular(v(0, 0), v(0, 100), v(10, 200), v(0, 100), v(1, 0))
    expect(r.graus).toBeCloseTo(5.71, 2)
    expect(r.apice).toBe('negativo')
  })
  it('eixo degenerado', () => expect(desvioAngular(v(1, 1), v(1, 1), v(0, 0), v(1, 1), v(1, 0)).graus).toBeNaN())
  it('encurtamento', () => {
    expect(encurtamentoMm(410, 425)).toBe(15)
    expect(encurtamentoMm(425, 425)).toBe(0)
  })
  it('translação e contato', () => {
    expect(translacaoPct(6, 24)).toEqual({ translacao: 25, contato: 75 })
    expect(translacaoPct(30, 24)).toEqual({ translacao: 125, contato: 0 })
    expect(translacaoPct(6, 0).translacao).toBeNaN()
  })
})

describe('diafise: entradas e bloqueios', () => {
  const eixoA = v(100, 600)
  const eixoB = v(100, 300)
  it('entrada femoral', () => {
    expect(desvioEntradaFemurMm(v(106, 100), eixoA, eixoB, 0.8, v(1, 0))).toBeCloseTo(4.8, 2)
    expect(desvioEntradaFemurMm(v(94, 100), eixoA, eixoB, 0.8, v(1, 0))).toBeCloseTo(-4.8, 2)
    expect(desvioEntradaFemurMm(v(106, 100), eixoA, eixoB, 0.8, v(-1, 0))).toBeCloseTo(-4.8, 2)
  })
  it('entrada femoral degenerada', () => {
    expect(desvioEntradaFemurMm(v(1, 1), v(2, 2), v(2, 2), 1, v(1, 0))).toBeNaN()
    expect(desvioEntradaFemurMm(v(1, 1), eixoA, eixoB, 1, v(0, 1))).toBeNaN()
  })
  it('entrada tibial no AP', () => {
    expect(entradaTibiaAP(v(36, 0), v(0, 0), v(80, 0), 1)).toEqual({ pctDoLateral: 45, mmLateralAMedia: 4 })
    expect(entradaTibiaAP(v(40, 0), v(0, 0), v(80, 0), 1)).toEqual({ pctDoLateral: 50, mmLateralAMedia: 0 })
    expect(entradaTibiaAP(v(1, 0), v(5, 0), v(5, 0), 1).pctDoLateral).toBeNaN()
  })
  it('distância ao traço', () => expect(distanciaAoTracoMm(v(100, 500), v(0, 450), v(200, 450), 0.8)).toBeCloseTo(40, 2))
  it('ângulo do traço', () => {
    expect(anguloTracoComPerpendicular(v(0, 0), v(100, 0), v(50, -100), v(50, 100))).toBeCloseTo(0, 6)
    expect(anguloTracoComPerpendicular(v(0, 0), v(100, 100), v(50, -100), v(50, 100))).toBeCloseTo(45, 6)
    expect(anguloTracoComPerpendicular(v(0, 0), v(0, 0), v(50, -100), v(50, 100))).toBeNaN()
  })
})

describe('diafise: invariância a rotação e translação', () => {
  const ang = -1.1
  const tr = (p: Vec): Vec => ({
    x: p.x * Math.cos(ang) - p.y * Math.sin(ang) + 300,
    y: p.x * Math.sin(ang) + p.y * Math.cos(ang) + 80,
  })
  const rot = (p: Vec): Vec => ({ x: p.x * Math.cos(ang) - p.y * Math.sin(ang), y: p.x * Math.sin(ang) + p.y * Math.cos(ang) })
  it('todas as medidas coincidem', () => {
    expect(comprimentoHasteMm([tr(v(100, 50)), tr(v(100, 300)), tr(v(130, 550))], 0.8)).toBeCloseTo(401.43, 2)
    expect(diametroIstmoMm([[tr(v(40, 100)), tr(v(52, 103))], [tr(v(41, 200)), tr(v(52, 200))]], tr(v(46, 0)), tr(v(46, 400)), 0.9).mm).toBeCloseTo(9.9, 6)
    const d = desvioAngular(tr(v(0, 0)), tr(v(0, 100)), tr(v(0, 100)), tr(v(10, 200)), rot(v(1, 0)))
    expect(d.graus).toBeCloseTo(5.71, 2)
    expect(d.apice).toBe('negativo')
    expect(desvioEntradaFemurMm(tr(v(106, 100)), tr(v(100, 600)), tr(v(100, 300)), 0.8, rot(v(1, 0)))).toBeCloseTo(4.8, 6)
    const t = entradaTibiaAP(tr(v(36, 0)), tr(v(0, 0)), tr(v(80, 0)), 1)
    expect(t.pctDoLateral).toBeCloseTo(45, 6)
    expect(t.mmLateralAMedia).toBeCloseTo(4, 6)
    expect(distanciaAoTracoMm(tr(v(100, 500)), tr(v(0, 450)), tr(v(200, 450)), 0.8)).toBeCloseTo(40, 6)
    expect(anguloTracoComPerpendicular(tr(v(0, 0)), tr(v(100, 100)), tr(v(50, -100)), tr(v(50, 100)))).toBeCloseTo(45, 6)
  })
})

describe('diafise: referências', () => {
  it('todas têm fonte e revisado false; sem fonte confirmada = valor null', () => {
    for (const r of Object.values(REFERENCIAS_DIAFISE)) {
      expect(r.fonte.length).toBeGreaterThan(0)
      expect(r.revisado).toBe(false)
      if (r.fonte.startsWith('sem fonte confirmada')) expect(r.valor).toBeNull()
    }
  })
})
