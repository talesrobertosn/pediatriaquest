import { beforeAll, describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { dist, vec } from '../../src/planejador/nucleo/geometria'
import { comprimentoProjetado, contornoProjetado } from '../../src/planejador/nucleo/moldeProjetado'
import { CFG_R12B } from '../../src/planejador/v2/fraturas/r12b'
import { CFG_MAO } from '../../src/planejador/v2/fraturas/mao'
import { MOLDES_PROJECAO } from '../../src/planejador/v2/fraturas/moldesProjecao'
import { carregarLaudos, laudoDe } from '../../src/planejador/v2/laudo/dados'
import { casoDe } from '../../src/planejador/v2/catalogo/casos'
import { planejarEscafoide, type MarcosEscafoide } from '../../src/planejador/nucleo/autoImplante'
import { ROTAS } from '../../src/planejador/v2/areas'

beforeAll(async () => {
  await Promise.all(Object.keys(ROTAS).map(carregarLaudos))
})

const ctx = { escolha: {}, medido: true, propria: true, largura: 1000, altura: 1000 }
const mm = 0.1

describe('Moldes em projeção', () => {
  it('a curva passa pela marca intermediária e a escala afeta o comprimento do mesmo traço', () => {
    const a = vec(0, 0), b = vec(4, 3), m = vec(2, 8)
    expect(comprimentoProjetado(contornoProjetado(a, b), 2)).toBe(10)
    const curva = contornoProjetado(a, b, m)
    expect(curva[curva.length >> 1]).toEqual(m)
    expect(comprimentoProjetado(curva, 2)).toBeGreaterThan(10)
    expect(comprimentoProjetado(curva, 2)).toBeCloseTo(comprimentoProjetado(curva, 1) * 2)
  })
  for (const [id, c] of Object.entries(MOLDES_PROJECAO)) {
    const impl = c.implante!, plano = impl.planejar!, p = c.inicial, chaves = c.outroLado!.chaves
    it(id + ' exige imagem própria, escala e marcos distintos', () => {
      expect(casoDe(c.rota, id.split(':')[1])?.id).toBe(id)
      expect(CFG_R12B[id].imagens).toEqual([])
      expect(plano(p, mm, {}, { ...ctx, medido: false })).toBeNull()
      expect(plano(p, NaN, {}, ctx)).toBeNull()
      expect(plano({}, mm, {}, ctx)).toBeNull()
      expect(plano({ ...p, [chaves[0]]: p[chaves[chaves.length > 4 ? 1 : 2]] }, mm, {}, ctx)).toBeNull()
    })
    it(id + ' só exibe comprimentos calibrados, sem aplicar o laudo de outra técnica', () => {
      expect(laudoDe(c.rota)).not.toBeNull()
      expect(laudoDe(id)).toBeNull()
      expect(c.medidas(p, mm, false, {})).toEqual([])
      const cartoes = c.medidas(p, mm, true, {})
      expect(cartoes.length).toBeGreaterThan(0)
      for (const m of cartoes) {
        expect(m.un).toBe('mm')
        expect(m.nota).toBe('Comprimento projetado')
        expect(Number(m.val.replace(',', '.'))).toBeGreaterThan(0)
      }
    })
    it(id + ' mede a redução marcada, escreve o comprimento no molde e informa a fonte', () => {
      const r = plano(p, mm, {}, ctx)!
      expect(r.opcoes.reserva).toBe(1)
      expect(r.escolhas.some(e => e.fonte?.includes('RW'))).toBe(true)
      expect(r.escolhas.some(e => e.regra.includes('regra do modelo, sem fonte'))).toBe(true)
      const svg = renderToStaticMarkup(impl.desenho({ ...p, ...r.pontos }, mm, 1, r.opcoes))
      for (const item of r.resumo) expect(svg).toContain(item.val + ' mm')
      expect(svg).not.toContain('NaN')
    })
    it(id + ' usa o outro lado inteiro e conserva a escala ao espelhar', () => {
      const q = { ...p }
      for (const k of chaves) q[k + 'C'] = vec(1000 - p[k].x, p[k].y)
      const r = plano(q, mm, {}, { ...ctx, outro: true })!
      expect(r.opcoes.ladoBom).toBe(1)
      expect(r.opcoes.espelhar).toBe(0)
      for (const k of chaves) expect(dist(r.pontos['molde_' + k], p[k])).toBeCloseTo(0)
      q[chaves[0] + 'C'] = vec(0, 0)
      expect(plano(q, mm, {}, { ...ctx, outro: true })!.opcoes.reserva).toBe(1)
    })
  }
  it('a pelve devolve só a placa, sem trajetória', () => {
    const c = CFG_R12B['acetabulo:molde']
    const r = c.implante!.planejar!(c.inicial, mm, {}, ctx)!
    expect(Object.keys(r.pontos)).toEqual(['molde_bordaA', 'molde_bordaB', 'molde_bordaC'])
    expect(r.avisos.join(' ')).toContain('TC')
  })
  it('a prévia infantil não altera a entrada, a ponta nem o diâmetro marcados', () => {
    const c = CFG_R12B['supracondiliana:laterais'], p = { ...c.inicial, ent1: vec(700, 890) }
    const r = c.implante!.planejar!(p, mm, { diam: 20 }, ctx)!
    expect(r.pontos).toEqual({ aE: p.ent1, aP: p.fim1, bE: p.ent2, bP: p.fim2 })
    expect(r.opcoes.diam).toBe(20)
    expect(r.resumo.some(x => x.rot.includes('cruzam'))).toBe(true)
  })
  it('escafoide: fecha o degrau só uma vez e respeita o lado são', () => {
    const c = CFG_MAO.escafoide, p = { ...c.inicial }
    const plano = c.implante!.planejar!
    const antes = planejarEscafoide(p as unknown as MarcosEscafoide, 0.06)
    const r = plano(p, 0.06, {}, ctx)!
    expect(r.pontos).toEqual({ pE: antes.entrada, pS: antes.saida })
    expect(r.opcoes.comp).toBe(antes.comprimentoMm)
    for (const k of c.outroLado!.chaves) p[k + 'C'] = vec(1000 - p[k].x, p[k].y)
    expect(plano(p, 0.06, {}, { ...ctx, outro: true })!.opcoes.ladoBom).toBe(1)
    expect(plano(p, 0.001, {}, ctx)).toBeNull()
  })
})
