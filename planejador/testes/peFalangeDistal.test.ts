/**
 * Caso pronto do hálux valgo (#/pe, "Hallux valgus und Digitus superductus 53W", Hellerhoff): os pontos da falange
 * distal (base e ponta) foram refeitos com zoom em 15/12/2026. Antes a base ficava no tubérculo medial, acima da
 * interfalângica, e a ponta na cortical medial do tufo: o eixo subia quase vertical, rente à borda do osso, e o HVIA
 * dava cerca de 4°. Agora a base é o centro da superfície articular proximal e a ponta o centro do tufo.
 */
import { describe, expect, it } from 'vitest'
import { CFG_PE } from '../../src/planejador/v2/fraturas/pe'
import { anguloHaluxValgo, anguloInterfalangico } from '../../src/planejador/nucleo/pe'
import { sub } from '../../src/planejador/nucleo/geometria'

describe('hálux valgo, caso pronto: falange distal', () => {
  const p = CFG_PE.pe.inicial
  const lat = sub(p.m2B, p.m1B)
  const f1 = { prox: p.f1A, dist: p.f1B }, f2 = { prox: p.f2A, dist: p.f2B }

  it('HVIA plausível para um hálux valgo com valgo interfalângico', () => {
    const hvia = anguloInterfalangico(f1, f2, lat)
    expect(hvia).toBeGreaterThan(10)
    expect(hvia).toBeLessThan(25)
    expect(hvia).toBeCloseTo(16.4, 0)
  })

  it('a base fica na interfalângica (acima da cabeça da proximal) e a ponta é distal e lateral a ela', () => {
    // a ponta da falange distal fica mais lateral (x maior: hálux à esquerda) e mais distal (y menor) que a base
    expect(p.f2B.x).toBeGreaterThan(p.f2A.x + 30)
    expect(p.f2A.y - p.f2B.y).toBeGreaterThan(90)
    // a base da distal fica logo além da cabeça da proximal, não 60 px acima dela
    expect(p.f1B.y - p.f2A.y).toBeLessThan(70)
  })

  it('o HVA do caso não muda com a correção da falange distal', () => {
    const hva = anguloHaluxValgo({ prox: p.m1A, dist: p.m1B }, f1, lat)
    expect(hva).toBeGreaterThan(25)
  })
})
