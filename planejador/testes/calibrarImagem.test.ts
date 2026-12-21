import { describe, expect, it } from 'vitest'
import { calcularReferencia, instruirAplicacao } from '../../src/planejador/v2/calibrarImagem'
import { dist } from '../../src/planejador/nucleo/geometria'

const borda = [{ x: 10, y: 20 }, { x: 20, y: 10 }, { x: 30, y: 20 }, { x: 20, y: 30 }]

describe('Calibração da imagem própria', () => {
  it('diz o que falta sem preencher a medida pela pessoa', () => {
    expect(instruirAplicacao('esfera', 0, NaN)).toBe('Faltam 3 pontos')
    expect(instruirAplicacao('distancia', 1, 25)).toBe('Falta 1 ponto')
    expect(instruirAplicacao('esfera', 3, NaN)).toBe('Informe a medida real')
    expect(instruirAplicacao('distancia', 2, 25)).toBe('')
  })
  it('preserva o diâmetro ajustado nos dois pontos que o plano salva', () => {
    const referencia = calcularReferencia('esfera', borda, 25)!
    expect(referencia.escala.metodo).toBe('esfera')
    expect(referencia.escala.mmPorPx).toBeCloseTo(1.25)
    expect(referencia.mm / dist(referencia.a, referencia.b)).toBeCloseTo(referencia.escala.mmPorPx)
  })
  it('aceita a régua e a distância de um objeto conhecido', () => {
    const referencia = calcularReferencia('distancia', [borda[0], borda[2]], 10)!
    expect(referencia.escala.metodo).toBe('distancia-conhecida')
    expect(referencia.escala.mmPorPx).toBeCloseTo(0.5)
  })
  it('não cria escala com número inválido, pontos insuficientes ou coincidentes', () => {
    for (const v of [0, -1, NaN, Infinity]) expect(calcularReferencia('esfera', borda, v)).toBeUndefined()
    expect(calcularReferencia('esfera', borda.slice(0, 2), 25)).toBeUndefined()
    expect(calcularReferencia('esfera', [...borda, ...borda, ...borda], 25)).toBeUndefined()
    expect(() => calcularReferencia('distancia', [borda[0], borda[0]], 10)).toThrow()
    expect(() => calcularReferencia('esfera', [borda[0], borda[0], borda[0]], 25)).toThrow()
  })
})
