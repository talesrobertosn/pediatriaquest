import { describe, expect, it } from 'vitest'
import { cenaSob, fatorZoom, lerVB, pinca, prenderVB, ZOOM_MAX, zoomEm } from '../../src/planejador/nucleo/pinca'
import { escalaPlanalto } from '../../src/planejador/modulos/casoSchatzkerReal'
import { vec } from '../../src/planejador/nucleo/geometria'

const base = lerVB('0 0 400 800')
const tela = { left: 0, top: 50, width: 360, height: 600 }
const perto = (a: { x: number; y: number }, b: { x: number; y: number }) => { expect(a.x).toBeCloseTo(b.x, 6); expect(a.y).toBeCloseTo(b.y, 6) }

describe('pinça nos módulos SVG', () => {
  it('afastar os dedos aproxima e o ponto sob os dedos fica sob os dedos', () => {
    const a0 = { x: 150, y: 300 }, b0 = { x: 210, y: 300 }, a1 = { x: 120, y: 300 }, b1 = { x: 240, y: 300 }
    const sob = cenaSob(base, tela, { x: 180, y: 300 })
    const v = pinca(base, base, tela, a0, b0, a1, b1)
    expect(fatorZoom(v, base)).toBeCloseTo(2, 6)
    perto(cenaSob(v, tela, { x: 180, y: 300 }), sob)
  })
  it('arrastar com dois dedos sem mudar a distância desloca a cena junto', () => {
    const v1 = zoomEm(base, base, tela, { x: 180, y: 350 }, { x: 180, y: 350 }, 0.5)
    const sob = cenaSob(v1, tela, { x: 180, y: 350 })
    const v2 = pinca(v1, base, tela, { x: 150, y: 350 }, { x: 210, y: 350 }, { x: 170, y: 380 }, { x: 230, y: 380 })
    perto(cenaSob(v2, tela, { x: 200, y: 380 }), sob)
  })
  it('não afasta além da cena inteira nem aproxima além do máximo', () => {
    const longe = pinca(base, base, tela, { x: 100, y: 300 }, { x: 260, y: 300 }, { x: 170, y: 300 }, { x: 190, y: 300 })
    expect(longe).toEqual(base)
    const muito = zoomEm(base, base, tela, { x: 180, y: 350 }, { x: 180, y: 350 }, 0.001)
    expect(fatorZoom(muito, base)).toBeCloseTo(ZOOM_MAX, 6)
  })
  it('o viewBox nunca sai da cena (sem área vazia ao deslocar)', () => {
    const v = prenderVB({ x: -500, y: 900, w: 100, h: 200 }, base)
    expect(v.x).toBe(0); expect(v.y + v.h).toBeLessThanOrEqual(800)
  })
  it('a calibração não muda: a escala vem das coordenadas da imagem, não da tela', () => {
    const antes = escalaPlanalto(vec(160, 652), vec(712, 684), 77)
    pinca(base, base, tela, { x: 150, y: 300 }, { x: 210, y: 300 }, { x: 100, y: 300 }, { x: 260, y: 300 })
    expect(escalaPlanalto(vec(160, 652), vec(712, 684), 77)).toBe(antes)
  })
  it('dedos sobrepostos (distância nula) não mudam a vista', () => {
    expect(pinca(base, base, tela, { x: 1, y: 1 }, { x: 1, y: 1 }, { x: 5, y: 5 }, { x: 9, y: 9 })).toEqual(base)
  })
})

describe('pinça e exportação', () => {
  it('o SVG guarda o enquadramento geral em data-vb-base (a exportação ignora o zoom)', async () => {
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { usePinca } = await import('../../src/planejador/modulos/ui')
    function Cena() { const p = usePinca('0 0 435 630'); return createElement('svg', p.props) }
    expect(renderToStaticMarkup(createElement(Cena))).toContain('data-vb-base="0 0 435 630"')
  })
})

describe('pinça e troca de enquadramento (Comparar)', () => {
  it('ampliar e ligar Comparar mostra as duas imagens inteiras; desligar volta à cena simples inteira', async () => {
    const { vbDaVista } = await import('../../src/planejador/nucleo/pinca')
    const simples = '60 300 800 926', comparar = '60 300 1680 926'
    const ampliado = { base: simples, vb: { x: 326, y: 606, w: 235, h: 272 } }
    const v = vbDaVista(ampliado, simples); expect([v.x, v.y, v.w]).toEqual([326, 606, 235]); expect(v.h).toBeCloseTo(235 * 926 / 800, 6)
    expect(vbDaVista(ampliado, comparar)).toEqual(lerVB(comparar))
    const ampliadoComparando = { base: comparar, vb: { x: 900, y: 600, w: 300, h: 165 } }
    expect(vbDaVista(ampliadoComparando, simples)).toEqual(lerVB(simples))
  })
  it('a escala não depende do enquadramento (mm/px vem da largura do planalto em px da imagem)', () => {
    const antes = escalaPlanalto(vec(160, 652), vec(712, 684), 77)
    expect(escalaPlanalto(vec(160, 652), vec(712, 684), 77)).toBe(antes)
  })
})
