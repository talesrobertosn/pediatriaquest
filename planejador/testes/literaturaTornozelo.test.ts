import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { REFERENCIAS_TORNOZELO as R } from '../../src/planejador/nucleo/tornozelo'
import { EvidenciaTornozelo } from '../../src/planejador/v2/fraturas/EvidenciaTornozelo'
import laudo from '../../docs/planejador/conteudo/laudo/tornozelo.json'
import ajuda from '../../docs/planejador/conteudo/ajuda/tornozelo.json'

describe('Fontes do tornozelo', () => {
  it('separa as projeções, a carga e a precisão do método', () => {
    const html = renderToStaticMarkup(createElement(EvidenciaTornozelo, { marcar: true }))
    expect(html).toContain('6 mm ou 42%')
    expect(html).toContain('mortise, acima de 1 mm')
    expect(html).toContain('0,871 sem carga e 0,766 com carga')
    expect(html).not.toContain('Weber B')
    const final = renderToStaticMarkup(createElement(EvidenciaTornozelo))
    expect(final).toContain('não exclui lesão')
    expect(final).toContain('conferir')
  })
  it('mantém os intervalos observados sem transformar a média em corte', () => {
    expect(R.talocruralPerpendicularGraus).toMatchObject({valor: 78.5, faixa: [75, 86]})
    expect(R.diferencaTalocruralGraus).toMatchObject({valor: 1.3, faixa: [0, 4]})
    expect(ajuda.find(a => a.id === '2.5-angulo-talocrural')?.referencia?.texto).toContain('78,5°')
  })
  it('não aplica corte de AP à mortise nem de estresse à imagem sem estresse', () => {
    for (const id of ['2.1-espaco-medial','2.4-sobreposicao-tibiofibular','2.5-angulo-talocrural'] as const) {
      expect(laudo.medidas[id].faixas.map(f => f.status)).toEqual(['sem-referencia'])
    }
  })
})
