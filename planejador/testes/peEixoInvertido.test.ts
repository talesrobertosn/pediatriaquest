/**
 * Ângulos de desvio do pé (HVA, IMA, HVIA, 4-5, desvio do 5º): o eixo é uma reta, então marcar os dois pontos na ordem
 * inversa não pode dar o suplementar (170° em vez de 10°) nem trocar o sinal. Bug do Tales, 15/12/2026: falange
 * distal do hálux (HVIA) "bugada".
 */
import { describe, expect, it } from 'vitest'
import { anguloHaluxValgo, anguloInterfalangico, anguloIntermetatarsal, eixoCurtoDemais } from '../../src/planejador/nucleo/pe'

const lat = { x: 1, y: 0 }
const ex = (a: [number, number], b: [number, number]) => ({ prox: { x: a[0], y: a[1] }, dist: { x: b[0], y: b[1] } })
// hálux à esquerda, dedos para cima (y cresce para baixo): a falange proximal desvia 10° para a direita (lateral)
const f1 = ex([200, 420], [200 + 150 * Math.sin(Math.PI / 18), 420 - 150 * Math.cos(Math.PI / 18)])
// distal desvia 20° (10° além da proximal)
const f2 = ex([240, 180], [240 + 90 * Math.sin(Math.PI / 9), 180 - 90 * Math.cos(Math.PI / 9)])
const f2Inv = { prox: f2.dist, dist: f2.prox }

describe('ângulos de desvio no pé', () => {
  it('HVIA: a falange distal marcada na ordem inversa dá o mesmo valor, não o suplementar', () => {
    const a = anguloInterfalangico(f1, f2, lat), b = anguloInterfalangico(f1, f2Inv, lat)
    expect(a).toBeCloseTo(10, 5)
    expect(b).toBeCloseTo(a, 5)
    expect(Math.abs(b)).toBeLessThan(90)
  })
  it('sinal preservado: desvio para medial continua negativo, também invertido', () => {
    const m1 = ex([300, 900], [236, 720]), varo = ex([200, 420], [190, 270])
    const v = anguloHaluxValgo(m1, varo, lat), vInv = anguloHaluxValgo(m1, { prox: varo.dist, dist: varo.prox }, lat)
    expect(vInv).toBeCloseTo(v, 5)
    expect(anguloIntermetatarsal(m1, ex([486, 940], [468, 680]), lat)).toBeCloseTo(anguloIntermetatarsal(m1, ex([468, 680], [486, 940]), lat), 5)
  })
  it('eixo curto demais: pontos muito próximos são sinalizados', () => {
    expect(eixoCurtoDemais(ex([0, 0], [0, -20]), f1)).toBe(true)
    expect(eixoCurtoDemais(f2, f1, 0.25)).toBe(false)
  })
})
