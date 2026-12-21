import { describe, expect, it } from 'vitest'
import { aplicarConfirmados, confirmarMarco } from '../../src/planejador/v2/motor/revisao'

describe('revisão transacional de sugestões', () => {
  const original = { a: { x: 1, y: 2 }, b: { x: 3, y: 4 } }
  const propostas = [{ id: 'a', p: { x: 10, y: 20 } }, { id: 'b', p: { x: 30, y: 40 } }]
  it('pular ou descartar mantém o plano original', () => {
    const ids = confirmarMarco([], 'a', false)
    expect(aplicarConfirmados(original, propostas, ids)).toEqual(original)
    expect(original.a).toEqual({ x: 1, y: 2 })
  })
  it('aplica somente os confirmados e mantém edições manuais nos demais', () => {
    const ids = confirmarMarco([], 'a', true)
    expect(aplicarConfirmados(original, propostas, ids)).toEqual({ a: { x: 10, y: 20 }, b: original.b })
    expect(original.a).toEqual({ x: 1, y: 2 })
  })
  it('voltar e pular remove uma confirmação anterior, sem duplicar ids', () => {
    expect(confirmarMarco(confirmarMarco(['a'], 'a', true), 'a', false)).toEqual([])
  })
  it('não aplica ponto ausente, não finito ou não confirmado', () => {
    expect(aplicarConfirmados(original, [{ id: 'a', p: null }, { id: 'b', p: { x: Infinity, y: 0 } }], ['a','b'])).toEqual(original)
  })
})

import { aplicacaoAtual } from '../../src/planejador/v2/motor/revisao'
import { historicoComPostos, iniciarMarcos } from '../../src/planejador/nucleo/historicoMarcos'

it('desfazer do painel só corresponde à última aplicação, antes de toque, arraste ou Ctrl+Z', () => {
  const antes = { a: { x: 0, y: 0 } }, aplicado = { a: { x: 1, y: 1 } }
  const passo = historicoComPostos<typeof antes, string>
  const feito = passo(iniciarMarcos({ pontos: antes, postos: new Set<string>() }), { tipo: 'substituir', p: aplicado })
  expect(aplicacaoAtual(aplicado, feito.p.pontos)).toBe(true)
  const toque = passo(feito, { tipo: 'pegar', confirmar: ['a'] })
  expect(aplicacaoAtual(aplicado, toque.p.pontos)).toBe(false)
  expect(aplicacaoAtual(aplicado, passo(toque, { tipo: 'mover', p: { ...aplicado } }).p.pontos)).toBe(false)
  expect(aplicacaoAtual(aplicado, passo(feito, { tipo: 'desfazer' }).p.pontos)).toBe(false)
})
