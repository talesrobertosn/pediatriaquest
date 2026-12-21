import { describe, expect, it } from 'vitest'
import { vec as v, type Vec } from '../../src/planejador/nucleo/geometria'
import { anguloAlfa, indiceExtrusao, indiceExtrusaoCirculo, indiceTonnis, wibergESharp } from '../../src/planejador/nucleo/quadrilAdulto'
import { alturaCarpo, intervaloEscafossemilunar, razaoAlturaCarpo } from '../../src/planejador/nucleo/carpo'
import { anguloDrennan } from '../../src/planejador/nucleo/blount'
import { intervaloAtlantodental, torgPavlov } from '../../src/planejador/nucleo/cervical'
import { avaliar, planoVazio } from '../../src/planejador/nucleo/plano'

const G = 180 / Math.PI
const esp = (p: Vec) => v(1000 - p.x, p.y)
const circ = (c: Vec, r: number, graus: number[]) => graus.map((a) => v(c.x + r * Math.cos(a / G), c.y + r * Math.sin(a / G)))

// bacia em AP: direito do paciente à esquerda da imagem; lágrimas em y = 600
const lagD = v(400, 600), lagE = v(600, 600)
const cabD = circ(v(250, 500), 50, [180, 270, 0]), cabE = circ(v(750, 500), 50, [180, 270, 0])

describe('Wiberg e Sharp vêm de avaliar() (plano.ts)', () => {
  it('lê os mesmos números do cálculo da ATQ', () => {
    const bordaD = v(200, 440), bordaE = v(790, 450)
    const r = wibergESharp({ lagrimaD: lagD, lagrimaE: lagE, cabecaD: cabD, cabecaE: cabE, bordaD, bordaE })
    const p = planoVazio()
    p.marcos = { lagrimaD: lagD, lagrimaE: lagE, D: { bordaCabeca: cabD, bordaLateralAcetabulo: bordaD }, E: { bordaCabeca: cabE, bordaLateralAcetabulo: bordaE } }
    const a = avaliar(p)
    expect(r.D.wiberg).toBe(a.pre.D.wibergGraus)
    expect(r.E.sharp).toBe(a.pre.E.sharpGraus)
    // borda 50 px lateral e 60 px acima do centro: atan(50/60)
    expect(r.D.wiberg).toBeCloseTo(Math.atan(50 / 60) * G, 6)
    expect(r.E.wiberg).toBeCloseTo(Math.atan(40 / 50) * G, 6)
  })
  it('sem pontos da cabeça, NaN (nunca lança)', () => {
    const r = wibergESharp({ lagrimaD: lagD, lagrimaE: lagE, cabecaD: [], cabecaE: [], bordaD: v(200, 440), bordaE: v(790, 450) })
    expect(r.D.wiberg).toBeNaN()
    expect(Number.isFinite(r.D.sharp)).toBe(true)
  })
})

describe('índice do teto de Tönnis', () => {
  it('positivo quando a borda lateral sobe (displasia)', () => {
    expect(indiceTonnis(v(300, 450), v(200, 430), lagD, lagE)).toBeCloseTo(Math.atan(20 / 100) * G, 6)
  })
  it('negativo quando desce (sobrecobertura)', () => {
    expect(indiceTonnis(v(300, 450), v(200, 470), lagD, lagE)).toBeCloseTo(-Math.atan(20 / 100) * G, 6)
  })
  it('não depende do espelhamento nem da ordem das lágrimas', () => {
    const a = indiceTonnis(v(300, 450), v(200, 430), lagD, lagE)
    expect(indiceTonnis(esp(v(300, 450)), esp(v(200, 430)), esp(lagD), esp(lagE))).toBeCloseTo(a, 9)
    expect(indiceTonnis(v(300, 450), v(200, 430), lagE, lagD)).toBeCloseTo(a, 9)
  })
  it('degenerado devolve NaN', () => {
    expect(indiceTonnis(v(300, 450), v(300, 450), lagD, lagE)).toBeNaN()
    expect(indiceTonnis(v(300, 450), v(200, 430), lagD, lagD)).toBeNaN()
  })
})

describe('índice de extrusão', () => {
  it('parte lateral à borda ÷ largura', () => {
    expect(indiceExtrusao(v(300, 500), v(200, 500), v(220, 440), lagD, lagE)).toBeCloseTo(20, 6)
  })
  it('coberta = 0; toda fora = 100; espelhada igual', () => {
    expect(indiceExtrusao(v(300, 500), v(200, 500), v(180, 440), lagD, lagE)).toBe(0)
    expect(indiceExtrusao(v(300, 500), v(200, 500), v(320, 440), lagD, lagE)).toBe(100)
    expect(indiceExtrusao(esp(v(300, 500)), esp(v(200, 500)), esp(v(220, 440)), esp(lagD), esp(lagE))).toBeCloseTo(20, 6)
  })
  it('pelo círculo da cabeça, dos dois lados', () => {
    // cabeça direita: centro (250, 500), raio 50 → bordas 200 e 300; borda do teto em 210 → 10% descoberto
    expect(indiceExtrusaoCirculo(cabD, v(210, 440), lagD, lagE)).toBeCloseTo(10, 6)
    // esquerda: bordas 700 e 800; teto em 780 → 20%
    expect(indiceExtrusaoCirculo(cabE, v(780, 440), lagE, lagD)).toBeCloseTo(20, 6)
    expect(indiceExtrusaoCirculo(cabE.slice(0, 2), v(780, 440), lagE, lagD)).toBeNaN()
  })
  it('largura nula devolve NaN', () => {
    expect(indiceExtrusao(v(300, 500), v(300, 400), v(220, 440), lagD, lagE)).toBeNaN()
  })
})

describe('ângulo alfa de Nötzli', () => {
  it('entre o eixo do colo e a saída do círculo', () => {
    const c = v(500, 500)
    const borda = circ(c, 50, [200, 270, 340])
    // colo para baixo e à direita (45°); saída do círculo 60° antes do eixo do colo
    expect(anguloAlfa(borda, v(600, 600), v(500 + 50 * Math.cos(-15 / G), 500 + 50 * Math.sin(-15 / G)))).toBeCloseTo(60, 4)
  })
  it('menos de três pontos ou colineares: NaN', () => {
    expect(anguloAlfa([v(0, 0), v(1, 1)], v(5, 5), v(3, 0))).toBeNaN()
    expect(anguloAlfa([v(0, 0), v(1, 1), v(2, 2)], v(5, 5), v(3, 0))).toBeNaN()
  })
})

describe('carpo', () => {
  it('intervalo escafossemilunar em px e mm', () => {
    expect(intervaloEscafossemilunar(v(10, 0), v(40, 40), 0.1)).toEqual({ px: 50, mm: 5 })
  })
  it('altura do carpo ao longo do eixo e as razões', () => {
    // eixo vertical; base do 3º metacarpo 300 px acima do rádio, 20 px de lado: só conta a componente do eixo
    const h = alturaCarpo(v(520, 100), v(500, 400), v(500, 300), v(500, 0))
    expect(h).toBeCloseTo(300, 9)
    expect(razaoAlturaCarpo(h, 555)).toBeCloseTo(0.5405, 3)
    expect(razaoAlturaCarpo(h, 0)).toBeNaN()
    expect(alturaCarpo(v(0, 0), v(0, 10), v(5, 5), v(5, 5))).toBeNaN()
  })
})

describe('Drennan', () => {
  it('metáfise inclinada contra a perpendicular à diáfise', () => {
    expect(anguloDrennan(v(400, 500), v(200, 500 - 200 * Math.tan(12 / G)), v(300, 600), v(300, 1000))).toBeCloseTo(12, 6)
  })
  it('não depende do lado nem do sentido do eixo', () => {
    const a = anguloDrennan(v(400, 500), v(200, 470), v(300, 600), v(310, 1000))
    expect(anguloDrennan(esp(v(400, 500)), esp(v(200, 470)), esp(v(310, 1000)), esp(v(300, 600)))).toBeCloseTo(a, 9)
    expect(anguloDrennan(v(1, 1), v(1, 1), v(0, 0), v(0, 1))).toBeNaN()
  })
})

describe('coluna cervical', () => {
  it('Torg-Pavlov: canal ÷ corpo ao longo do corpo', () => {
    const t = torgPavlov(v(100, 500), v(260, 500), v(420, 520))
    expect(t.razao).toBeCloseTo(1, 9)
    expect(t.corpoPx).toBe(160)
    expect(torgPavlov(v(1, 1), v(1, 1), v(5, 5)).razao).toBeNaN()
  })
  it('intervalo atlantodental', () => {
    expect(intervaloAtlantodental(v(0, 0), v(3, 4), 0.5)).toEqual({ px: 5, mm: 2.5 })
  })
})
