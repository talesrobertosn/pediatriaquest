import { describe, expect, it } from 'vitest'
import { escolherPosicao, type Caixa } from '../../src/planejador/ui/rotulos'

const area: Caixa = { x: 0, y: 0, w: 200, h: 200 }
const dentro = (c: Caixa) => c.x >= area.x && c.y >= area.y && c.x + c.w <= area.x + area.w && c.y + c.h <= area.y + area.h

describe('legendas na borda da vista', () => {
  it('ponto colado à borda direita: a legenda vai para o outro lado do ponto', () => {
    // ponto em x = 190; legenda preferida à direita (x 198..258) sairia da vista
    const m = escolherPosicao({ x: 198, y: 90, w: 60, h: 14 }, 190, [], [], area)
    expect(m.nota).toBe(0); expect(dentro(m.caixa)).toBe(true); expect(m.caixa.x + m.caixa.w).toBeLessThanOrEqual(190)
  })
  it('nas quatro bordas a legenda fica inteira dentro da vista', () => {
    const casos: [Caixa, number][] = [
      [{ x: 4, y: 90, w: 60, h: 14 }, -4],      // esquerda: ponto quase fora
      [{ x: 198, y: 90, w: 60, h: 14 }, 190],   // direita
      [{ x: 90, y: -10, w: 60, h: 14 }, 82],    // topo
      [{ x: 90, y: 195, w: 60, h: 14 }, 82],    // base
      [{ x: 195, y: 195, w: 60, h: 14 }, 187],  // canto
    ]
    for (const [b, ax] of casos) { const m = escolherPosicao(b, ax, [], [], area); expect(dentro(m.caixa), JSON.stringify(b)).toBe(true); expect(m.nota).toBe(0) }
  })
  it('legenda mais larga que a vista não cabe: fica marcada para a lista do painel', () => {
    const m = escolherPosicao({ x: 10, y: 90, w: 260, h: 14 }, 5, [], [], area)
    expect(m.nota).toBeGreaterThan(0)
  })
})
