import { describe, expect, it } from 'vitest'
import { escolherCaixa, posicaoRotulo } from '../../src/planejador/ui/desenho'

describe('rótulos de medida dentro do visor', () => {
  it('fica à direita do ponto quando cabe', () => {
    expect(posicaoRotulo({ x: 100, y: 200 }, 80, 360, 700)).toMatchObject({ x: 108, y: 191 })
  })
  it('vai para a esquerda do ponto perto da borda direita (fêmur à direita no celular)', () => {
    const c = posicaoRotulo({ x: 340, y: 300 }, 90, 360, 700)
    expect(c.x + c.w).toBeLessThanOrEqual(356); expect(c.x).toBe(340 - 8 - 90)
  })
  it('nunca sai pelas bordas, mesmo com o ponto fora do visor', () => {
    for (const t of [{ x: -50, y: -40 }, { x: 500, y: 900 }, { x: 5, y: 699 }]) {
      const c = posicaoRotulo(t, 120, 360, 700)
      expect(c.x).toBeGreaterThanOrEqual(4); expect(c.x + c.w).toBeLessThanOrEqual(356)
      expect(c.y).toBeGreaterThanOrEqual(4); expect(c.y + c.h).toBeLessThanOrEqual(696)
    }
  })
})

describe('rótulos não cobrem marcadores nem outros rótulos', async () => {
  const { escolherCaixa } = await import('../../src/planejador/ui/desenho')
  const bate = (a: any, b: any) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
  it('desvia de um marcador logo ao lado e fica perto do ponto', () => {
    const marcador = { x: 105, y: 190, w: 14, h: 14 }
    const c = escolherCaixa({ x: 100, y: 200 }, 70, 360, 700, [marcador])
    expect(bate(c, marcador)).toBe(false)
    expect(Math.abs(c.y + 9 - 200)).toBeLessThanOrEqual(100)
  })
  it('dez rótulos no mesmo ponto não se sobrepõem e ficam dentro do visor', () => {
    const os: any[] = []
    for (let i = 0; i < 10; i++) { const c = escolherCaixa({ x: 180, y: 350 }, 80, 360, 700, os); expect(os.some((o) => bate(o, c))).toBe(false); os.push(c) }
    for (const c of os) { expect(c.x).toBeGreaterThanOrEqual(4); expect(c.x + c.w).toBeLessThanOrEqual(356) }
  })
})

describe('rótulos e elementos de fora do desenho (aviso, botões da folha)', () => {
  const cruza = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
  it('o rótulo desvia de um aviso no topo e dos botões no rodapé', () => {
    const aviso = { x: 0, y: 0, w: 180, h: 30 }, botoes = { x: 0, y: 330, w: 180, h: 60 }
    const topo = escolherCaixa({ x: 60, y: 10 }, 80, 180, 390, [aviso, botoes])
    const baixo = escolherCaixa({ x: 60, y: 350 }, 80, 180, 390, [aviso, botoes])
    expect(cruza(topo, aviso)).toBe(false); expect(cruza(baixo, botoes)).toBe(false)
  })
})
