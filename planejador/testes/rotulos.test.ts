import { describe, expect, it } from 'vitest'
import { cruza, escolherPosicao, legendaPorExtenso } from '../../src/planejador/ui/rotulos'

describe('legendas legíveis', () => {
  const area = { x: 0, y: 0, w: 200, h: 200 }
  it('fica na posição preferida quando está livre', () => {
    const r = escolherPosicao({ x: 108, y: 80, w: 40, h: 12 }, 100, [], [], area)
    expect([r.sx, r.sy, r.nota]).toEqual([0, 0, 0])
  })
  it('foge de outra legenda e de um marco sem cobrir nenhum', () => {
    const outra = { x: 105, y: 78, w: 50, h: 14 }
    const marco = { x: 104, y: 60, w: 10, h: 10 }
    const r = escolherPosicao({ x: 108, y: 80, w: 40, h: 12 }, 100, [outra], [marco], area)
    expect(r.nota).toBe(0)
    expect(cruza(r.caixa, outra) || cruza(r.caixa, marco)).toBe(false)
  })
  it('passa para o outro lado do ponto na borda direita da vista', () => {
    const r = escolherPosicao({ x: 188, y: 80, w: 40, h: 12 }, 180, [], [], area)
    expect(r.nota).toBe(0)
    expect(r.caixa.x + r.caixa.w).toBeLessThanOrEqual(180)
  })
  it('sem lugar perto do ponto, avisa (nota > 0) em vez de pôr a legenda longe', () => {
    const cheio = [{ x: 40, y: 40, w: 160, h: 80 }]
    const r = escolherPosicao({ x: 108, y: 80, w: 40, h: 12 }, 100, cheio, [], area)
    expect(r.nota).toBeGreaterThan(0)
  })
  it('lista do painel diz o lado por extenso', () => {
    expect(legendaPorExtenso('M 9,0 mm')).toBe('medial: 9,0 mm')
    expect(legendaPorExtenso('L defeito 2,0 mm')).toBe('lateral: defeito 2,0 mm')
    expect(legendaPorExtenso('Mikulicz')).toBe('Mikulicz')
  })
})
