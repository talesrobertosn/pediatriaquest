import { describe, expect, it } from 'vitest'
import { placaOle, placasOlecrano, parafusosOleMm } from '../../src/planejador/nucleo/implantes/placasOlecrano'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { geometriaPlacaOle } from '../../src/planejador/v2/fraturas/CatalogoOlecrano'
import { facesOlecrano, perfil66 } from '../../src/planejador/v2/moldes/olecranoFormas'

describe('Medartis APTUS, olécrano dorsal', () => {
  const a = { x: 0, y: 0 }, b = { x: 10, y: 0 }, ant = { x: 4, y: -8 }
  it('separa os 11 pares do catálogo por modelo e lado, inclusive os códigos estéreis', () => {
    expect(new Set(placasOlecrano.map(p => p.codigo)).size).toBe(22)
    expect(placasOlecrano.filter(p => p.lado === 'Direita').map(p => p.comprimento))
      .toEqual([84, 102, 131, 161, 182, 214, 109, 167, 101, 147, 199])
    expect(placasOlecrano.filter(p => p.codigo.endsWith('S')).map(p => p.id).sort()).toEqual([71, 72, 95, 96])
    for (const p of placasOlecrano) {
      expect(placaOle(p.id)).toBe(p)
      expect(facesOlecrano[p.id].d).toMatch(/^M.*Z$/)
      expect(placaOle(p.id % 2 ? p.id + 1 : p.id - 1)?.furos).toBe(p.furos)
    }
    expect(placaOle(0)).toBeUndefined()
  })
  it('reserva a projeção de perfil à peça da malha publicada', () => {
    expect(placasOlecrano.filter(p => p.perfil)).toEqual([placaOle(66)])
    expect(placaOle()).toMatchObject({ codigo: 'A-4856.66', furos: 8, comprimento: 131, lado: 'Direita' })
    expect(perfil66).toMatch(/^M.*Z$/)
    expect(parafusosOleMm).toEqual([10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 45, 50, 55, 60, 65, 70, 75])
  })
  it('preserva o comprimento nominal ao girar e espelha pela cortical', () => {
    const item = placaOle(82)!
    expect(geometriaPlacaOle(a, b, ant, 0.5, item)?.comprimentoPx).toBe(218)
    expect(geometriaPlacaOle(a, b, ant, 1, item)?.transform).toBe('matrix(1 0 0 1 0 0)')
    expect(geometriaPlacaOle(a, b, { x: 4, y: 8 }, 1, item)?.transform).toBe('matrix(1 0 0 -1 0 0)')
    expect(geometriaPlacaOle(a, a, ant, 1, item)).toBeNull()
    expect(geometriaPlacaOle(a, b, ant, NaN, item)).toBeNull()
  })
  it('o cartão usa a peça selecionada e omite os parafusos perpendiculares fictícios', () => {
    const c = CFG.olecrano, impl = c.implante!, p = { ...c.inicial, ...impl.inicial }
    const ms = impl.medidas(p, 1, { tipo: 1, placaOleId: 96 })
    expect(ms.map(m => m.rot)).toEqual(['Placa dorsal'])
    expect(ms[0].val).toBe('199')
    expect(ms[0].nota).toContain('só comprimento')
    expect(impl.medidas(p, 1, { tipo: 1, placaOleId: 999 })).toEqual([])
  })
  it('os fios da banda de tensão usam a explicação do olécrano, não a da mão', () => {
    const cfg = CFG.olecrano
    const fios = cfg.implante!.medidas({ ...cfg.inicial, ...cfg.implante!.inicial }, 1, { tipo: 0 }).find(m => m.rot === 'Comprimento dos fios')
    expect(fios?.tamanho).toBe('banda-fios')
  })
})
