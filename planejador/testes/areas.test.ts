import { describe, expect, it } from 'vitest'
import { Areas } from '../../src/planejador/ui/areas'

type E = { marcos: number; haste: string | null; escala: number }
const vazio = (): E => ({ marcos: 0, haste: null, escala: 1 })

describe('uma área de trabalho por imagem', () => {
  it('exemplo → fantoma: o fantoma começa vazio, sem marcos, haste nem escala do exemplo', () => {
    const a = new Areas<E>()
    const ex = a.trocar('caso:pelve-1', 'Exemplo', null, () => ({ marcos: 41, haste: '6', escala: 0.6 })).estado
    const f = a.trocar('fantoma', 'Fantoma', { ...ex, haste: '7' }, vazio)
    expect(f).toEqual({ estado: vazio(), restaurada: false })
    expect(a.outras()).toEqual(['Exemplo'])
  })
  it('volta ao exemplo com o trabalho feito nele, e o do fantoma fica guardado', () => {
    const a = new Areas<E>()
    a.trocar('caso:pelve-1', 'Exemplo', null, () => ({ marcos: 41, haste: '6', escala: 0.6 }))
    a.trocar('fantoma', 'Fantoma', { marcos: 41, haste: '7', escala: 0.6 }, vazio)
    const v = a.trocar('caso:pelve-1', 'Exemplo', { marcos: 30, haste: null, escala: 0.174 }, () => { throw new Error('não deveria recriar') })
    expect(v).toEqual({ estado: { marcos: 41, haste: '7', escala: 0.6 }, restaurada: true })
    expect(a.trocar('fantoma', 'Fantoma', v.estado, vazio).estado).toEqual({ marcos: 30, haste: null, escala: 0.174 })
  })
  it('radiografia nova: área nova, mesmo depois de outras', () => {
    const a = new Areas<E>()
    a.trocar('caso:pelve-1', 'Exemplo', null, () => ({ marcos: 41, haste: '6', escala: 0.6 }))
    expect(a.trocar('arquivo:x.png:10:1', 'x.png', { marcos: 41, haste: '6', escala: 0.6 }, vazio).estado).toEqual(vazio())
  })
})
