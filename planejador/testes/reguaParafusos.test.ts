import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { vec } from '../../src/planejador/nucleo/geometria'
import { simularParafuso, tabelasParafusos, type PedidoRegua } from '../../src/planejador/nucleo/reguaParafusos'
import { avisoRegua, PainelRegua } from '../../src/planejador/v2/contralateral/ReguaParafusos'

const base: PedidoRegua = {
  id: 7, entrada: vec(0, 0), oposta: vec(41, 0), tabela: tabelasParafusos.clavicula!,
  calA: vec(10, 5), calB: vec(60, 5), calMm: 25,
}
const medir = (o: Partial<PedidoRegua> = {}) => simularParafuso({ ...base, ...o })
describe('Régua de parafusos por furo', () => {
  it('distingue distância entre corticais, sugestão comercial e posição projetada da ponta', () => {
    const r = medir()!
    expect(r).toMatchObject({ largura: 20.5, escala: 0.5, mm: 24, sobra: 3.5, ponta: vec(48, 0), manual: false })
    expect(avisoRegua(r)).toContain('não avaliada')
    const html = renderToStaticMarkup(createElement(PainelRegua, { r, tabela: base.tabela, alterar() {} }))
    expect(html).toContain('aria-valuetext="24 mm"')
    expect(html).toContain('Furo 7 · corticais a 20,5 mm')
    expect(html).toContain('Estimativa do modelo')
  })
  it.each([0, -1, 1, NaN, Infinity, 200])('sem uma escala válida não simula com %s', calMm => {
    expect(medir({ calMm })).toBeNull()
  })
  it('recusa régua, segmento articular e trajetória degenerados', () => {
    expect(medir({ calA: base.calB })).toBeNull()
    expect(medir({ articulacao: [base.calA, base.calA] })).toBeNull()
    expect(medir({ oposta: base.entrada })).toBeNull()
    expect(medir({ oposta: vec(NaN, 2) })).toBeNull()
  })
  it.each([['olecrano', 39, 45], ['planalto-tibial', 79, 85], ['umero-proximal', 58, 60], ['clavicula', 34, 36]] as const)(
    '%s usa os saltos da tabela', (rota, largura, mm) => {
      const tabela = tabelasParafusos[rota]!
      expect(medir({ tabela, oposta: vec(2 * largura, 0) })?.mm).toBe(mm)
      expect(tabela.fonte).toMatch(/p+p?\. \d+/)
      expect(tabela.url).toMatch(/^https:/)
    })
  it('não inventa comprimento fora da lista nem força o maior tamanho disponível', () => {
    expect(medir({ escolha: 23 })).toMatchObject({ mm: null, estado: 'fora' })
    expect(medir({ oposta: vec(80, 0) })).toMatchObject({ mm: null, estado: 'fora' })
    expect(medir({ escolha: 20 })).toMatchObject({ mm: null, estado: 'curto', ponta: vec(40, 0) })
  })
  it('avisa no toque exato, na sobreposição e no cruzamento da superfície marcada', () => {
    for (const articulacao of [[vec(48, -1), vec(48, 1)], [vec(48, 0), vec(54, 0)], [vec(44, 0), vec(41, 0)], [vec(44, 2), vec(44, -2)]] as const) {
      const r = medir({ articulacao: [...articulacao] })!
      expect(r).toMatchObject({ estado: 'contato', mm: null, nominal: 24 })
      expect(avisoRegua(r)).toContain('Possível penetração articular')
    }
  })
  it('recalcula o contato ao mudar a seleção e preserva a medida no espelho', () => {
    const articulacao: PedidoRegua['articulacao'] = [vec(49, -1), vec(49, 1)]
    expect(avisoRegua(medir({ articulacao })!)).toContain('não exclui')
    expect(medir({ articulacao, escolha: 26 })).toMatchObject({ estado: 'contato', manual: true, mm: null })
    expect(medir({ entrada: vec(100, 0), oposta: vec(59, 0), articulacao: [vec(51, 1), vec(51, -1)], escolha: 26 }))
      .toMatchObject({ estado: 'contato', mm: null, nominal: 26, ponta: vec(48, 0) })
  })
  it('não confunde um segmento distante com o prolongamento da linha', () => {
    expect(medir({ articulacao: [vec(46, 1), vec(46, 2)] })?.estado).toBe('sem-intersecao')
    expect(medir({ articulacao: [vec(49, 0), vec(55, 0)] })?.estado).toBe('sem-intersecao')
  })
})
