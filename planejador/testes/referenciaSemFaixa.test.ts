import { describe, expect, it } from 'vitest'
import { referenciaCartao } from '../../src/planejador/v2/laudo/FaixaCartao'
import { SEM_REFERENCIA } from '../../src/planejador/v2/laudo/referencias'

describe('cartão sem faixa normal possível', () => {
  it.each([
    { rot: 'Placa volar', val: 'A-4750.105' },
    { rot: 'Parafusos', val: '6' },
    { rot: 'Alertas', val: '0' },
    { rot: 'Placa terço de tubo', val: '6', un: 'furos' },
    { rot: 'Haste', val: '170', un: 'mm', tamanho: 'catalogo-comprimento' },
    { rot: 'Esquerda · largura × comprimento', val: '23 × 50', un: 'mm', tamanho: 'rd-placa' },
  ])('$rot $val não diz que falta referência', (m) => {
    expect(referenciaCartao(m)).toBeNull()
  })
  it.each([
    { rot: 'Afundamento', val: '3,8', un: 'mm' },
    { rot: 'Parafusos', val: '14 · 18', un: 'mm', tamanho: 'tz-parafusos' },
    { rot: 'Sindesmose', val: '48', un: 'mm', tamanho: 'tz-sindesmose' },
    { rot: 'Parker (AP)', val: '44,7' },
  ])('$rot é medida ou estimativa e continua avisando', (m) => {
    expect(referenciaCartao(m)?.texto).toBe(SEM_REFERENCIA)
  })
})
