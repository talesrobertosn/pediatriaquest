import { describe, expect, it } from 'vitest'
import { contribuicoesPorMarco, numeroDe } from '../../src/planejador/v2/ensino/porMarco'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'

describe('correção por ponto anatômico', () => {
  it('lê o número exibido', () => {
    expect(numeroDe('+21,2')).toBeCloseTo(21.2)
    expect(numeroDe('−3,1')).toBeCloseTo(-3.1)
    expect(numeroDe('107 · 113')).toBeNaN()
    expect(numeroDe('—')).toBeNaN()
  })
  it('atribui a mudança só ao marco que a causou', () => {
    const ref = { a: vec(0, 0), b: vec(100, 0), c: vec(0, 50) }
    const calc = (p: Record<string, Vec>) => [{ rot: 'Largura', val: String(p.b.x - p.a.x).replace('.', ','), un: 'mm' }, { rot: 'Altura', val: String(p.c.y), un: 'mm' }]
    const r = contribuicoesPorMarco({ ...ref, b: vec(110, 0) }, ref, calc)
    expect(r).toHaveLength(1)
    expect(r[0].marco).toBe('b')
    expect(r[0].mudancas).toEqual([{ rot: 'Largura', delta: 10, un: 'mm' }])
  })
  it('ignora marcos movidos abaixo do limiar', () => {
    const ref = { a: vec(0, 0), b: vec(100, 0) }
    const calc = (p: Record<string, Vec>) => [{ rot: 'Largura', val: String(p.b.x - p.a.x), un: 'mm' }]
    expect(contribuicoesPorMarco({ ...ref, b: vec(102, 0) }, ref, calc)).toEqual([])
  })
})

describe('modo prova: comparação com o gabarito do exemplo', () => {
  it('mede a distância de cada marco e conta os que ficaram dentro do limite', async () => {
    const { distanciasAoGabarito, dentroDoLimite } = await import('../../src/planejador/v2/ensino/porMarco')
    const gab = { a: vec(0, 0), b: vec(100, 0), c: vec(0, 50) }
    const d = distanciasAoGabarito({ a: vec(3, 4), b: vec(100, 20) }, gab, 0.5)
    expect(d.map((x) => x.marco)).toEqual(['a', 'b', 'c'])
    expect(d[0].dist).toBeCloseTo(2.5)
    expect(d[1].dist).toBeCloseTo(10)
    expect(d[2].dist).toBeNaN()
    expect(dentroDoLimite(d, 5)).toBe(1)
  })
  it('compara as medidas pelos números exibidos', async () => {
    const { diferencasMedidas } = await import('../../src/planejador/v2/ensino/porMarco')
    const r = diferencasMedidas([{ rot: 'Ângulo', val: '21,5', un: '°' }, { rot: 'Faixa', val: '107 · 113' }, { rot: 'Só minha', val: '3' }],
      [{ rot: 'Ângulo', val: '20,0', un: '°' }, { rot: 'Faixa', val: '100 · 110' }])
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ rot: 'Ângulo', sua: 21.5, gabarito: 20, un: '°' })
    expect(r[0].delta).toBeCloseTo(1.5)
  })
})
