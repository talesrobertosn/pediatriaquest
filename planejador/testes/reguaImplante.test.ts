import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ReguaImplante } from '../../src/planejador/v2/moldes/LegendaImplante'
import { describe, expect, it } from 'vitest'
import { posicionarRotulos, reguaDoVisor } from '../../src/planejador/v2/moldes/regua'

describe('Régua de tela e rótulos da placa', () => {
  it('mantém a proporção da escala ao aproximar e afastar a imagem', () => {
    for (const zoom of [0.1, 0.9, 1, 2, 8]) {
      const r = reguaDoVisor(0.35, zoom)!
      expect(r.largura).toBeLessThanOrEqual(100)
      expect(r.largura * 0.35 / zoom).toBeCloseTo(r.mm)
    }
  })
  it('sinaliza na régua quando a escala é estimada ou de exemplo', () => {
    const render = (escala: 'medida' | 'estimada' | 'exemplo') =>
      renderToStaticMarkup(createElement(ReguaImplante, { mmPx: 0.2, zoom: 1, escala }))
    expect(render('estimada')).toContain('20 mm (escala estimada)')
    expect(render('exemplo')).toContain('20 mm de exemplo')
    expect(render('medida')).toContain('20 mm</span>')
  })
  it('omite a régua sem escala válida', () => {
    for (const x of [0, -1, NaN, Infinity]) {
      expect(reguaDoVisor(x, 1)).toBeUndefined()
      expect(reguaDoVisor(1, x)).toBeUndefined()
    }
  })
  it('distingue parafusos com o mesmo comprimento sem sobrepor os rótulos', () => {
    const entradas = ['A', 'B', 'C'].map((id, i) => ({ id, mm: 58, esquerda: true, p: { x: 200, y: 475 + i } }))
    const r = posicionarRotulos(entradas, 1, 600, 480)
    expect(r.map(t => t.id)).toEqual(['A', 'B', 'C'])
    expect(r.map(t => t.mm)).toEqual([58, 58, 58])
    expect(r[2].y).toBeLessThan(480)
    expect(r[1].y - r[0].y).toBeGreaterThanOrEqual(20)
    expect(r[2].y - r[1].y).toBeGreaterThanOrEqual(20)
    expect(r.map(t => t.p)).toEqual(entradas.map(t => t.p))
  })
})
