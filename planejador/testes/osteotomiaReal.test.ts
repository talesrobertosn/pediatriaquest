import { describe, expect, it } from 'vitest'
import { dist, vec } from '../../src/planejador/nucleo/geometria'
import { contornoSegmentoDistal, girarEmTorno, miniaci, moverSegmentoDistal } from '../../src/planejador/nucleo/osteotomia'

describe('segmento distal sobre a radiografia real', () => {
  const entrada = vec(430, 700), dobradica = vec(350, 640)
  const caixa = { xMin: 250, xMax: 507, yMax: 1094 }

  it('o contorno passa pela dobradiça, fica abaixo da osteotomia e respeita a caixa', () => {
    const c = contornoSegmentoDistal(entrada, dobradica, caixa)
    expect(c).toContainEqual(dobradica)
    expect(c.every((p) => p.x >= caixa.xMin - 1e-9 && p.x <= caixa.xMax + 1e-9 && p.y <= caixa.yMax + 1e-9)).toBe(true)
    // a primeira ponta está sobre a reta entrada→dobradiça, prolongada para o lado da entrada
    const [p0] = c
    expect(p0.x).toBe(caixa.xMax)
    const t = (p0.x - entrada.x) / (dobradica.x - entrada.x)
    expect(p0.y).toBeCloseTo(entrada.y + t * (dobradica.y - entrada.y), 9)
  })

  it('girar o segmento em torno da dobradiça preserva todas as distâncias', () => {
    const c = contornoSegmentoDistal(entrada, dobradica, caixa)
    const g = moverSegmentoDistal(c, dobradica, 7.3)
    for (let i = 0; i < c.length; i++) {
      expect(dist(g[i], dobradica)).toBeCloseTo(dist(c[i], dobradica), 9)
      for (let j = i + 1; j < c.length; j++) expect(dist(g[i], g[j])).toBeCloseTo(dist(c[i], c[j]), 9)
    }
    // a dobradiça não se move e girar e desgirar devolve o ponto original
    expect(girarEmTorno(dobradica, dobradica, 7.3).x).toBeCloseTo(dobradica.x, 12)
    const volta = girarEmTorno(girarEmTorno(entrada, dobradica, 7.3), dobradica, -7.3)
    expect(volta.x).toBeCloseTo(entrada.x, 9)
    expect(volta.y).toBeCloseTo(entrada.y, 9)
  })

  it('rejeita osteotomia vertical', () => {
    expect(() => contornoSegmentoDistal(vec(300, 700), vec(300, 640), caixa)).toThrow()
  })

  it('Miniaci recupera o ângulo conhecido de uma rotação de 5 graus', () => {
    const quadril = vec(0, -1000), tornozelo = vec(60, 900), hinge = vec(40, 40)
    const girado = girarEmTorno(tornozelo, hinge, -5) // 5 graus no sentido anti-horário na tela
    // alvo: onde o novo eixo (quadril → tornozelo girado) cruza a linha do planalto (y = 0)
    const t = (0 - quadril.y) / (girado.y - quadril.y)
    const alvo = vec(quadril.x + t * (girado.x - quadril.x), 0)
    const r = miniaci(quadril, tornozelo, hinge, alvo)
    expect(r.anguloGraus).toBeCloseTo(5, 6)
    expect(r.sentido).toBe(-1)
    expect(dist(r.tornozeloNovo, girado)).toBeLessThan(1e-6)
  })
})
