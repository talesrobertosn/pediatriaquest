import { describe, expect, it } from 'vitest'
import {
  comprimentos, compor, cronograma, determinante, erroPose, hexapodeSimetrico, IDENT, inverter, jacobiano, matvec,
  noReferencialDoAnel, normV, poseDeComprimentos, rotXYZ, transformacaoDeformidade, transpose, type Pose, type V,
} from '../../src/planejador/nucleo/hexapode'

// Mesma geometria sintética da bancada Python (bench/hexapode/teste_hexapode.py):
// os valores esperados abaixo vieram de lá, então este teste confere as duas implementações.
const H = hexapodeSimetrico(77.5, 77.5, 8, 8)
const NEUTRO: Pose = { r: IDENT, t: [0, 0, 150] }

describe('hexápode (Stewart 6-6), conferido com a bancada Python', () => {
  it('neutro: 6 barras iguais = 160,845984 mm', () => {
    for (const L of comprimentos(H, NEUTRO)) expect(L).toBeCloseTo(160.845984, 6)
  })
  it('pose conhecida: mesmos comprimentos do Python e volta pela direta', () => {
    const p: Pose = { r: rotXYZ(5, -10, 15), t: [6, -4, 140] }
    const L = comprimentos(H, p)
    const py = [148.674, 168.6991, 157.2242, 149.3169, 129.6849, 161.5177]
    L.forEach((x, i) => expect(x).toBeCloseTo(py[i], 3))
    const r = poseDeComprimentos(H, L)
    const e = erroPose(r.pose, p)
    expect(e.graus).toBeLessThan(1e-9)
    expect(e.mm).toBeLessThan(1e-9)
    expect(r.iteracoes).toBeLessThanOrEqual(6)
  })
  it('200 poses aleatórias (±25°, ±20 mm) voltam pela direta', () => {
    let s = 42
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1
    for (let k = 0; k < 200; k++) {
      const p: Pose = { r: rotXYZ(25 * rnd(), 25 * rnd(), 25 * rnd()), t: [20 * rnd(), 20 * rnd(), 150 + 20 * rnd()] }
      const e = erroPose(poseDeComprimentos(H, comprimentos(H, p)).pose, p)
      expect(e.graus + e.mm).toBeLessThan(1e-8)
    }
  })
  it('Jacobiano analítico = diferenças finitas', () => {
    const p: Pose = { r: rotXYZ(3, 7, -4), t: [2, 1, 145] }
    const J = jacobiano(H, p)
    const h = 1e-6
    const L0 = comprimentos(H, p)
    for (let c = 0; c < 3; c++) {
      const t = [...p.t] as V; t[c] += h
      const L1 = comprimentos(H, { r: p.r, t })
      for (let i = 0; i < 6; i++) expect((L1[i] - L0[i]) / h).toBeCloseTo(J[i][c], 5)
    }
  })
  it('alerta de singularidade: anel girado 90° em z zera o determinante', () => {
    expect(Math.abs(determinante(jacobiano(H, NEUTRO)))).toBeGreaterThan(1e5)
    expect(Math.abs(determinante(jacobiano(H, { r: rotXYZ(0, 0, 90), t: [0, 0, 150] })))).toBeLessThan(1e-6)
  })
  it('deformidade em 6 eixos: a origem anda exatamente a translação informada', () => {
    const d = transformacaoDeformidade({ angCoronal: 12, angSagital: -8, rotAxial: 10, transML: 5, transAP: -3, transAxial: -10 })
    const origem: V = [4, -6, 60]
    const def = compor(noReferencialDoAnel(d, origem), NEUTRO)
    const qMovel = matvec(transpose(NEUTRO.r), [origem[0] - 150 * 0, origem[1], origem[2] - 150])
    const pos = matvec(def.r, qMovel)
    const desloc = [pos[0] + def.t[0] - origem[0], pos[1] + def.t[1] - origem[1], pos[2] + def.t[2] - origem[2]]
    expect(desloc[0]).toBeCloseTo(5, 9)
    expect(desloc[1]).toBeCloseTo(-3, 9)
    expect(desloc[2]).toBeCloseTo(-10, 9)
    const ida = compor(inverter(def), def)
    expect(erroPose(ida, { r: IDENT, t: [0, 0, 0] }).graus).toBeLessThan(1e-9)
  })
  it('cronograma didático: 20 dias (30 mm) e 27 dias (60 mm) a 1 mm/dia, como no Python', () => {
    const d = transformacaoDeformidade({ angCoronal: 12, angSagital: -8, rotAxial: 10, transML: 5, transAP: -3, transAxial: -10 })
    const origem: V = [4, -6, 60]
    const def = compor(noReferencialDoAnel(d, origem), NEUTRO)
    const qOrigem: V = [4, -6, -90]
    const c30 = cronograma(H, def, NEUTRO, [[qOrigem[0] + 30, qOrigem[1], qOrigem[2]]], 1)
    const c60 = cronograma(H, def, NEUTRO, [[qOrigem[0] + 60, qOrigem[1], qOrigem[2]]], 1)
    expect(c30.dias).toBe(20)
    expect(c60.dias).toBe(27)
    expect(c30.deslocMaxPorDia).toBeLessThanOrEqual(1 + 1e-9)
    expect(c30.deslocMaxPorDia).toBeCloseTo(0.9576, 3)
    expect(c30.maiorVariacaoBarra).toBeCloseTo(1.268, 2) // a barra passa de 1 mm/dia: a taxa vale no ponto, não na barra
    expect(c30.barrasQueInvertem).toBe(2)
    c30.comprimentos[c30.dias].forEach((L) => expect(L).toBeCloseTo(160.845984, 6))
    expect(normV([1, 0, 0])).toBe(1)
  })
})
