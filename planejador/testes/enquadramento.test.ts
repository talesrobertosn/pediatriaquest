import { describe, expect, it } from 'vitest'
import { enquadrarImagem } from '../../src/planejador/v2/enquadramento'

describe('radiografia inteira ao abrir', () => {
  it.each([[630, 510, 1000, 800], [1000, 3000, 700, 800], [3000, 1000, 390, 500], [1200, 2400, 320, 420]])('contém todas as bordas em %j', (l, a, w, h) => {
    const v = enquadrarImagem(l, a, w, h)
    expect(v.x).toBeLessThanOrEqual(0); expect(v.y).toBeLessThanOrEqual(0)
    expect(v.x + v.w).toBeGreaterThanOrEqual(l); expect(v.y + v.h).toBeGreaterThanOrEqual(a)
    expect(v.w / v.h).toBeCloseTo(w / h, 10)
    const yFim = (a - v.y) / v.h * h
    expect(yFim).toBeLessThan(h - Math.min(78, h / 3))
  })
  it('preserva o acesso ao eixo proximal da PA com a barra de ferramentas em duas linhas', () => {
    const v = enquadrarImagem(1538, 1600, 996, 794, 134)
    const alvoY = (1525 - v.y) / v.h * 794
    expect(alvoY + 20).toBeLessThan(794 - 134)
  })
  it('não propaga dimensões inválidas para o SVG', () => {
    expect(() => enquadrarImagem(0, 100, 300, 400)).toThrow()
    expect(() => enquadrarImagem(100, 100, NaN, 400)).toThrow()
  })
})
