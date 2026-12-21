import { expect, it } from 'vitest'
import { comparacaoCC } from '../../src/planejador/nucleo/acromioclavicular'
import { vec } from '../../src/planejador/nucleo/geometria'
import { avaliarAC } from '../../src/planejador/v2/laudo/criteriosAcromioclavicular'
import { CFG_R20 } from '../../src/planejador/v2/fraturas/r20'
import { FRASES_TUTORIAL } from '../../src/planejador/v2/tutorial/frases'

it('compara alturas verticais e preserva a razão sem escala válida', () => {
  const cc = comparacaoCC(vec(0, 0), vec(100, 15), vec(500, 1), vec(504, 13), 0)
  expect(cc.lesado).toEqual({ px: 15, mm: NaN })
  expect(cc.aumentoPct).toBe(25)
  expect(cc.razao).toBe(1.25)
})
it('se abstém com pontos invertidos ou altura nula em qualquer lado', () => {
  for (const [a, b] of [[-1, 5], [0, 5], [5, 0], [5, -1]]) {
    expect(comparacaoCC(vec(0, 0), vec(0, a), vec(1, 0), vec(1, b), 1).aumentoPct).toBeNaN()
  }
})
it('preserva a referência inclusiva e não compara milímetros de exemplo', () => {
  for (const mm of [11, 13]) expect(avaliarAC(mm, 24, true).map(c => c.fora)).toEqual([false, false, false])
  expect(avaliarAC(14, 25, false).map(c => c.fora)).toEqual([undefined, undefined, true])
  expect(avaliarAC(14, 100, true).map(c => c.fora)).toEqual([false, true, true])
})
it('guia cada ponto e distingue a escala do percentual na tela', () => {
  const c = CFG_R20.acromioclavicular
  for (const m of c.etapas.slice(1).flatMap(e => e.marcos)) expect(FRASES_TUTORIAL['acromioclavicular.' + m]).toBeTruthy()
  const medidas = c.medidas(c.inicial, 1, false, {})
  expect(medidas[0].atencao).toBe(true)
  expect(medidas[1].atencao).toBeUndefined()
  expect(medidas[1].mais).toContain('não define o tipo de Rockwood')
  expect(medidas[2].atencao).toBe(false)
})
