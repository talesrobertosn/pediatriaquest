import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { dist, vec } from '../../src/planejador/nucleo/geometria'
import { fimPhilos, PHILOS, PDF_PHILOS, placaPhilos } from '../../src/planejador/nucleo/philos'
import { CFG_R10 } from '../../src/planejador/v2/fraturas/diafiseUmero'
import { SeletorPhilos } from '../../src/planejador/v2/moldes/PlacaPhilos'

const c = CFG_R10['umero-proximal']
const impl = c.implante!
const p = { ...c.inicial, ...impl.inicial }
const mm = 25 / dist(p.calA, p.calB)
const a = vec(5, 12), b = vec(30, 50)

describe('PHILOS · catálogo DePuy Synthes L182.660S v4.0, p. 1', () => {
  it.each([
    [901, 3, 90], [903, 5, 114], [919, 6, 160], [921, 8, 196], [923, 10, 232], [925, 12, 268],
  ])('441.%sS respeita comprimento, orientação e escala', (id, furos, comprimento) => {
    const placa = placaPhilos(id)!
    expect(placa).toMatchObject({ codigo: '441.' + id + 'S', furos, comprimento })
    for (const mmPx of [0.14, 0.3, 1]) {
      const fim = fimPhilos(a, b, mmPx, placa)!
      expect(dist(fim, a) * mmPx).toBeCloseTo(comprimento, 7)
      expect((fim.y - a.y) / (fim.x - a.x)).toBeCloseTo((b.y - a.y) / (b.x - a.x))
    }
    const html = renderToStaticMarkup(createElement(SeletorPhilos, { valor: id, aoMudar: () => {} }))
    for (const esperado of [placa.codigo, placa.tamanho, placa.linha, 'Fabricante', PDF_PHILOS, 'p. 1']) expect(html).toContain(esperado)
  })
  it('não projeta em escala inválida nem com os dois marcos do eixo no mesmo ponto', () => {
    for (const x of [0, NaN, Infinity, -1]) expect(fimPhilos(a, b, x, PHILOS[0])).toBeNull()
    expect(fimPhilos(a, a, 1, PHILOS[0])).toBeNull()
  })
  it('preserva a escolha no plano sem atribuir trajetórias simuladas ao fabricante', () => {
    expect(impl.opcoes.philos).toBe(901)
    const o = { ...impl.opcoes, philos: 903 }
    const plano = impl.planejar!(p, mm, o, { escolha: {}, medido: true, propria: false })
    expect(plano?.opcoes.philos).toBe(903)
    expect(plano?.escolhas.some(e => e.valor.includes('441.903S'))).toBe(true)
    expect(impl.ocultos!(o)).toContain('calcP')
    const html = renderToStaticMarkup(createElement('svg', null, impl.desenho(p, mm, 1, o)))
    expect(html).toContain('114 mm')
    expect(html).not.toContain('calcar')
    const medidas = impl.medidas(p, mm, o)
    expect(medidas[0].nota).toContain('441.903S')
    expect(medidas[0].nota).toContain('L182.660S')
    expect(medidas.some(m => String(m.rot).includes('Parafusos'))).toBe(false)
  })
  it('mantém o simulador genérico disponível e identificado separadamente', () => {
    const o = { ...impl.opcoes, philos: 0 }
    expect(impl.ocultos!(o)).not.toContain('calcP')
    const html = renderToStaticMarkup(createElement('svg', null, impl.desenho(p, mm, 1, o)))
    expect(html).toContain('forma aproximada')
    expect(html).not.toContain('PHILOS')
  })
})
