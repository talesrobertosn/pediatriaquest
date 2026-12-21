import { describe, expect, it } from 'vitest'
import { avisoCritico } from '../../src/planejador/v2/Painel'

describe('Prioridade do painel ao recolher Detalhes', () => {
  it.each([
    'Até você digitar a medida real, os milímetros são de exemplo, não medidos.',
    'A régua vale no plano dela. Até você confirmar a medida, os milímetros são de exemplo, não medidos.',
    'Sem régua na imagem. Até você informar uma largura medida, todos os milímetros são de exemplo.',
    'Sem o diâmetro, a distância ponta-ápice sai em diâmetros do parafuso.',
    'Diâmetro na descrição cirúrgica. Sem ele, nada de milímetro: só os ângulos.',
    'Escala de exemplo, não medida.',
    'Defina o lado antes de prosseguir.',
  ])('mantém o aviso visível — %s', texto => expect(avisoCritico(texto)).toBe(true))
  it('mantém uma nota complementar nos detalhes', () => {
    expect(avisoCritico('A imagem fica só neste aparelho.')).toBe(false)
  })
})
