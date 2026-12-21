import { describe, expect, it } from 'vitest'
import { MODULOS } from '../../src/planejador/casca/rotas'
import { GUIAS, guiaDaRota } from '../../src/planejador/casca/guias'

describe('guia rápido (Ajuda)', () => {
  it('todo módulo tem guia com passos', () => {
    for (const m of MODULOS) { const g = guiaDaRota(m.rota); expect(g.passos.length, m.rota).toBeGreaterThanOrEqual(3) }
  })
  it('ATQ e ATJ explicam calibração ou escala, desfazer e salvar/abrir plano', () => {
    for (const r of ['quadril', 'joelho', 'alinhamento']) {
      const t = [...GUIAS[r].passos, ...GUIAS[r].dicas].join(' ')
      expect(t, r).toMatch(/escala/i); expect(t, r).toMatch(/Desfazer/); expect(t, r).toMatch(/Abrir plano/); expect(t, r).toMatch(/pinça/)
    }
  })
  it('o guia não traz alvo clínico numérico novo (nenhum percentual ou grau)', () => {
    for (const g of Object.values(GUIAS)) expect([...g.passos, ...g.dicas].join(' ')).not.toMatch(/\d+\s*(%|°)/)
  })
})

import { TRILHA, proximoNaTrilha, moduloDaRota } from '../../src/planejador/casca/rotas'
describe('trilha do R1', () => {
  it('toda etapa da trilha é um módulo que existe, sem repetir', () => {
    expect(new Set(TRILHA.map((t) => t.rota)).size).toBe(TRILHA.length)
    for (const t of TRILHA) expect(moduloDaRota(t.rota), t.rota).toBeTruthy()
  })
  it('o próximo da ATQ é o joelho e a última etapa não tem próximo', () => {
    expect(proximoNaTrilha('quadril')?.rota).toBe('joelho')
    expect(proximoNaTrilha(TRILHA[TRILHA.length - 1].rota)).toBeUndefined()
  })
})

import { escolherCaixa } from '../../src/planejador/ui/desenho'
describe('rótulo preso à radiografia', () => {
  it('um marco perto da borda de baixo da imagem tem o rótulo dentro da imagem, não na faixa vazia', () => {
    const lim = { x0: 0, y0: 100, x1: 390, y1: 420 }
    const c = escolherCaixa({ x: 100, y: 415 }, 70, 390, 700, [], 4, lim)
    expect(c.y + c.h).toBeLessThanOrEqual(lim.y1 - 4)
    expect(c.y).toBeGreaterThanOrEqual(lim.y0)
  })
  it('sem limite, continua preso ao visor como antes', () => {
    const c = escolherCaixa({ x: 100, y: 415 }, 70, 390, 700, [])
    expect(c.y).toBe(415 - 9)
  })
})
