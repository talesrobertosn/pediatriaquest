import { describe, expect, it } from 'vitest'
import { alcaMaisProxima } from '../../src/planejador/modulos/ui'

describe('toque em alças sobrepostas', () => {
  const pts = { patelaSup: { x: 100, y: 100 }, articularSup: { x: 112, y: 104 } }
  it('o toque sobre o polo da patela pega a patela, mesmo que o alvo ampliado seja o da articular', () => {
    expect(alcaMaisProxima('articularSup', { x: 101, y: 100 }, pts)).toBe('patelaSup')
  })
  it('o toque perto da articular pega a articular', () => {
    expect(alcaMaisProxima('articularSup', { x: 111, y: 103 }, pts)).toBe('articularSup')
  })
  it('sem ponto (mouse) mantém a alça clicada', () => {
    expect(alcaMaisProxima('articularSup', null, pts)).toBe('articularSup')
  })
})
