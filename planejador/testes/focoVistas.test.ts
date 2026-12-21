import { describe, expect, it } from 'vitest'
import { lerFocoVistas } from '../../src/planejador/modulos/ui'

describe('foco das duas vistas guardado na sessão', () => {
  it('aceita só as três vistas conhecidas', () => {
    expect(lerFocoVistas('geral')).toBe('geral')
    expect(lerFocoVistas('zoom')).toBe('zoom')
    expect(lerFocoVistas('duas')).toBe('duas')
  })
  it('valor ausente, antigo ou adulterado volta às duas vistas', () => {
    for (const t of [null, '', 'tudo', '{"foco":"zoom"}', 'ZOOM']) expect(lerFocoVistas(t)).toBe('duas')
  })
})
