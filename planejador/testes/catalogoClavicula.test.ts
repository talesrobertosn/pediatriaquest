import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { dist, vec } from '../../src/planejador/nucleo/geometria'
import { parafusoBicortical, parafusoCurto, planejarClavicula } from '../../src/planejador/nucleo/autoFraturas'
import { PARAFUSOS_CLAVICULA, PLACAS_CLAVICULA } from '../../src/planejador/nucleo/implantes/catalogo/medartisClavicula'
import { PARAFUSOS_APTUS } from '../../src/planejador/nucleo/implantes/catalogo/medartisVolar'
import { CFG_R12B, geoPlacaClav } from '../../src/planejador/v2/fraturas/r12b'

const impl = CFG_R12B.clavicula.implante!
const p = { ...CFG_R12B.clavicula.inicial, placaA: vec(0, 0), placaB: vec(30, 0), largB: vec(10, 10) }

describe('APTUS TriLock superior de clavícula', () => {
  it('confere códigos, comprimentos, furos e parafusos das páginas 105 e 108', () => {
    expect(PLACAS_CLAVICULA.map(m => m.id)).toEqual([21, 22, 23, 24, 25, 26, 27, 28])
    expect(PLACAS_CLAVICULA.map(m => m.comprimentoMm)).toEqual([84, 84, 106, 106, 104, 104, 103, 103])
    expect(PLACAS_CLAVICULA.map(m => m.furos)).toEqual([6, 6, 8, 8, 8, 8, 8, 8])
    expect(PARAFUSOS_CLAVICULA).toEqual(Array.from({ length: 15 }, (_, i) => 8 + 2 * i))
  })
  it('preserva o mínimo de 8 mm e não força um tamanho quando a medida sai da tabela real', () => {
    expect(parafusoBicortical(6, 2, PARAFUSOS_CLAVICULA)).toBe(8)
    expect(parafusoCurto(11, 2, PARAFUSOS_APTUS)).toBe(8)
    expect(parafusoCurto(9, 2, PARAFUSOS_APTUS)).toBeNaN()
    expect(parafusoBicortical(35, 2, PARAFUSOS_CLAVICULA)).toBeNaN()
    expect(parafusoBicortical(6)).toBe(10)
  })
  it.each(PLACAS_CLAVICULA)('preserva a referência $id na vista superior, na AP, no plano e nas medidas', m => {
    const o = { placaClav: m.id, paraf: 16 }
    const html = renderToStaticMarkup(impl.controles(o, () => {}, p, 0.1))
    for (const t of ['Fabricante', 'Linha', 'Tamanho', m.contorno, '#page=105', '#page=108']) expect(html).toContain(t)
    expect(impl.medidas(p, 0.1, o)[0].val).toBe('A-4851.' + m.id)
    expect(renderToStaticMarkup(impl.desenho(p, 0.1, 1, o))).toContain('A-4851.' + m.id)
    const g = geoPlacaClav(p, 0.1, o), gi = geoPlacaClav(p, 0.1, { ...o, inverterClav: 1 })
    expect(dist(g.contorno[0], g.contorno[1]) * 0.1).toBeCloseTo(m.comprimentoMm)
    expect(dist(g.contorno[1], g.contorno[2]) * 0.1).toBeCloseTo(3.4)
    expect(g.centros[0].x + gi.centros[0].x).toBeCloseTo(m.comprimentoMm / 0.1)
    const plano = planejarClavicula({ ...p, pontaMed: vec(510, 50), pontaLat: vec(490, 50), csA: vec(800, 0), csB: vec(250, 0) }, 0.1, m)
    expect(plano.placaA.x).toBeCloseTo(500 - m.comprimentoMm / 0.2)
    expect(plano.escolhas[0].valor).toBe(m.titulo)
    expect(plano.furos).toBe(m.furos)
  })
  it('omite comprimentos sem referência e não desenha com direção degenerada', () => {
    expect(impl.medidas(p, 0.1, { ...impl.opcoes, paraf: 13 })[2].val).toBe('—')
    expect(renderToStaticMarkup(impl.desenho({ ...p, placaA: p.placaB }, 0.1, 1, impl.opcoes))).toBe('')
  })
})
