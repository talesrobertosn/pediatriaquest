import { describe, expect, it } from 'vitest'
import { chaveDaImagem } from '../../src/planejador/modulos/chaveImagem'

const arquivo = (bytes: number[], nome = 'joelho.png') => new File([new Uint8Array(bytes)], nome, { type: 'image/png', lastModified: 1 })

describe('chave da imagem aberta do aparelho', () => {
  it('mesmo nome, mesmo tamanho em bytes e em pixels, conteúdo diferente: chaves diferentes', async () => {
    const a = await chaveDaImagem(arquivo([1, 2, 3, 4]), 545, 870)
    const b = await chaveDaImagem(arquivo([1, 2, 3, 5]), 545, 870)
    expect(a).not.toBe(b)
  })
  it('a mesma imagem aberta de novo (outro nome até) tem a mesma chave', async () => {
    expect(await chaveDaImagem(arquivo([9, 9, 9]), 10, 10)).toBe(await chaveDaImagem(arquivo([9, 9, 9], 'copia.png'), 10, 10))
  })
  it('a chave não leva o nome do arquivo', async () => {
    expect(await chaveDaImagem(arquivo([7], 'Fulano da Silva.png'), 1, 1)).not.toMatch(/Fulano/)
  })
})
