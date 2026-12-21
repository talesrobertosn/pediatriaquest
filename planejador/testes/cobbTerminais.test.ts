import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactElement } from 'react'
import { vec } from '../../src/planejador/nucleo/geometria'
import { CFG_R14 } from '../../src/planejador/v2/fraturas/r14'
import { CASOS } from '../../src/planejador/v2/catalogo/casos'

const rapido = CFG_R14['coluna:cobb'], comparar = CFG_R14['coluna:cobb-terminais']
const marcar = (graus: number[]) => {
  const p = { ...comparar.inicial }
  comparar.etapas.slice(1, -1).forEach((e, i) => {
    const [a, b] = e.marcos
    p[a] = vec(20, 100 * (i + 1))
    p[b] = vec(60, p[a].y - 40 * Math.tan(graus[i] * Math.PI / 180))
  })
  return p
}
const pontos = marcar([15, 6, 4, -3, -6, -8])

describe('Cobb coronal sem planejamento de implante', () => {
  it('mantém a via de quatro pontos e oferece comparação no catálogo', () => {
    expect(CASOS.filter(c => c.rota === 'coluna' && c.caso?.startsWith('cobb')).map(c => c.caso)).toEqual(['cobb', 'cobb-terminais'])
    for (const c of [rapido, comparar]) {
      expect(c.implante).toBeUndefined()
      expect(c.semImagem?.titulo).toContain('em pé')
      expect(c.etapas.slice(1, -1).every(e => e.marcos.length === 2 && e.vista === 'PA')).toBe(true)
      const guia = renderToStaticMarkup(c.controlesMarcar!({}, () => {}, true) as ReactElement)
      expect(guia).toContain('Tachdjian')
      expect(guia).toContain('Campbell')
      expect(guia).toContain('5 a 7°')
      expect(guia).toContain('v-conferir')
    }
    expect(rapido.etapas.slice(1, -1).flatMap(e => e.marcos)).toEqual(['supA', 'supB', 'infA', 'infB'])
    const l = rapido.medidas({ supA: pontos.v1sA, supB: pontos.v1sB, infA: pontos.v3iB, infB: pontos.v3iA }, NaN, false, {})[0]
    expect(l.val).toBe('23,0')
    expect(l.nota).toContain('da imagem')
  })
  it('sugere o par sem publicar o ângulo e segue a escolha explícita do usuário', () => {
    const ler = (par: number) => comparar.medidas(pontos, NaN, false, { par })
    expect(ler(0)).toMatchObject([{ rot: 'Par sugerido', val: '1 e 3' }])
    expect(ler(13)).toMatchObject([{ rot: 'Cobb', val: '23,0' }, { val: '1 e 3' }])
    expect(ler(12)[0].val).toBe('18,0')
    expect(ler(23)[0].val).toBe('12,0')
    expect(comparar.extras!(pontos, 1, 1, 'conferir', '', false, { par: 0 })).toBeNull()
  })
  it('só libera o laudo para os três pares confirmados e válidos', () => {
    const pendente = (par: number, p = pontos) => comparar.laudoPendente?.(comparar.medidas(p, NaN, false, { par }))
    expect(pendente(0)).toBe(true)
    for (const par of [12, 13, 23]) expect(pendente(par)).toBe(false)
    expect(pendente(13, { ...pontos, v1sB: pontos.v1sA })).toBe(true)
    expect(pendente(0)).toBe(true)
  })
  it('recusa platôs degenerados, invertidos e sugestão sem duas terminais distintas', () => {
    for (const p of [{ ...pontos, v2sB: pontos.v2sA }, { ...pontos, v1sA: pontos.v3iA, v1sB: pontos.v3iB }]) {
      expect(comparar.medidas(p, 1, false, { par: 13 })[0].val).toBe('—')
    }
    for (const p of [marcar([0, 0, 0, 0, 0, 0]), marcar([2, 1, 18, -9, 2, 1])]) {
      expect(comparar.medidas(p, 1, false, {})[0].nota).toContain('Sem sugestão')
    }
    expect(rapido.medidas(rapido.inicial, 1, false, {})[0].val).toBe('0,0')
  })
})
