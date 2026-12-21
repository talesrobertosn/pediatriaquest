import { describe, expect, it } from 'vitest'
import { vec, radianos, type Vec } from '../../src/planejador/nucleo/geometria'
import { calibrarPorDistancia } from '../../src/planejador/nucleo/calibracao'
import {
  avaliarCanal, canalFlareIndex, classificarDorr, classificarNoble, larguraCanalPx, razaoCanalCalcar,
} from '../../src/planejador/nucleo/canalFemoral'
import { avaliar, planoVazio, type Lado, type MarcosQuadril, type Plano } from '../../src/planejador/nucleo/plano'
import { desfazer, iniciar, refazer, registrar } from '../../src/planejador/nucleo/historico'

const circulo = (c: Vec, r: number, n = 8): Vec[] =>
  Array.from({ length: n }, (_, i) => vec(c.x + r * Math.cos((2 * Math.PI * i) / n), c.y + r * Math.sin((2 * Math.PI * i) / n)))

/** Hemipelve DIREITA (esquerda da imagem) com geometria conhecida; y para baixo. */
function quadrilD(): { m: MarcosQuadril; lagrima: Vec } {
  const lagrima = vec(100, 200)
  const centro = vec(60, 150)
  const sharp = vec(lagrima.x - 60 * Math.cos(radianos(40)), lagrima.y - 60 * Math.sin(radianos(40))) // Sharp = 40°
  const neck = vec(Math.sin(radianos(125)), Math.cos(radianos(125))) // CCD = 125° contra o eixo distal (0,1)
  const m: MarcosQuadril = {
    bordaCabeca: circulo(centro, 25),
    trocanterMenor: vec(80, 400),
    eixoProximal: vec(100, 300),
    eixoDistal: vec(100, 500),
    meioColo: vec(centro.x - 40 * neck.x, centro.y - 40 * neck.y),
    bordaLateralAcetabulo: sharp,
    // canal: 20 mm = 40 px acima (y = 360), largura 80 px; TM largura 60 px; istmo largura 20 px; 10 cm = 200 px abaixo (y = 600), largura 14 px
    canalAcimaM: vec(140, 360), canalAcimaL: vec(60, 360),
    canalTmM: vec(130, 400), canalTmL: vec(70, 400),
    canalIstmoM: vec(110, 560), canalIstmoL: vec(90, 560),
    canalAbaixoM: vec(107, 600), canalAbaixoL: vec(93, 600),
  }
  return { m, lagrima }
}

function planoBase(): Plano {
  const { m, lagrima } = quadrilD()
  const p = planoVazio()
  p.calibracao = { ...calibrarPorDistancia(vec(0, 0), vec(100, 0), 50) } // 0,5 mm/px
  p.marcos.lagrimaD = lagrima
  p.marcos.lagrimaE = vec(300, 200)
  p.marcos.D = m
  p.marcos.E = { bordaCabeca: circulo(vec(340, 150), 25), trocanterMenor: vec(320, 400), eixoProximal: vec(300, 300), eixoDistal: vec(300, 500) }
  return p
}

type T = (v: Vec) => Vec
/** Semelhança: escala s, rotação θ (rad) em torno da origem, translação t; espelho opcional em x. */
function transformar(p: Plano, s: number, th: number, t: Vec, espelho: boolean, W = 400): Plano {
  const f: T = (v) => {
    const x = espelho ? W - v.x : v.x
    return vec(s * (x * Math.cos(th) - v.y * Math.sin(th)) + t.x, s * (x * Math.sin(th) + v.y * Math.cos(th)) + t.y)
  }
  const mapa = (m: MarcosQuadril): MarcosQuadril => {
    const o: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(m)) o[k] = Array.isArray(v) ? (v as Vec[]).map(f) : f(v as Vec)
    return o as unknown as MarcosQuadril
  }
  const q = structuredClone(p)
  q.calibracao = { ...q.calibracao, mmPorPx: q.calibracao.mmPorPx / s }
  const D = mapa(p.marcos.D), E = mapa(p.marcos.E)
  q.marcos = { lagrimaD: f(p.marcos.lagrimaD!), lagrimaE: f(p.marcos.lagrimaE!), D, E }
  if (espelho) {
    // espelhar a imagem troca os lados anatômicos
    q.marcos = { lagrimaD: f(p.marcos.lagrimaE!), lagrimaE: f(p.marcos.lagrimaD!), D: E, E: D }
  }
  return q
}

describe('Sharp, Wiberg e cervicodiafisário (geometria conhecida)', () => {
  const av = avaliar(planoBase())
  it('Sharp = 40°', () => expect(av.pre.D.sharpGraus).toBeCloseTo(40, 6))
  it('CCD = 125°', () => expect(av.pre.D.ccdGraus).toBeCloseTo(125, 6))
  it('Wiberg = 30° (borda lateral à vertical pelo centro)', () => {
    const p = planoBase()
    p.marcos.D.bordaLateralAcetabulo = vec(60 - 50 * Math.sin(radianos(30)), 150 - 50 * Math.cos(radianos(30)))
    expect(avaliar(p).pre.D.wibergGraus).toBeCloseTo(30, 5)
  })
  it('Wiberg negativo se a borda estiver medial à vertical', () => {
    const p = planoBase()
    p.marcos.D.bordaLateralAcetabulo = vec(60 + 20, 150 - 40)
    expect(avaliar(p).pre.D.wibergGraus!).toBeLessThan(0)
  })
})

describe('invariância dos ângulos e razões', () => {
  const base = planoBase()
  const a0 = avaliar(base)
  const casos: [string, number, number, Vec, boolean][] = [
    ['escala 2,3', 2.3, 0, vec(0, 0), false],
    ['rotação 17°', 1, radianos(17), vec(0, 0), false],
    ['translação', 1, 0, vec(123, -45), false],
    ['tudo junto', 0.7, radianos(-12), vec(80, 60), false],
    ['espelhamento', 1, 0, vec(0, 0), true],
    ['espelhamento + rotação + escala', 1.4, radianos(9), vec(10, 30), true],
  ]
  for (const [nome, s, th, t, esp] of casos) {
    it(nome, () => {
      const a = avaliar(transformar(base, s, th, t, esp))
      const lado: Lado = esp ? 'E' : 'D'
      const x = a.pre[lado], y = a0.pre.D
      expect(x.sharpGraus!).toBeCloseTo(y.sharpGraus!, 6)
      expect(x.ccdGraus!).toBeCloseTo(y.ccdGraus!, 6)
      expect(x.wibergGraus!).toBeCloseTo(y.wibergGraus!, 6)
      expect(x.canal!.cfi!).toBeCloseTo(y.canal!.cfi!, 9)
      expect(x.canal!.razaoCanalCalcar!).toBeCloseTo(y.canal!.razaoCanalCalcar!, 9)
      // mm: invariantes a escala (a calibração acompanha), rotação, translação e espelho
      expect(x.alturaCentroMm!).toBeCloseTo(y.alturaCentroMm!, 6)
      expect(x.offsetAcetabularMm!).toBeCloseTo(y.offsetAcetabularMm!, 6)
      expect(x.canal!.larguraIstmo!).toBeCloseTo(y.canal!.larguraIstmo!, 9)
    })
  }
})

describe('Canal Flare Index (Noble 1988) e razão canal-calcar (Dorr 1993)', () => {
  it('funções puras', () => {
    expect(canalFlareIndex(80, 20)).toBe(4)
    expect(razaoCanalCalcar(14, 60)).toBeCloseTo(0.2333, 4)
    expect(larguraCanalPx(vec(60, 360), vec(140, 360), vec(0, 1))).toBe(80)
    // corda oblíqua: só conta a componente perpendicular ao eixo
    expect(larguraCanalPx(vec(60, 350), vec(140, 370), vec(0, 1))).toBe(80)
  })
  it('classificações nos limites', () => {
    expect(classificarNoble(2.99)).toBe('chamine')
    expect(classificarNoble(3.0)).toBe('normal')
    expect(classificarNoble(4.7)).toBe('normal')
    expect(classificarNoble(4.71)).toBe('champanhe')
    expect(classificarDorr(0.49)).toBe('A')
    expect(classificarDorr(0.5)).toBe('B')
    expect(classificarDorr(0.75)).toBe('B')
    expect(classificarDorr(0.76)).toBe('C')
  })
  it('geometria conhecida: CFI 4,0, razão 0,233, tipo A, larguras em mm (0,5 mm/px)', () => {
    const c = avaliar(planoBase()).pre.D.canal!
    expect(c.larguraAcima).toBeCloseTo(40, 9)
    expect(c.larguraIstmo).toBeCloseTo(10, 9)
    expect(c.larguraTm).toBeCloseTo(30, 9)
    expect(c.cfi).toBeCloseTo(4, 9)
    expect(c.noble).toBe('normal')
    expect(c.razaoCanalCalcar).toBeCloseTo(14 / 60, 9)
    expect(c.dorr).toBe('A')
    expect(c.nivelAcima).toBeCloseTo(-20, 9)
    expect(c.nivelAbaixo).toBeCloseTo(100, 9)
    expect(c.alertas).toEqual([])
  })
  it('funciona com o eixo inclinado (rotação de 25° sobre todos os marcos)', () => {
    const base = planoBase()
    const a = avaliar(transformar(base, 1, radianos(25), vec(0, 0), false)).pre.D.canal!
    expect(a.cfi).toBeCloseTo(4, 9)
    expect(a.nivelAcima).toBeCloseTo(-20, 9)
    expect(a.alertas).toEqual([])
  })
  it('alerta se o nível medido estiver longe do descrito pelos autores', () => {
    const p = planoBase()
    p.marcos.D.canalAbaixoM = vec(107, 500)
    p.marcos.D.canalAbaixoL = vec(93, 500)
    expect(avaliar(p).alertas.some((s) => s.includes('100 mm'))).toBe(true)
  })
  it('sem calibração: larguras em px e sem alerta de nível, razões iguais', () => {
    const p = planoBase()
    p.calibracao = planoVazio().calibracao
    const c = avaliar(p).pre.D.canal!
    expect(c.larguraIstmo).toBe(20)
    expect(c.cfi).toBeCloseTo(4, 9)
    expect(c.alertas).toEqual([])
  })
  it('sem istmo marcado não calcula CFI, mas calcula Dorr', () => {
    const m = quadrilD().m
    m.canalIstmoM = undefined
    const c = avaliarCanal(m, 0.5, true)
    expect(c.cfi).toBeUndefined()
    expect(c.dorr).toBe('A')
  })
})

describe('centro de rotação: altura e distância à lágrima, antes e depois', () => {
  it('antes: altura acima da linha interlágrimas e distância horizontal à lágrima', () => {
    const p = planoBase()
    const d = avaliar(p).pre.D
    expect(d.alturaCentroMm).toBeCloseTo((200 - 150) * 0.5, 6)
    expect(d.offsetAcetabularMm).toBeCloseTo((100 - 60) * 0.5, 6) // lateral = −x no lado direito
  })
  it('depois: cúpula deslocada 10 px para cima e 6 px para medial', () => {
    const p = planoBase()
    p.cupula = { modelo: 'edu-cupula-hemisferica', tamanho: '48 mm', centro: vec(66, 140), inclinacao: 40 }
    const a = avaliar(p)
    expect(a.cupula!.alturaCentroMm).toBeCloseTo((200 - 140) * 0.5, 6)
    expect(a.cupula!.distanciaLagrimaMm).toBeCloseTo((100 - 66) * 0.5, 6)
  })
  it('com a borda medial da lágrima marcada, ela vira a referência nos dois momentos', () => {
    const p = planoBase()
    p.marcos.lagrimaMedialD = vec(110, 205)
    p.cupula = { modelo: 'edu-cupula-hemisferica', tamanho: '48 mm', centro: vec(66, 140), inclinacao: 40 }
    const a = avaliar(p)
    expect(a.pre.D.offsetAcetabularMm).toBeCloseTo((110 - 60) * 0.5, 6)
    expect(a.cupula!.distanciaLagrimaMm).toBeCloseTo((110 - 66) * 0.5, 6)
  })
})

describe('histórico (undo/redo) com os marcos do canal', () => {
  it('mover um ponto do canal entra como uma entrada e desfaz', () => {
    const p = planoBase()
    let h = iniciar(p)
    const q = structuredClone(p)
    q.marcos.D.canalIstmoL = vec(85, 560)
    h = registrar(h, q)
    expect(avaliar(h.presente).pre.D.canal!.larguraIstmo).toBeCloseTo(12.5, 9)
    h = desfazer(h)
    expect(avaliar(h.presente).pre.D.canal!.larguraIstmo).toBeCloseTo(10, 9)
    h = refazer(h)
    expect(avaliar(h.presente).pre.D.canal!.larguraIstmo).toBeCloseTo(12.5, 9)
  })
})
