import { describe, expect, it } from 'vitest'
import { ordenarPorPrioridade, prioridadeDoCartao } from '../../src/planejador/v2/prioridadeCartao'

describe('ordem dos cartões por importância', () => {
  it('decisão e implante primeiro, escala por último, estável no meio', () => {
    const itens = [
      { rot: 'Escala' }, { rot: 'Folga' }, { rot: 'Haste escolhida', tamanho: 'haste-conjunto' }, { rot: 'Outra' }, { rot: 'Desvio', atencao: true }, { rot: 'Principal', destaque: true },
    ]
    expect(ordenarPorPrioridade(itens).map((m) => m.rot)).toEqual(['Haste escolhida', 'Desvio', 'Principal', 'Folga', 'Outra', 'Escala'])
  })
  it('a prioridade fixada pelo módulo vale mais que a regra', () => {
    expect(prioridadeDoCartao({ rot: 'Escala', prioridade: 1 })).toBe(1)
    expect(prioridadeDoCartao({ rot: 'X', destaque: true, prioridade: 3 })).toBe(3)
  })
  it('não muda a lista de entrada', () => {
    const a = [{ rot: 'a' }, { rot: 'b', destaque: true }]
    ordenarPorPrioridade(a)
    expect(a[0].rot).toBe('a')
  })
})
