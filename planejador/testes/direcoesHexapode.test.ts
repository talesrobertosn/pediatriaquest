import { describe, expect, it } from 'vitest'
import { inverter, matvec, transformacaoDeformidade, type Deformidade } from '../../src/planejador/nucleo/hexapode'
import { resumoHastes, valorHexapode } from '../../src/planejador/v2/deformidade/direcoesHexapode'

const zero: Deformidade = { angCoronal: 0, angSagital: 0, rotAxial: 0, transML: 0, transAP: 0, transAxial: 0 }

describe('Direções do hexápode na tíbia direita', () => {
  for (const eixo of Object.keys(zero) as (keyof Deformidade)[]) {
    it(eixo + ' sem direção no zero', () => {
      expect(valorHexapode(eixo, 0)).toBe(eixo.startsWith('trans') ? '0 mm' : '0°')
    })
    it(eixo + ' acompanha o fragmento distal nos dois sentidos', () => {
      for (const valor of [-7, 7]) {
        const distal = inverter(transformacaoDeformidade({ ...zero, [eixo]: valor }))
        const [medial, posterior] = matvec(distal.r, [0, 0, -1])
        const frente = matvec(distal.r, [0, -1, 0])
        const esperado = {
          angCoronal: medial > 0 ? '7° varo' : '7° valgo',
          angSagital: posterior > 0 ? '7° antecurvato' : '7° recurvato',
          rotAxial: frente[0] > 0 ? '7° interna' : '7° externa',
          transML: distal.t[0] > 0 ? '7 mm medial' : '7 mm lateral',
          transAP: distal.t[1] > 0 ? '7 mm posterior' : '7 mm anterior',
          transAxial: distal.t[2] > 0 ? '7 mm encurtado' : '7 mm alongado',
        }
        expect(valorHexapode(eixo, valor)).toBe(esperado[eixo])
      }
    })
  }
  it('mostra a unidade antes dos comprimentos no resumo compacto', () => {
    expect(resumoHastes([130.1, 141.8, 163, 146, 122, 129])).toBe('Hastes (mm) 130 · 142 · 163 · 146 · 122 · 129')
  })
})
