import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { CFG_R14 } from '../../src/planejador/v2/fraturas/r14'

describe('Projeções da coluna no perfil', () => {
  const c = CFG_R14.coluna
  function linhas(etapa: string, passo: 'marcar' | 'conferir' = 'marcar') {
    const svg = renderToStaticMarkup(c.extras!(c.inicial, 1, 1, passo, etapa, false, {}))
    return svg.match(/<line [^>]+>/g) ?? []
  }
  it('prolonga só o platô em edição', () => {
    expect(linhas('L4')).toHaveLength(1)
    expect(linhas('S1')).toHaveLength(1)
    expect(linhas('S1')).not.toEqual(linhas('L4'))
    expect(linhas('Sacro')).toHaveLength(1)
    expect(linhas('L5')).toHaveLength(0)
  })
  it('reúne os três traços na conferência', () => {
    expect(linhas('Conferir', 'conferir')).toEqual([...linhas('Sacro'), ...linhas('L4'), ...linhas('S1')])
  })
})
