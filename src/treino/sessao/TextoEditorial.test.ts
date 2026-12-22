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
})
