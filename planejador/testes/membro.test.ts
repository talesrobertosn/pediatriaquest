import { describe, expect, it } from 'vitest'
import { dist, girar, radianos, vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { avaliarAlinhamento, classificarCPAK, wblPct, type MarcosMembro } from '../../src/planejador/nucleo/membro'
import { alturaCunha, cora, girarEmTorno, miniaci, pontoNoPlanalto, translacaoNaOsteotomia } from '../../src/planejador/nucleo/osteotomia'

/**
 * Membro sintético (joelho direito, medial = +x, y para baixo), com ângulos
 * conhecidos por construção:
 *  - fêmur: eixo mecânico faz `ldfa` graus com a direção LATERAL da linha femoral;
 *  - tíbia: eixo mecânico faz `mpta` graus com a direção MEDIAL do planalto;
 *  - o planalto pode ser inclinado `jlca` graus em relação à linha femoral.
 */
function membro(ldfa: number, mpta: number, opts: { jlca?: number; femur?: number; tibia?: number; giroGraus?: number; espelhar?: boolean; escala?: number } = {}): MarcosMembro {
  const F = opts.femur ?? 450
  const T = opts.tibia ?? 400
  const jl = radianos(opts.jlca ?? 0)
  const K = vec(0, 0)
  const Kt = vec(0, 6)
  const lateral = vec(-1, 0)
  // eixo femoral: de K para cima, a `ldfa` da direção lateral
  const aF = radianos(ldfa)
  const H = vec(K.x + F * lateral.x * Math.cos(aF), K.y - F * Math.sin(aF))
  // planalto girado por jlca: medial mais próximo do fêmur (converge medial) se jlca > 0
  const med = girar(vec(1, 0), -jl)
  const pm = vec(Kt.x + 30 * med.x, Kt.y + 30 * med.y)
  const pl = vec(Kt.x - 30 * med.x, Kt.y - 30 * med.y)
  // eixo tibial: de Kt para baixo, a `mpta` da direção medial do planalto
  const dirT = girar(med, radianos(mpta))
  const A = vec(Kt.x + T * dirT.x, Kt.y + T * dirT.y)
  let m: MarcosMembro = {
    quadril: H, joelhoFemur: K, joelhoTibia: Kt, tornozelo: A,
    condiloMedial: vec(30, 0), condiloLateral: vec(-30, 0), planaltoMedial: pm, planaltoLateral: pl,
  }
  const g = radianos(opts.giroGraus ?? 0)
  const s = opts.escala ?? 1
  const tf = (p: Vec) => { const q = girar(vec(opts.espelhar ? -p.x : p.x, p.y), g); return vec(q.x * s + 500, q.y * s + 900) }
  m = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, tf(v as Vec)])) as unknown as MarcosMembro
  return m
}

describe('alinhamento do membro inferior', () => {
  it('membro neutro: mLDFA = mMPTA = 87°, HKA 180°, MAD 0, WBL ≈ 50%', () => {
    const a = avaliarAlinhamento(membro(87, 87))
    expect(a.mLDFA).toBeCloseTo(87, 9)
    expect(a.mMPTA).toBeCloseTo(87, 9)
    expect(a.desvioHka).toBeCloseTo(0, 6)
    expect(Math.abs(a.madPx)).toBeLessThan(0.5)
    expect(a.wblPct).toBeGreaterThan(45)
    expect(a.wblPct).toBeLessThan(55)
    expect(a.cpak.tipo).toBe(2) // aHKA 0 (neutro) × JLO 174 (ápice distal) = tipo II, o mais comum
  })
  it('varo de 3° (mMPTA 84°): desvio −3°, HKA 177°, MAD positivo (eixo medial), aHKA −3', () => {
    const a = avaliarAlinhamento(membro(87, 84), 0.5)
    expect(a.desvioHka).toBeCloseTo(-3, 9)
    expect(a.hka180).toBeCloseTo(177, 9)
    expect(a.madPx).toBeGreaterThan(0)
    expect(a.madMm).toBeCloseTo(a.madPx * 0.5, 12)
    expect(a.aHKA).toBeCloseTo(-3, 9)
    expect(a.JLO).toBeCloseTo(171, 9)
    expect(a.cpak).toEqual({ tipo: 1, faixaAHKA: 'varo', faixaJLO: 'apice-distal' })
    expect(a.wblPct).toBeLessThan(50)
  })
  it('valgo de 4° (mLDFA 83°): desvio +4°, MAD negativo, WBL > 50%', () => {
    const a = avaliarAlinhamento(membro(83, 87))
    expect(a.desvioHka).toBeCloseTo(4, 9)
    expect(a.madPx).toBeLessThan(0)
    expect(a.wblPct).toBeGreaterThan(50)
  })
  it('JLCA com sinal e identidade geométrica: desvio = aHKA − JLCA', () => {
    for (const [ldfa, mpta, jlca] of [[87, 84, 2], [85, 88, -1.5], [90, 85, 3]]) {
      const a = avaliarAlinhamento(membro(ldfa, mpta, { jlca }))
      expect(a.JLCA).toBeCloseTo(jlca, 9)
      expect(a.desvioHka).toBeCloseTo(a.aHKA - a.JLCA, 9)
    }
  })
  it('independe de rotação da imagem, espelhamento e escala', () => {
    const base = avaliarAlinhamento(membro(86, 83, { jlca: 1 }))
    for (const o of [{ giroGraus: 17 }, { espelhar: true }, { escala: 2.7 }, { giroGraus: -40, espelhar: true, escala: 0.4 }]) {
      const a = avaliarAlinhamento(membro(86, 83, { jlca: 1, ...o }))
      for (const k of ['mLDFA', 'mMPTA', 'JLCA', 'desvioHka', 'aHKA', 'JLO', 'wblPct'] as const) expect(a[k]).toBeCloseTo(base[k], 8)
    }
  })
  it('CPAK: as 9 combinações e os limites', () => {
    expect(classificarCPAK(-3, 171).tipo).toBe(1)
    expect(classificarCPAK(0, 171).tipo).toBe(2)
    expect(classificarCPAK(3, 171).tipo).toBe(3)
    expect(classificarCPAK(-3, 180).tipo).toBe(4)
    expect(classificarCPAK(0, 180).tipo).toBe(5)
    expect(classificarCPAK(3, 180).tipo).toBe(6)
    expect(classificarCPAK(-3, 186).tipo).toBe(7)
    expect(classificarCPAK(0, 186).tipo).toBe(8)
    expect(classificarCPAK(3, 186).tipo).toBe(9)
    expect(classificarCPAK(-2, 177).tipo).toBe(5) // limites pertencem à faixa neutra
    expect(classificarCPAK(2, 183).tipo).toBe(5)
  })
})

describe('osteotomia tibial alta (Miniaci) e deformidade', () => {
  it('Miniaci leva o eixo exatamente ao alvo, preserva o comprimento dobradiça–tornozelo e corrige o varo', () => {
    const m = membro(87, 82) // varo de 5°
    const dobradica = vec(m.planaltoLateral.x + 4, m.planaltoLateral.y + 15) // cortical lateral, ~15 px abaixo
    for (const fracao of [0.5, 0.55, 0.625, 0.66]) {
      const alvo = pontoNoPlanalto(m.planaltoMedial, m.planaltoLateral, fracao)
      const r = miniaci(m.quadril, m.tornozelo, dobradica, alvo)
      expect(dist(r.tornozeloNovo, dobradica)).toBeCloseTo(dist(m.tornozelo, dobradica), 9)
      expect(wblPct(m, r.tornozeloNovo)).toBeCloseTo(fracao * 100, 6)
      const depois = avaliarAlinhamento(m, undefined, r.tornozeloNovo)
      expect(depois.desvioHka).toBeGreaterThan(-5)
      // o mMPTA abre aproximadamente pelo ângulo da cunha (exato só com a dobradiça
      // no centro do joelho, porque o eixo tibial parte do centro do joelho)
      expect(Math.abs(depois.mMPTA - 82 - r.anguloGraus)).toBeLessThan(0.3)
    }
  })
  it('alvo em 50% com dobradiça no centro do joelho deixa o membro neutro', () => {
    const m = membro(87, 82)
    const r = miniaci(m.quadril, m.tornozelo, m.joelhoTibia!, pontoNoPlanalto(m.planaltoMedial, m.planaltoLateral, 0.5))
    expect(avaliarAlinhamento(m, undefined, r.tornozeloNovo).desvioHka).toBeCloseTo(0, 1)
  })
  it('altura da cunha: corda 2·L·sen(θ/2) e diferença da aproximação L·tan θ', () => {
    const c = alturaCunha(vec(0, 0), vec(60, 0), 10)
    expect(c.alturaPx).toBeCloseTo(2 * 60 * Math.sin(radianos(5)), 12)
    expect(c.alturaPx).toBeCloseTo(10.459, 3)
    expect(Math.abs(c.alturaTanPx - c.alturaPx) / c.alturaPx).toBeLessThan(0.02)
  })
  it('CORA: interseção e magnitude; regra 1 de Paley (ACA no ponto da osteotomia) não translada', () => {
    const c = cora(vec(0, 0), vec(0, 100), vec(0, 100), vec(17.6327, 200))! // 10° no nível y=100
    expect(c.ponto.x).toBeCloseTo(0, 6)
    expect(c.ponto.y).toBeCloseTo(100, 6)
    expect(c.magnitudeGraus).toBeCloseTo(10, 3)
    const t0 = translacaoNaOsteotomia(c.ponto, c.ponto, 10)
    expect(Math.hypot(t0.x, t0.y)).toBeLessThan(1e-12)
    // regra 3: ACA a 30 px do osso cria translação ≈ 2·30·sen(5°)
    const t = translacaoNaOsteotomia(c.ponto, vec(30, 100), 10)
    expect(Math.hypot(t.x, t.y)).toBeCloseTo(2 * 30 * Math.sin(radianos(5)), 9)
  })
  it('girar em torno de um ponto é rígido (distâncias preservadas)', () => {
    const a = vec(3, 4), b = vec(-7, 12), c = vec(1, 1)
    expect(dist(girarEmTorno(a, c, 33), girarEmTorno(b, c, 33))).toBeCloseTo(dist(a, b), 12)
  })
})

import { marcosDeFilmeCurto } from '../../src/planejador/nucleo/membro'
describe('AP curta de joelho', () => {
  it('eixo mecânico estimado fica a VCA graus do anatômico e do lado medial', () => {
    // fêmur anatômico vertical; joelho com medial = +x
    const f = {
      femurDiafiseProximal: vec(0, -200), femurDiafiseDistal: vec(0, -80),
      tibiaDiafiseProximal: vec(0, 80), tibiaDiafiseDistal: vec(0, 200),
      joelhoFemur: vec(0, 0), joelhoTibia: vec(0, 6),
      condiloMedial: vec(30, 0), condiloLateral: vec(-30, 0), planaltoMedial: vec(30, 6), planaltoLateral: vec(-30, 6),
    }
    const m = marcosDeFilmeCurto(f, 6)
    expect(m.quadril.x).toBeGreaterThan(0) // quadril medial ao eixo anatômico
    const a = avaliarAlinhamento(m)
    expect(a.aLDFA).toBeCloseTo(90, 9) // linha articular ⟂ eixo anatômico
    expect(a.mLDFA).toBeCloseTo(96, 9) // = aLDFA + VCA (normal: 81 + 6 ≈ 87)
    expect(a.mMPTA).toBeCloseTo(90, 9)
    expect(m.aFTA).toBeCloseTo(0 + 180 - 180, 9)
  })
})

describe('correção pela linha de carga (HTO e DFO)', () => {
  it('HTO numérico coincide com o Miniaci de alvo fixo', async () => {
    const { corrigirPorLinhaDeCarga, miniaci, pontoNoPlanalto } = await import('../../src/planejador/nucleo/osteotomia')
    const m = { quadril: vec(270, 60), joelhoFemur: vec(300, 500), joelhoTibia: vec(300, 506), tornozelo: vec(285, 900), condiloMedial: vec(268, 502), condiloLateral: vec(334, 498), planaltoMedial: vec(266, 508), planaltoLateral: vec(336, 504) }
    const dob = vec(326, 532)
    const r = corrigirPorLinhaDeCarga(m, dob, 0.625, 'tibia')
    const mi = miniaci(m.quadril, m.tornozelo, dob, pontoNoPlanalto(m.planaltoMedial, m.planaltoLateral, 0.625))
    expect(r.anguloGraus).toBeCloseTo(mi.anguloGraus, 6)
    expect(r.wblPct).toBeCloseTo(62.5, 6)
  })
  it('DFO move o joelho junto e acerta o alvo no planalto girado', async () => {
    const { corrigirPorLinhaDeCarga } = await import('../../src/planejador/nucleo/osteotomia')
    const { avaliarAlinhamento } = await import('../../src/planejador/nucleo/membro')
    // membro valgo (joelho medial ao eixo): direito, medial à esquerda da tela
    const m = { quadril: vec(330, 60), joelhoFemur: vec(300, 500), joelhoTibia: vec(300, 506), tornozelo: vec(330, 900), condiloMedial: vec(268, 502), condiloLateral: vec(334, 498), planaltoMedial: vec(266, 508), planaltoLateral: vec(336, 504) }
    expect(avaliarAlinhamento(m).desvioHka).toBeGreaterThan(0)
    const r = corrigirPorLinhaDeCarga(m, vec(272, 440), 0.5, 'femur')
    expect(r.wblPct).toBeCloseTo(50, 6)
    expect(Math.abs(avaliarAlinhamento(r.marcos).desvioHka)).toBeLessThan(1.5)
    expect(r.anguloGraus).toBeGreaterThan(3)
  })
})
