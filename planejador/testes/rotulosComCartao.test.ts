import { describe, expect, it } from 'vitest'
import { valorSemCartao, valoresDoRotulo } from '../../src/planejador/v2/rotulosComCartao'

describe('rótulo do desenho × cartão do painel', () => {
  it('acha os valores com unidade', () => {
    expect(valoresDoRotulo('≈ Fio 1,6 × 107 mm')).toEqual(['107 mm'])
    expect(valoresDoRotulo('+21,2°')).toEqual(['+21,2°'])
    expect(valoresDoRotulo('Proximal')).toEqual([])
  })
  it('número com cartão passa (vírgula, sinal e espaços não importam)', () => {
    expect(valorSemCartao(['Canal no istmo 15,7 mm', '−5,0°'], 'Canal no istmo\n15.7 mm\nDesvio\n-5,0 °')).toEqual([])
  })
  it('número sem cartão é apontado', () => {
    expect(valorSemCartao(['≈ Bloqueio 48 mm', 'Istmo 15,7 mm'], 'Haste 360 × 14 mm\n15,7 mm')).toEqual(['≈ Bloqueio 48 mm'])
  })
})
