import { describe, expect, it } from 'vitest'
import { contornoMedSam, ENTRADA, tamanhoMedSam, tensorMedSam } from '../../src/planejador/nucleo/motor/medsam'

describe('MedSAM · preparação da incidência', () => {
  it('preserva a proporção na horizontal e na vertical e arredonda pelo lado maior', () => {
    expect(tamanhoMedSam(800, 601)).toEqual({ w: 1024, h: 769 })
    expect(tamanhoMedSam(601, 800)).toEqual({ w: 769, h: 1024 })
    expect(() => tamanhoMedSam(0, 640)).toThrow()
  })
  it('separa RGB em planos, ignora alfa e deixa o preenchimento zerado após normalizar', () => {
    const pixels = new Uint8ClampedArray(ENTRADA * 4)
    pixels.set([255, 128, 0, 255])
    const dados = tensorMedSam(pixels, 1024, 1)
    expect(dados[0]).toBeCloseTo((1 - 0.485) / 0.229)
    expect(dados[ENTRADA ** 2]).toBeCloseTo((128 / 255 - 0.456) / 0.224)
    expect(dados[2 * ENTRADA ** 2]).toBeCloseTo(-0.406 / 0.225)
    expect(dados[1024]).toBe(0)
    expect(() => tensorMedSam(pixels, 512, 2)).toThrow()
  })
})

describe('MedSAM · nenhuma máscara vira marcação automaticamente', () => {
  const n = 256 ** 2
  const ponto = { x: 100, y: 100 }
  const scores = new Float32Array([0.1, 0.95, 0.08])
  const mapa = () => new Float32Array(3 * n).fill(-3)
  function caixa(m: Float32Array, x: number, y: number, lado: number, valor = 4) {
    for (let j = y; j < y + lado; j++) m.fill(valor, n + j * 256 + x, n + j * 256 + x + lado)
    return m
  }
  const ler = (m: Float32Array, p = ponto) => contornoMedSam(scores, m, p, 1024, 512)
  it('desenha apenas a fronteira conectada ao clique, com coordenadas na imagem de entrada', () => {
    const m = caixa(mapa(), 20, 20, 10)
    const d = ler(m)!
    expect(d).toContain('M80 80')
    expect(d).toContain('M120 116')
    expect(d).not.toContain('M100 100')
    expect(ler(caixa(m, 66, 45, 9))).toBe(d)
  })
  it('recusa o vazio, o ponto fora da máscara e a região de preenchimento', () => {
    expect(ler(mapa())).toBeNull()
    expect(ler(caixa(mapa(), 30, 30, 12))).toBeNull()
    expect(ler(caixa(mapa(), 20, 135, 12), { x: 100, y: 570 })).toBeNull()
  })
  it('recusa recortes nas margens horizontal e vertical', () => {
    expect(ler(caixa(mapa(), 0, 20, 30))).toBeNull()
    expect(ler(caixa(mapa(), 20, 20, 120))).toBeNull()
  })
  it('recusa área mínima, baixa qualidade, contorno instável e saídas corrompidas', () => {
    expect(ler(caixa(mapa(), 25, 25, 2))).toBeNull()
    expect(ler(caixa(mapa(), 20, 20, 10, 0.1))).toBeNull()
    const m = caixa(mapa(), 20, 20, 10)
    expect(contornoMedSam(new Float32Array([0, 0.2, 0]), m, ponto, 1024, 512)).toBeNull()
    expect(ler(m.slice(1))).toBeNull()
    m[n + 500] = NaN
    expect(ler(m)).toBeNull()
  })
})
