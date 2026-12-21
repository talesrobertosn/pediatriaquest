import { describe, expect, it } from 'vitest'
import { girar, radianos, vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { avaliarAlinhamento, type MarcosMembro } from '../../src/planejador/nucleo/membro'
import { planejarATJ } from '../../src/planejador/nucleo/atj'

// mesmo membro sintético dos testes de alinhamento (joelho direito, medial = +x)
function membro(ldfa: number, mpta: number, opts: { giro?: number; espelhar?: boolean; desnivelMedialFemur?: number } = {}): MarcosMembro {
  const aF = radianos(ldfa)
  const H = vec(-450 * Math.cos(aF), -450 * Math.sin(aF))
  const med = vec(1, 0)
  const dirT = girar(med, radianos(mpta))
  const Kt = vec(0, 6)
  let m: MarcosMembro = {
    quadril: H, joelhoFemur: vec(0, 0), joelhoTibia: Kt, tornozelo: vec(Kt.x + 400 * dirT.x, Kt.y + 400 * dirT.y),
    condiloMedial: vec(30, opts.desnivelMedialFemur ?? 0), condiloLateral: vec(-30, 0), planaltoMedial: vec(30, 6), planaltoLateral: vec(-30, 6),
  }
  const g = radianos(opts.giro ?? 0)
  const tf = (p: Vec) => { const q = girar(vec(opts.espelhar ? -p.x : p.x, p.y), g); return vec(q.x + 500, q.y + 900) }
  m = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, tf(v as Vec)])) as unknown as MarcosMembro
  return m
}
const mm = 0.5
const base = { espessuraFemoralDistalMm: 9, espessuraTibialMm: 10 }

describe('ATJ 2D coronal', () => {
  it('mecânico: componentes a 90°/90°, HKA previsto 180°, ressecções conferem com a geometria', () => {
    const m = membro(87, 85) // varo 2°
    const p = planejarATJ(m, { filosofia: 'mecanico', ...base }, mm)
    expect(p.femur.anguloComponente).toBeCloseTo(90, 9)
    expect(p.tibia.anguloComponente).toBeCloseTo(90, 9)
    expect(p.hkaPrevisto).toBeCloseTo(180, 9)
    // com o corte femoral 3° mais valgo que a linha nativa (87→90), o côndilo DISTAL saliente é o medial? verificar pelo maior = espessura
    expect(Math.max(p.femur.ressecaoMedialMm, p.femur.ressecaoLateralMm)).toBeCloseTo(9, 9)
    expect(Math.max(p.tibia.ressecaoMedialMm, p.tibia.ressecaoLateralMm)).toBeCloseTo(10, 9)
    // diferença entre côndilos = largura (60 px = 30 mm) × tan(3°)
    expect(Math.abs(p.femur.ressecaoMedialMm - p.femur.ressecaoLateralMm)).toBeCloseTo(60 * mm * Math.tan(radianos(3)) * Math.cos(0), 1)
  })
  it('cinemático: componentes copiam as linhas nativas, ressecções iguais à espessura nos dois lados', () => {
    const m = membro(86, 84)
    const p = planejarATJ(m, { filosofia: 'cinematico', ...base }, mm)
    expect(p.femur.anguloComponente).toBeCloseTo(86, 8)
    expect(p.tibia.anguloComponente).toBeCloseTo(84, 8)
    expect(p.femur.ressecaoMedialMm).toBeCloseTo(9, 8)
    expect(p.femur.ressecaoLateralMm).toBeCloseTo(9, 8)
    expect(p.desvioHkaPrevisto).toBeCloseTo(avaliarAlinhamento(m).aHKA, 8)
  })
  it('cinemático compensa desgaste: o lado gasto ressecciona menos osso', () => {
    // côndilo medial 2 mm (4 px) mais curto por desgaste
    const m = membro(87, 87, { desnivelMedialFemur: -4 })
    const p = planejarATJ(m, { filosofia: 'cinematico', ...base, desgasteFemurMedialMm: 2, mLDFAComponente: 87 }, mm)
    expect(p.femur.ressecaoLateralMm).toBeCloseTo(9, 6)
    expect(p.femur.ressecaoMedialMm).toBeCloseTo(7, 6)
  })
  it('cinemático restrito: limita cada osso e o HKA', () => {
    const m = membro(92, 80) // aHKA −12: varo constitucional acentuado
    const p = planejarATJ(m, { filosofia: 'cinematico-restrito', ...base, limiteOssoGraus: 5, limiteHkaGraus: 3 }, mm)
    expect(p.restricaoAplicada).toBe(true)
    expect(Math.abs(p.desvioHkaPrevisto)).toBeLessThanOrEqual(3 + 1e-9)
    expect(p.femur.anguloComponente).toBeGreaterThanOrEqual(85 - 1e-9)
    expect(p.tibia.anguloComponente).toBeGreaterThanOrEqual(85 - 1e-9)
  })
  it('independe de rotação e espelhamento da imagem', () => {
    const a = planejarATJ(membro(86, 84), { filosofia: 'mecanico', ...base }, mm)
    for (const o of [{ giro: 25 }, { espelhar: true }, { giro: -15, espelhar: true }]) {
      const b = planejarATJ(membro(86, 84, o), { filosofia: 'mecanico', ...base }, mm)
      expect(b.femur.ressecaoMedialMm).toBeCloseTo(a.femur.ressecaoMedialMm, 8)
      expect(b.tibia.ressecaoLateralMm).toBeCloseTo(a.tibia.ressecaoLateralMm, 8)
      expect(b.hkaPrevisto).toBeCloseTo(a.hkaPrevisto, 8)
    }
  })
  it('sempre declara que partes moles não são avaliadas', () => {
    const p = planejarATJ(membro(87, 87), { filosofia: 'anatomico', ...base }, mm)
    expect(p.alertas.some((t) => /partes moles/.test(t))).toBe(true)
  })
})

describe('Vendittoli, figura 6 · alinhamento cinemático restrito', () => {
  it.each([
    [90, 86, 90, 87], // o desvio excede o limite global, preserva o fêmur
    [91, 85, 91, 88], // limite tibial exato
    [92, 80, 90, 87], // varo além do limite tibial, fêmur muda no máximo 2°
    [80, 90, 85, 88], // valgo além do limite femoral
    [87, 87, 87, 87], // sem restrição
  ])('mLDFA %i e mMPTA %i resultam em %i e %i', (ldfa, mpta, femur, tibia) => {
    for (const opts of [{}, { espelhar: true, giro: 32 }]) {
      const plano = planejarATJ(membro(ldfa, mpta, opts), { ...base, filosofia: 'cinematico-restrito' }, mm)
      expect(plano.femur.anguloComponente).toBeCloseTo(femur, 8)
      expect(plano.tibia.anguloComponente).toBeCloseTo(tibia, 8)
    }
  })
})
