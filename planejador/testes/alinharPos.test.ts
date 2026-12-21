import { describe, expect, it } from 'vitest'
import { credivel, semelhanca } from '../../src/planejador/v2/alinhar'
import { IMG_POS } from '../../src/planejador/modulos/casoSchatzkerReal'
import type { Vec } from '../../src/planejador/nucleo/geometria'
import { CFG_R12B } from '../../src/planejador/v2/fraturas/r12b'

const aplicar = (m: readonly number[], p: { x: number; y: number }) => ({ x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] })

describe('alinhar o pós-operatório real ao plano (2 pares)', () => {
  it('a semelhança leva cada ponto do pós ao seu par no pré', () => {
    const pares = { pre: [{ x: 10, y: 20 }, { x: 210, y: 20 }] as [Vec, Vec], pos: [{ x: 0, y: 0 }, { x: 0, y: 100 }] as [Vec, Vec] }
    const s = semelhanca(pares)
    expect(s.escala).toBeCloseTo(2)
    expect(s.giro).toBeCloseTo(-90)
    for (const i of [0, 1]) { const q = aplicar(s.m, pares.pos[i]); expect(q.x).toBeCloseTo(pares.pre[i].x); expect(q.y).toBeCloseTo(pares.pre[i].y) }
  })
  it('os pares postos nos dois casos reais são críveis (escala perto de 1)', () => {
    const ole = CFG_R12B.olecrano.posReal!.alinhar!
    expect(credivel(ole)).toBe(true)
    expect(semelhanca(ole).escala).toBeGreaterThan(0.9)
    expect(credivel(IMG_POS.alinhar)).toBe(true)
  })
  it('recusa registro inverossímil (escala absurda ou pontos colados)', () => {
    expect(credivel({ pre: [{ x: 0, y: 0 }, { x: 1000, y: 0 }], pos: [{ x: 0, y: 0 }, { x: 200, y: 0 }] })).toBe(false)
    expect(credivel({ pre: [{ x: 0, y: 0 }, { x: 30, y: 0 }], pos: [{ x: 0, y: 0 }, { x: 30, y: 0 }] })).toBe(false)
  })
})
