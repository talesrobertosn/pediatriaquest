import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { TextoEditorial } from './TextoEditorial'

const html = (texto: string) => renderToStaticMarkup(createElement(TextoEditorial, { texto }))

describe('TextoEditorial', () => {
  it('mostra a fonte do livro como etiqueta própria', () => {
    const saida = html('A alta é ato do médico [[Tratado SBP, cap. 5, p. 43]]. ==Leve isto.==')
    expect(saida).toContain('<cite class="te-fonte">')
    expect(saida).toContain('Tratado SBP, cap. 5, p. 43</cite>')
    expect(saida).not.toContain('[[')
    expect(saida).toContain('<mark class="te-destaque">Leve isto.</mark>')
  })
  it('aceita a etiqueta de fonte dentro de tabela e de lista', () => {
    const saida = html('| Momento | Conduta |\n|---|---|\n| Pedido | Reavaliar [[cap. 5, p. 45]] |\n\n- item [[p. 44]]')
    expect(saida.match(/te-fonte"/g)?.length).toBe(2)
  })
  it('mostra o trecho do livro num quadro próprio', () => {
    const saida = html('> **No livro:** "Não existe documento com valor jurídico." [[cap. 5, p. 45]]')
    expect(saida).toContain('te-nota--livro')
    expect(saida).not.toContain('No livro:')
    expect(saida).toContain('te-fonte')
  })
  it('mostra a figura do livro com a legenda de fonte', () => {
    const saida = html('Veja a Parte I.\n\n![Fonte: Pronto-Socorro, cap. 83, Fig. 1, p. 10. Parte I em quatro linhas.](figuras/etica/usp-83-1.jpeg)')
    expect(saida).toContain('<figure class="te-figura">')
    expect(saida).toContain('figuras/etica/usp-83-1.jpeg')
    expect(saida).toContain('<figcaption>Fonte: Pronto-Socorro')
  })
  it('não aceita imagem de fora de public/figuras', () => {
    expect(html('![x](https://exemplo.com/a.jpeg)')).not.toContain('<img')
  })
})
