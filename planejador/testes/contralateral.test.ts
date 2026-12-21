import { describe, expect, it } from 'vitest'
import { medirLadoSao, medirLargurasSao } from '../../src/planejador/nucleo/contralateral'

const v = (x: number, y: number) => ({ x, y })
const base = { calA: v(0, 0), calB: v(100, 0), calMm: 25, entrada: v(500, 100), alvo: v(500, 1500), istmoA: v(480, 800), istmoB: v(520, 800) }

describe('contralateral como segunda imagem', () => {
  it('a calibração própria converte pixels em milímetros', () => {
    const r = medirLadoSao(base)
    if ('erro' in r) throw new Error(r.erro)
    expect(r.mmPorPx).toBeCloseTo(0.25, 6)
    expect(r.entradaAlvoMm).toBeCloseTo(350, 3)
    expect(r.istmoMm).toBeCloseTo(10, 3)
  })
  it('sem calibração ou com escala impossível devolve erro em português', () => {
    expect('erro' in medirLadoSao({ ...base, calMm: 0 })).toBe(true)
    expect('erro' in medirLadoSao({ ...base, calB: v(100000, 0) })).toBe(true)
  })
  it('valor impossível é recusado', () => {
    const curto = medirLadoSao({ ...base, alvo: v(500, 150) })
    expect('erro' in curto && curto.erro).toMatch(/impossível/)
    const largo = medirLadoSao({ ...base, istmoB: v(900, 800) })
    expect('erro' in largo && largo.erro).toMatch(/istmo/)
  })
  it('largura nos furos de bloqueio dá o comprimento do parafuso do lado são', () => {
    const r = medirLadoSao({ ...base, furo1A: v(400, 300), furo1B: v(520, 300), furo2A: v(400, 1300), furo2B: v(500, 1300) })
    if ('erro' in r) throw new Error(r.erro)
    expect(r.largurasMm).toEqual([30, 25])
    expect(r.bloqueiosMm.every((c) => c > 25)).toBe(true)
  })
  it('largura impossível é recusada', () => {
    const r = medirLadoSao({ ...base, furo1A: v(0, 300), furo1B: v(2000, 300) })
    expect('erro' in r && r.erro).toMatch(/furo/)
  })
  it('placas: a largura do osso são em cada furo dá o parafuso', () => {
    const r = medirLargurasSao({ calA: v(0, 0), calB: v(100, 0), calMm: 25, niveis: [[v(0, 0), v(80, 0)], [v(0, 0), v(60, 0)]] })
    if ('erro' in r) throw new Error(r.erro)
    expect(r.largurasMm).toEqual([20, 15])
    expect(r.parafusosMm.length).toBe(2)
    expect('erro' in medirLargurasSao({ calA: v(0, 0), calB: v(100, 0), calMm: 0, niveis: [] })).toBe(true)
    expect('erro' in medirLargurasSao({ calA: v(0, 0), calB: v(100, 0), calMm: 25, niveis: [[v(0, 0), v(2000, 0)]] })).toBe(true)
  })
})
