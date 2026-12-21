import { describe, expect, it } from 'vitest'
import { nomePonto, valorFalado } from '../../src/planejador/v2/acessibilidade'

describe('Acessibilidade na marcação', () => {
  it('anuncia a ordem e mantém o número da referência em um recorte de pontos', () => {
    expect(nomePonto('cortical medial', 3, 7)).toBe('Ponto 3 de 7, cortical medial')
    expect(nomePonto('colo', 1, 2, 5)).toBe('Ponto 1 de 2, marcador 5, colo')
    expect(nomePonto('colo', 1, 2, 1)).toBe('Ponto 1 de 2, colo')
  })
  it('distingue série, decimal, percentual e valores com sinais', () => {
    expect(valorFalado('−1,2 · +3', 'mm')).toBe('menos 1,2 milímetros e mais 3 milímetros')
    expect(valorFalado('−12°')).toBe('menos 12 graus')
    expect(valorFalado('≈ 32', '%')).toBe('aproximadamente 32 por cento')
    expect(valorFalado('52%')).toBe('52 por cento')
    expect(valorFalado('—', 'mm')).toBe('sem medida')
  })
})

it('mantém a fonte junto ao valor falado e sinaliza quem ainda não tem referência', async () => {
  const { Cartoes } = await import('../../src/planejador/v2/Tela')
  const { createElement } = await import('react')
  const { renderToStaticMarkup } = await import('react-dom/server')
  const html = renderToStaticMarkup(createElement(Cartoes, { itens: [
    { rot: 'Exemplo', val: '−1,2', un: 'mm', ref: 'faixa de exemplo', fonte: 'fonte de teste' },
    { rot: 'Sem cadastro', val: '12', un: '°' },
  ] }))
  expect(html).toContain('menos 1,2 milímetros')
  expect(html).toContain('12 graus')
  const primeiro = html.split('Sem cadastro')[0]
  expect(primeiro).toContain('referência: faixa de exemplo')
  expect(primeiro).toContain('Fonte · fonte de teste')
  expect(primeiro.match(/fonte de teste/g)).toHaveLength(1)
  expect(html).toContain('referência: sem fonte cadastrada')
})
