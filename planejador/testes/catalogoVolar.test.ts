import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { vec } from '../../src/planejador/nucleo/geometria'
import { PARAFUSOS_APTUS, PLACAS_VOLARES, placaVolar } from '../../src/planejador/nucleo/implantes/catalogo/medartisVolar'
import { geometriaVolar, IMPL_RD } from '../../src/planejador/v2/fraturas/radioVolar'

const p = {
  eixoA: vec(200, 1500), eixoB: vec(200, 900), cantoUlnar: vec(240, 600), estiloide: vec(110, 560),
  aguaVolar: vec(580, 625), eixoLA: vec(500, 1500), eixoLB: vec(500, 900), bordaVolar: vec(580, 600), bordaDorsal: vec(380, 565),
  corVol: vec(580, 1000), corDor: vec(420, 1000), pvA: vec(580, 630), pvB: vec(580, 1100),
}

describe('Placas volares Medartis APTUS', () => {
  it('identifica a referência, os furos e a página de cada linha', () => {
    expect(placaVolar().id).toBe(106)
    expect(PLACAS_VOLARES.map(m => [m.id, m.lado, m.larguraMm, m.distais + m.diafise.length, m.pagina])).toEqual([
      [106, 'Direita', 23, 11, 45], [105, 'Esquerda', 23, 11, 45],
      [124, 'Direita', 25, 10, 44], [123, 'Esquerda', 25, 10, 44],
    ])
    expect(placaVolar(106).angulos[0][0]).toEqual([-5, 0])
    expect(placaVolar(124).angulos[1][0]).toEqual([5, -5])
    expect(placaVolar(106).contorno.perfil).not.toBe(placaVolar(124).contorno.perfil)
  })

  it.each(PLACAS_VOLARES)('mostra o modelo $id no painel, perfil e medidas', m => {
    const o = { placaV: m.id, reducao: 1, aguaX: 580, aguaY: 625 }
    const html = renderToStaticMarkup(IMPL_RD.controles(o, () => {}, p, 0.1))
    for (const texto of ['Fabricante', 'Linha', 'Tamanho', '#page=' + m.pagina, '#page=' + m.paginaAngulos, '#page=42', m.contorno.frente]) expect(html).toContain(texto)
    expect(html.match(/data-fileira="1"/g)).toHaveLength(4)
    expect(html.match(/data-fileira="2"/g)).toHaveLength(m.modelo === 'FPL' ? 2 : 3)
    expect(html.includes('scale(-1 1)')).toBe(m.esquerda)
    const desenho = renderToStaticMarkup(IMPL_RD.desenho(p, 0.1, 1, o))
    expect(desenho).toContain(m.contorno.perfil)
    expect(desenho).toContain('A-4750.' + m.id)
    expect(desenho).not.toContain('NaN')
    expect(IMPL_RD.medidas(p, 0.1, o)[0].val).toBe('A-4750.' + m.id)
  })

  it('a direção não estica o perfil e as estimativas respeitam o catálogo', () => {
    const g = geometriaVolar(p, 0.1, {})
    expect(g.fim).toEqual(geometriaVolar({ ...p, pvB: vec(580, 900) }, 0.1, {}).fim)
    expect(g.r.bordaMm).toBeCloseTo(3)
    expect(g.r.distais).toHaveLength(2)
    expect(g.r.diafise).toHaveLength(4)
    for (const s of [...g.r.distais, ...g.r.diafise]) expect(PARAFUSOS_APTUS).toContain(s.comprimentoMm)
  })

  it('omite comprimentos fora do catálogo e evita moldes sem escala ou direção', () => {
    const g = geometriaVolar(p, 0.5, {})
    expect(g.r.distais.every(s => Number.isNaN(s.comprimentoMm))).toBe(true)
    expect(renderToStaticMarkup(IMPL_RD.desenho(p, NaN, 1, {}))).toBe('')
    expect(IMPL_RD.medidas({ ...p, pvB: p.pvA }, 0.1, {})).toEqual([])
  })

  it('bloqueia placa, medidas e plano sem limite confirmado ou com confirmação antiga', () => {
    const ctx = { medido: true, propria: true, escolha: {}, outro: false }
    const o = { ...IMPL_RD.opcoes, aguaX: 580, aguaY: 625 }
    for (const opc of [IMPL_RD.opcoes, { ...o, aguaY: 624 }]) {
      expect(renderToStaticMarkup(IMPL_RD.desenho(p, 0.1, 1, opc))).not.toContain('A-4750.')
      expect(IMPL_RD.medidas(p, 0.1, opc)).toEqual([])
      expect(IMPL_RD.planejar!(p, 0.1, opc, ctx)).toBeNull()
    }
    expect(IMPL_RD.medidas(p, 0.1, { ...o, reducao: 0 })).toEqual([])
    const plano = IMPL_RD.planejar!({ ...p, aguaVolar: vec(580, 670) }, 0.1, { ...o, aguaY: 670 }, ctx)
    expect(plano?.pontos.pvA.y).toBeGreaterThanOrEqual(670 - 1e-8)
    expect(plano?.escolhas[2].fonte).toContain('Green')
  })

  it('exige a marcação correspondente no punho contralateral antes de planejar nele', () => {
    const ctx = { medido: true, propria: true, escolha: {}, outro: true }
    const q = { ...p, ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k + 'C', vec(1800 - v.x, v.y)])) }
    const o = { ...IMPL_RD.opcoes, outro: 1, aguaX: 580, aguaY: 625 }
    expect(IMPL_RD.planejar!(q, 0.1, o, ctx)).toBeNull()
    const plano = IMPL_RD.planejar!(q, 0.1, { ...o, aguaXC: 1220, aguaYC: 625 }, ctx)
    expect(plano?.opcoes.ladoBom).toBe(1)
  })

  it.each(PLACAS_VOLARES)('mantém todo o contorno $id proximal ao limite mesmo girado e com a imagem invertida', m => {
    for (const sentido of [1, -1]) for (const giro of [-120, 0, 120]) {
      const inverter = (y: number) => sentido * y
      const q = Object.fromEntries(Object.entries({ ...p, aguaVolar: vec(580, 680), pvA: vec(580, 580), pvB: vec(580 + giro, 900) })
        .map(([k, v]) => [k, vec(v.x, inverter(v.y))]))
      const g = geometriaVolar(q, 0.1, { placaV: m.id })
      const [, b, , d, , f] = g.matriz.split(' ').map(Number)
      for (const par of m.contorno.perfil.slice(1, -1).split(' ')) {
        const [x, y] = par.split(',').map(Number)
        expect(inverter(b * x + d * y + f)).toBeGreaterThanOrEqual(680 - 1e-7)
      }
      expect(g.r.bordaMm).toBeCloseTo(8)
    }
  })
})
