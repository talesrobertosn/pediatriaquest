import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import {
  alturaSobrePlafondMm,
  anguloTalocrural,
  degrauArticularMm,
  diferencaContralateral,
  dirPlafond,
  distanciaParalelaMm,
  espacoClaroMedialMm,
  espacoClaroSuperiorMm,
  espacoClaroTibiofibularMm,
  fragmentoPosteriorPct,
  inclinacaoTalar,
  parafusoSindesmose,
  REFERENCIAS_TORNOZELO,
  sobreposicaoPctFibula,
  sobreposicaoTibiofibularMm,
  varianciaFibularMm,
  type Plafond,
} from '../../src/planejador/nucleo/tornozelo'

const v = vec
const P: Plafond = { lat: v(0, 0), med: v(100, 0) }
const PROX = v(50, -50)
const M = 0.8

describe('tornozelo: espaços claros', () => {
  it('espaço claro medial', () => expect(espacoClaroMedialMm(v(90, 10), v(95, 12), P, M)).toBeCloseTo(4, 2))
  it('espaço claro superior', () => expect(espacoClaroSuperiorMm(P, v(0, 3), v(100, 5), M)).toBeCloseTo(3.2, 2))
  it('tibiofibular na altura certa', () => {
    const r = espacoClaroTibiofibularMm(v(8, -12), v(14, -13), P, M)
    expect(r.mm).toBeCloseTo(4.8, 2)
    expect(r.alturaMm).toBeCloseTo(10, 2)
    expect(r.alturaForaDaFaixa).toBe(false)
  })
  it('tibiofibular fora da faixa de altura', () => {
    const r = espacoClaroTibiofibularMm(v(8, -30), v(14, -30), P, M)
    expect(r.alturaMm).toBeCloseTo(24, 2)
    expect(r.alturaForaDaFaixa).toBe(true)
  })
  it('sobreposição positiva e negativa', () => {
    expect(sobreposicaoTibiofibularMm(v(18, -12), v(10, -12), P, M)).toBeCloseTo(6.4, 2)
    expect(sobreposicaoTibiofibularMm(v(10, -12), v(18, -12), P, M)).toBeCloseTo(-6.4, 2)
  })
  it('sobreposição em % da fíbula', () => {
    expect(sobreposicaoPctFibula(6.4, 16)).toBeCloseTo(40, 2)
    expect(sobreposicaoPctFibula(6.4, 0)).toBeNaN()
  })
  it('distância paralela ignora a componente perpendicular', () => {
    expect(distanciaParalelaMm(v(0, 0), v(30, 99), P, 1)).toBeCloseTo(30, 6)
  })
})

describe('tornozelo: ângulos e alturas', () => {
  it('ângulo talocrural', () => {
    const a = anguloTalocrural(P, v(-5, 40), v(105, 20))
    expect(a.paralelo).toBeCloseTo(10.3, 1)
    expect(a.perpendicular).toBeCloseTo(79.7, 1)
    expect(a.paralelo + a.perpendicular).toBeCloseTo(90, 6)
  })
  it('inclinação talar', () => {
    const r = inclinacaoTalar(P, v(0, 3), v(100, 5), M)
    expect(r.graus).toBeCloseTo(1.15, 2)
    expect(r.difMm).toBeCloseTo(1.6, 2)
  })
  it('inclinação talar com sinal contrário', () => {
    const r = inclinacaoTalar(P, v(0, 5), v(100, 3), M)
    expect(r.graus).toBeCloseTo(-1.15, 2)
    expect(r.difMm).toBeCloseTo(-1.6, 2)
  })
  it('altura sobre o plafond tem sinal pelo lado proximal', () => {
    expect(alturaSobrePlafondMm(v(10, -20), P, M, PROX)).toBeCloseTo(16, 6)
    expect(alturaSobrePlafondMm(v(10, 20), P, M, PROX)).toBeCloseTo(-16, 6)
  })
  it('variância fibular', () => expect(varianciaFibularMm(v(-5, 40), v(5, 43), P, M, PROX)).toBeCloseTo(-2.4, 2))
})

describe('tornozelo: maléolo posterior, parafuso e contralateral', () => {
  it('fragmento posterior em %', () => {
    expect(fragmentoPosteriorPct(v(0, 0), v(40, 0), v(30, 0))).toBeCloseTo(25, 2)
    expect(fragmentoPosteriorPct(v(0, 0), v(40, 0), v(26, 1))).toBeCloseTo(35, 2)
  })
  it('degrau articular', () => expect(degrauArticularMm(v(0, 0), v(40, 0), v(30, 2.5), 0.5)).toBeCloseTo(1.25, 2))
  it('parafuso de sindesmose', () => {
    const r = parafusoSindesmose(v(-10, -30), v(60, -30), P, M, PROX)
    expect(r.alturaMm).toBeCloseTo(24, 2)
    expect(r.anguloComPlafond).toBeCloseTo(0, 6)
    expect(r.comprimentoMm).toBeCloseTo(56, 2)
  })
  it('diferença contralateral', () => expect(diferencaContralateral(78, 82)).toBe(-4))
})

describe('tornozelo: entrada degenerada não lança', () => {
  const D: Plafond = { lat: v(5, 5), med: v(5, 5) }
  it('plafond de comprimento zero', () => {
    expect(dirPlafond(D)).toBeNull()
    expect(espacoClaroMedialMm(v(0, 0), v(1, 1), D, M)).toBeNaN()
    expect(espacoClaroSuperiorMm(D, v(0, 3), v(100, 5), M)).toBeNaN()
    expect(sobreposicaoTibiofibularMm(v(0, 0), v(1, 1), D, M)).toBeNaN()
    expect(anguloTalocrural(D, v(0, 0), v(1, 1)).paralelo).toBeNaN()
    expect(inclinacaoTalar(D, v(0, 3), v(100, 5), M).graus).toBeNaN()
    expect(varianciaFibularMm(v(0, 0), v(1, 1), D, M, PROX)).toBeNaN()
    expect(espacoClaroTibiofibularMm(v(0, 0), v(1, 1), D, M).alturaForaDaFaixa).toBe(false)
  })
  it('escala inválida', () => {
    for (const m of [0, -1, Number.NaN]) {
      expect(espacoClaroMedialMm(v(90, 10), v(95, 12), P, m)).toBeNaN()
      expect(parafusoSindesmose(v(0, -5), v(5, -5), P, m, PROX).comprimentoMm).toBeNaN()
    }
  })
  it('proximal sobre o plafond', () => expect(alturaSobrePlafondMm(v(0, -5), P, M, v(50, 0))).toBeNaN())
  it('lábios coincidentes', () => expect(fragmentoPosteriorPct(v(1, 1), v(1, 1), v(1, 1))).toBeNaN())
})

describe('tornozelo: invariância a rotação e translação', () => {
  const ang = 0.7
  const tr = (p: Vec): Vec => ({
    x: p.x * Math.cos(ang) - p.y * Math.sin(ang) + 123,
    y: p.x * Math.sin(ang) + p.y * Math.cos(ang) - 45,
  })
  const PR: Plafond = { lat: tr(P.lat), med: tr(P.med) }
  const prox = tr(PROX)
  it('todas as medidas coincidem', () => {
    expect(espacoClaroMedialMm(tr(v(90, 10)), tr(v(95, 12)), PR, M)).toBeCloseTo(espacoClaroMedialMm(v(90, 10), v(95, 12), P, M), 6)
    expect(espacoClaroSuperiorMm(PR, tr(v(0, 3)), tr(v(100, 5)), M)).toBeCloseTo(3.2, 6)
    const t = espacoClaroTibiofibularMm(tr(v(8, -12)), tr(v(14, -13)), PR, M)
    expect(t.mm).toBeCloseTo(4.8, 6)
    expect(t.alturaMm).toBeCloseTo(10, 6)
    expect(sobreposicaoTibiofibularMm(tr(v(18, -12)), tr(v(10, -12)), PR, M)).toBeCloseTo(6.4, 6)
    expect(anguloTalocrural(PR, tr(v(-5, 40)), tr(v(105, 20))).paralelo).toBeCloseTo(10.3, 1)
    const i = inclinacaoTalar(PR, tr(v(0, 3)), tr(v(100, 5)), M)
    expect(i.graus).toBeCloseTo(1.146, 3)
    expect(i.difMm).toBeCloseTo(1.6, 6)
    expect(varianciaFibularMm(tr(v(-5, 40)), tr(v(5, 43)), PR, M, prox)).toBeCloseTo(-2.4, 6)
    expect(fragmentoPosteriorPct(tr(v(0, 0)), tr(v(40, 0)), tr(v(26, 1)))).toBeCloseTo(35, 6)
    expect(degrauArticularMm(tr(v(0, 0)), tr(v(40, 0)), tr(v(30, 2.5)), 0.5)).toBeCloseTo(1.25, 6)
    const s = parafusoSindesmose(tr(v(-10, -30)), tr(v(60, -30)), PR, M, prox)
    expect(s.alturaMm).toBeCloseTo(24, 6)
    expect(s.anguloComPlafond).toBeCloseTo(0, 6)
    expect(s.comprimentoMm).toBeCloseTo(56, 6)
  })
})

describe('tornozelo: referências', () => {
  it('todas têm fonte e revisado false; sem fonte confirmada = valor null', () => {
    for (const r of Object.values(REFERENCIAS_TORNOZELO)) {
      expect(r.fonte.length).toBeGreaterThan(0)
      expect(r.revisado).toBe(false)
      if (r.fonte.startsWith('sem fonte confirmada')) expect(r.valor).toBeNull()
    }
  })
})
