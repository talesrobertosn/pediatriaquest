import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import {
  anguloCobb,
  anguloEscorregamento,
  classeSchwab,
  cobbSagital,
  criteriosRisser,
  deslizamento,
  equilibrioCoronal,
  inclinacaoPlato,
  ladoConvexoNaImagem,
  modificadorSagitalLenke,
  parametrosPelvicos,
  piMenosLl,
  posicaoPediculo,
  REFERENCIAS_COLUNA,
  sugerirTerminais,
  sva,
  t1spiETpa,
  vertebraApical,
  type Plato,
  type PlatoSacral,
} from '../../src/planejador/nucleo/coluna'
import { compararComReferencia } from '../../src/planejador/nucleo/deformidade'

const v = vec
const mais20: Plato = { a: v(0, 0), b: v(100, -36.397) }
const menos20: Plato = { a: v(0, 300), b: v(100, 336.397) }
const S1: PlatoSacral = { posteroSup: v(300, 470), anteroSup: v(340, 500) }

describe('coluna: platô e COBB', () => {
  it('1: inclinação +20', () => expect(inclinacaoPlato(mais20)).toBeCloseTo(20, 3))
  it('2: ordem invertida dá o mesmo', () => expect(inclinacaoPlato({ a: v(100, -36.397), b: v(0, 0) })).toBeCloseTo(20, 3))
  it('3: COBB 40', () => expect(anguloCobb(mais20, menos20)).toBeCloseTo(40, 3))
  it('4: COBB acima de 90 (100)', () => {
    expect(anguloCobb({ a: v(0, 0), b: v(100, -119.1754) }, { a: v(0, 300), b: v(100, 419.1754) })).toBeCloseTo(100, 3)
  })
  it('5: platôs paralelos dão 0', () => {
    expect(anguloCobb({ a: v(0, 0), b: v(100, 10) }, { a: v(0, 300), b: v(100, 310) })).toBeCloseTo(0, 6)
  })
  it('6: convexidade à direita da imagem (interseção à esquerda)', () => {
    expect(ladoConvexoNaImagem(mais20, menos20)).toBe('direita')
    expect(ladoConvexoNaImagem(menos20, mais20)).toBe('direita')
  })
  it('convexidade à esquerda com a curva espelhada; paralelos dão null', () => {
    const esp = (p: Plato): Plato => ({ a: v(-p.a.x, p.a.y), b: v(-p.b.x, p.b.y) })
    expect(ladoConvexoNaImagem(esp(mais20), esp(menos20))).toBe('esquerda')
    expect(ladoConvexoNaImagem({ a: v(0, 0), b: v(100, 10) }, { a: v(0, 300), b: v(100, 310) })).toBeNull()
  })
  it('platô vertical é orientado de baixo para cima', () => {
    expect(inclinacaoPlato({ a: v(10, 0), b: v(10, 100) })).toBeCloseTo(90, 6)
    expect(inclinacaoPlato({ a: v(10, 100), b: v(10, 0) })).toBeCloseTo(90, 6)
  })
  it('platô degenerado dá NaN', () => {
    expect(inclinacaoPlato({ a: v(1, 1), b: v(1, 1) })).toBeNaN()
    expect(anguloCobb({ a: v(1, 1), b: v(1, 1) }, menos20)).toBeNaN()
    expect(ladoConvexoNaImagem({ a: v(1, 1), b: v(1, 1) }, menos20)).toBeNull()
  })
})

describe('coluna: COBB sagital e terminais', () => {
  const sup: Plato = { a: v(0, 0), b: v(100, 20) }
  const inf: Plato = { a: v(0, 300), b: v(100, 280) }
  it('7: cifose +22,620', () => expect(cobbSagital(sup, inf, v(1, 0))).toBeCloseTo(22.62, 3))
  it('8: lordose -22,620', () => expect(cobbSagital(sup, inf, v(-1, 0))).toBeCloseTo(-22.62, 3))
  it('paralelos dão 0 e anterior nulo dá NaN', () => {
    expect(cobbSagital({ a: v(0, 0), b: v(100, 10) }, { a: v(0, 300), b: v(100, 310) }, v(1, 0))).toBe(0)
    expect(cobbSagital(sup, inf, v(0, 0))).toBeNaN()
  })
  it('9: terminais sugeridas (1 e 3, COBB 26)', () => {
    expect(sugerirTerminais([5, 12, 3, -8, -15], [10, 6, -2, -14, -10])).toEqual({ sup: 1, inf: 3, cobb: 26 })
  })
  it('10: listas vazias dão null', () => expect(sugerirTerminais([], [])).toBeNull())
  it('empate fica com o par mais curto; tamanhos diferentes ou NaN dão null', () => {
    expect(sugerirTerminais([10, 10], [0, 0])).toEqual({ sup: 0, inf: 0, cobb: 10 })
    expect(sugerirTerminais([1, 2], [1])).toBeNull()
    expect(sugerirTerminais([NaN], [1])).toBeNull()
  })
})

describe('coluna: apical e equilíbrio coronal', () => {
  it('11: apical 2, desvio 25 px, 5 mm', () => {
    const r = vertebraApical([v(100, 0), v(110, 50), v(125, 100), v(118, 150), v(102, 200)], v(100, 0), v(100, 300), 0.2)
    expect(r?.indice).toBe(2)
    expect(r?.desvio.px).toBeCloseTo(25, 6)
    expect(r?.desvio.mm).toBeCloseTo(5, 6)
  })
  it('apical: vazio ou referência degenerada dá null', () => {
    expect(vertebraApical([], v(0, 0), v(0, 10), 0.2)).toBeNull()
    expect(vertebraApical([v(1, 1)], v(5, 5), v(5, 5), 0.2)).toBeNull()
  })
  it('12: C7 4 mm à direita do sacro', () => {
    const r = equilibrioCoronal(v(120, 0), v(100, 500), 0.2)
    expect(r.desvio.mm).toBeCloseTo(4, 6)
    expect(r.lado).toBe('direita')
  })
  it('esquerda, centro e entrada inválida', () => {
    expect(equilibrioCoronal(v(80, 0), v(100, 500), 0.2).lado).toBe('esquerda')
    expect(equilibrioCoronal(v(100, 0), v(100, 500), 0.2).lado).toBe('centro')
    const r = equilibrioCoronal(v(NaN, 0), v(100, 500), 0.2)
    expect(r.desvio.px).toBeNaN()
    expect(r.lado).toBeNull()
  })
})

describe('coluna: SVA e parâmetros pélvicos', () => {
  it('13: SVA 30 px, 15 mm', () => {
    const r = sva(v(330, 100), S1, 0.5)
    expect(r.px).toBeCloseTo(30, 6)
    expect(r.mm).toBeCloseTo(15, 6)
  })
  it('14: espelhado dá o mesmo', () => {
    expect(sva(v(270, 100), { posteroSup: v(300, 470), anteroSup: v(260, 500) }, 0.5).mm).toBeCloseTo(15, 6)
  })
  it('SVA negativo quando C7 está atrás; platô vertical dá NaN', () => {
    expect(sva(v(270, 100), S1, 0.5).mm).toBeCloseTo(-15, 6)
    expect(sva(v(270, 100), { posteroSup: v(300, 470), anteroSup: v(300, 500) }, 0.5).px).toBeNaN()
  })
  it('15: SS 36,870, PT 17,819, PI 54,689, resíduo 0', () => {
    const r = parametrosPelvicos(S1, v(360, 620), v(370, 630))
    expect(r.SS).toBeCloseTo(36.87, 3)
    expect(r.PT).toBeCloseTo(17.819, 3)
    expect(r.PI).toBeCloseTo(54.689, 3)
    expect(r.residuo).toBeCloseTo(0, 6)
    expect(r.H).toEqual(v(365, 625))
    expect(r.M).toEqual(v(320, 485))
  })
  it('16: cabeças superpostas (PT 4,236, PI 41,106)', () => {
    const r = parametrosPelvicos(S1, v(330, 620), v(330, 620))
    expect(r.SS).toBeCloseTo(36.87, 3)
    expect(r.PT).toBeCloseTo(4.236, 3)
    expect(r.PI).toBeCloseTo(41.106, 3)
  })
  it('17: espelhado dá os mesmos ângulos', () => {
    const r = parametrosPelvicos({ posteroSup: v(300, 470), anteroSup: v(260, 500) }, v(240, 620), v(230, 630))
    expect(r.SS).toBeCloseTo(36.87, 3)
    expect(r.PT).toBeCloseTo(17.819, 3)
    expect(r.PI).toBeCloseTo(54.689, 3)
  })
  it('18: T1SPI -3,814 e TPA 14,005 (= T1SPI + PT)', () => {
    const r = t1spiETpa(v(330, 100), S1, v(360, 620), v(370, 630))
    expect(r.T1SPI).toBeCloseTo(-3.814, 3)
    expect(r.TPA).toBeCloseTo(14.005, 3)
    expect(r.TPA).toBeCloseTo(r.T1SPI + parametrosPelvicos(S1, v(360, 620), v(370, 630)).PT, 3)
  })
  it('19: PI - LL', () => expect(piMenosLl(54.689, -45)).toBeCloseTo(9.689, 3))
  it('32: platô de comprimento zero dá PI NaN', () => {
    const r = parametrosPelvicos({ posteroSup: v(300, 470), anteroSup: v(300, 470) }, v(360, 620), v(370, 630))
    expect(r.PI).toBeNaN()
    expect(r.PT).toBeNaN()
    expect(r.SS).toBeNaN()
    expect(t1spiETpa(v(330, 100), { posteroSup: v(1, 1), anteroSup: v(1, 1) }, v(0, 0), v(1, 1)).TPA).toBeNaN()
  })
})

describe('coluna: deslizamento e ângulo de escorregamento', () => {
  const s1: PlatoSacral = { posteroSup: v(300, 500), anteroSup: v(340, 500) }
  it('20: 45%, grau 2', () => {
    const r = deslizamento(s1, v(318, 498))
    expect(r.porcentagem).toBeCloseTo(45, 6)
    expect(r.grauMeyerding).toBe(2)
  })
  it('21: 75%, grau 3 (limite inclusivo)', () => {
    const r = deslizamento(s1, v(330, 498))
    expect(r.porcentagem).toBeCloseTo(75, 6)
    expect(r.grauMeyerding).toBe(3)
  })
  it('22: 115%, grau 5', () => {
    const r = deslizamento(s1, v(346, 498))
    expect(r.porcentagem).toBeCloseTo(115, 6)
    expect(r.grauMeyerding).toBe(5)
  })
  it('23: -10% (deslizamento posterior), grau 0', () => {
    const r = deslizamento(s1, v(296, 498))
    expect(r.porcentagem).toBeCloseTo(-10, 6)
    expect(r.grauMeyerding).toBe(0)
  })
  it('limites 25, 50 e 100 são do grau de baixo; platô degenerado dá NaN e grau null', () => {
    expect(deslizamento(s1, v(310, 498)).grauMeyerding).toBe(1)
    expect(deslizamento(s1, v(320, 498)).grauMeyerding).toBe(2)
    expect(deslizamento(s1, v(340, 498)).grauMeyerding).toBe(4)
    expect(deslizamento({ posteroSup: v(1, 1), anteroSup: v(1, 1) }, v(2, 2))).toEqual({ porcentagem: NaN, grauMeyerding: null })
  })
  it('24: ângulo de escorregamento +26,565 (cifose)', () => {
    expect(anguloEscorregamento({ post: v(100, 80), ant: v(140, 100) }, v(100, 100), v(100, 200))).toBeCloseTo(26.565, 3)
  })
  it('25: -26,565 (lordótico)', () => {
    expect(anguloEscorregamento({ post: v(100, 80), ant: v(140, 60) }, v(100, 100), v(100, 200))).toBeCloseTo(-26.565, 3)
  })
  it('face do sacro de comprimento zero dá NaN', () => {
    expect(anguloEscorregamento({ post: v(100, 80), ant: v(140, 100) }, v(100, 100), v(100, 100))).toBeNaN()
  })
})

describe('coluna: pedículo, critérios e classes', () => {
  it('26: pedículo a 0,5', () => expect(posicaoPediculo(v(0, 0), v(100, 0), v(25, 0))).toBeCloseTo(0.5, 6))
  it('27: pedículo a 1,2 (além da linha média)', () => expect(posicaoPediculo(v(0, 0), v(100, 0), v(60, 0))).toBeCloseTo(1.2, 6))
  it('pedículo com largura zero dá NaN', () => expect(posicaoPediculo(v(0, 0), v(0, 0), v(1, 0))).toBeNaN())
  it('28: RISSER 0 sem ossificação', () => {
    expect(criteriosRisser({ ossificacao: false, quadrantes: null, fundida: null }).possiveis).toEqual([0])
  })
  it('29: RISSER 5 com quadrantes 4 e fundida', () => {
    expect(criteriosRisser({ ossificacao: true, quadrantes: 4, fundida: true }).possiveis).toEqual([5])
  })
  it('RISSER: quadrantes 4 sem saber se fundiu dá 4 ou 5; 2 quadrantes dá 2; tudo "não sei" dá 0 a 5', () => {
    expect(criteriosRisser({ ossificacao: null, quadrantes: 4, fundida: null }).possiveis).toEqual([4, 5])
    expect(criteriosRisser({ ossificacao: true, quadrantes: 2, fundida: false }).possiveis).toEqual([2])
    expect(criteriosRisser({ ossificacao: null, quadrantes: null, fundida: null }).possiveis).toEqual([0, 1, 2, 3, 4, 5])
    expect(criteriosRisser({ ossificacao: false, quadrantes: null, fundida: true }).possiveis).toEqual([])
  })
  it('30: modificador sagital de LENKE', () => {
    expect(modificadorSagitalLenke(8)).toBe('-')
    expect(modificadorSagitalLenke(25)).toBe('N')
    expect(modificadorSagitalLenke(45)).toBe('+')
    expect(modificadorSagitalLenke(10)).toBe('N')
    expect(modificadorSagitalLenke(40)).toBe('N')
    expect(modificadorSagitalLenke(NaN)).toBeNull()
  })
  it('31: classe de SCHWAB', () => {
    expect(classeSchwab(15, [10, 20])).toBe('+')
    expect(classeSchwab(10, [10, 20])).toBe('0')
    expect(classeSchwab(20, [10, 20])).toBe('+')
    expect(classeSchwab(25, [10, 20])).toBe('++')
    expect(classeSchwab(NaN, [10, 20])).toBeNull()
  })
})

describe('coluna: invariância', () => {
  const mover = (p: Vec, rad: number, t: Vec): Vec => ({
    x: p.x * Math.cos(rad) - p.y * Math.sin(rad) + t.x,
    y: p.x * Math.sin(rad) + p.y * Math.cos(rad) + t.y,
  })
  const pl = (m: (p: Vec) => Vec, p: Plato): Plato => ({ a: m(p.a), b: m(p.b) })
  it('rotação e translação: COBB, PI, TPA, deslizamento, escorregamento, pedículo e apical não mudam', () => {
    const med = (m: (p: Vec) => Vec) => {
      const s1: PlatoSacral = { posteroSup: m(S1.posteroSup), anteroSup: m(S1.anteroSup) }
      return [
        anguloCobb(pl(m, mais20), pl(m, menos20)),
        parametrosPelvicos(s1, m(v(360, 620)), m(v(370, 630))).PI,
        t1spiETpa(m(v(330, 100)), s1, m(v(360, 620)), m(v(370, 630))).TPA,
        deslizamento({ posteroSup: m(v(300, 500)), anteroSup: m(v(340, 500)) }, m(v(318, 498))).porcentagem,
        anguloEscorregamento({ post: m(v(100, 80)), ant: m(v(140, 100)) }, m(v(100, 100)), m(v(100, 200))),
        posicaoPediculo(m(v(0, 0)), m(v(100, 0)), m(v(25, 0))),
        vertebraApical([m(v(100, 0)), m(v(125, 100)), m(v(102, 200))], m(v(100, 0)), m(v(100, 300)), 0.2)!.desvio.mm,
      ]
    }
    const base = med((p) => p)
    const movido = med((p) => mover(p, (30 * Math.PI) / 180, v(-250, 400)))
    base.forEach((x, i) => expect(movido[i], `medida ${i}`).toBeCloseTo(x, 5))
  })
  it('só translação: SS, PT, SVA, T1SPI, equilíbrio coronal e inclinação do platô não mudam', () => {
    const t = (p: Vec): Vec => v(p.x + 123, p.y - 77)
    const s1t: PlatoSacral = { posteroSup: t(S1.posteroSup), anteroSup: t(S1.anteroSup) }
    const a = parametrosPelvicos(S1, v(360, 620), v(370, 630))
    const b = parametrosPelvicos(s1t, t(v(360, 620)), t(v(370, 630)))
    expect(b.SS).toBeCloseTo(a.SS, 9)
    expect(b.PT).toBeCloseTo(a.PT, 9)
    expect(sva(t(v(330, 100)), s1t, 0.5).mm).toBeCloseTo(15, 9)
    expect(t1spiETpa(t(v(330, 100)), s1t, t(v(360, 620)), t(v(370, 630))).T1SPI).toBeCloseTo(-3.814, 3)
    expect(equilibrioCoronal(t(v(120, 0)), t(v(100, 500)), 0.2).desvio.mm).toBeCloseTo(4, 9)
    expect(inclinacaoPlato(pl(t, mais20))).toBeCloseTo(20, 3)
  })
})

describe('coluna: referências', () => {
  type Ref = {
    valor: number | null
    faixa: readonly [number, number] | null
    faixas?: readonly { valor: number | null; faixa: readonly [number, number] | null; fonte: string }[]
    fonte: string
    revisado: boolean
  }
  const refs = Object.entries(REFERENCIAS_COLUNA) as [string, Ref][]
  it('todas têm fonte, revisado false, faixa ordenada e divergência só em faixas', () => {
    for (const [nome, r] of refs) {
      expect(r.fonte.length, nome).toBeGreaterThan(3)
      expect(r.revisado, nome).toBe(false)
      if (r.faixa) expect(r.faixa[0], nome).toBeLessThan(r.faixa[1])
      if (r.faixas) {
        expect(r.valor, nome).toBeNull()
        expect(r.faixa, nome).toBeNull()
        expect(r.faixas.length, nome).toBeGreaterThanOrEqual(2)
        for (const f of r.faixas) {
          expect(f.fonte.length, nome).toBeGreaterThan(3)
          if (f.faixa) expect(f.faixa[0], nome).toBeLessThan(f.faixa[1])
        }
      }
    }
  })
  it('sem fonte confirmada fica null e diz isso', () => {
    for (const k of ['desvioApicalMm', 'tpaNormalGraus'] as const) {
      expect(REFERENCIAS_COLUNA[k].valor, k).toBeNull()
      expect(REFERENCIAS_COLUNA[k].fonte, k).toContain('sem fonte confirmada')
    }
  })
  it('divergências ficam como faixas (cifose, inclinação sacral, escorregamento, erro do COBB)', () => {
    expect(REFERENCIAS_COLUNA.cifoseToracicaGraus.faixas.map((f) => f.faixa)).toEqual([[20, 45], [30, 40]])
    expect(REFERENCIAS_COLUNA.inclinacaoSacralGraus.faixas.map((f) => f.valor)).toEqual([30, 35, 45])
    expect(REFERENCIAS_COLUNA.anguloEscorregamentoGraus.faixas.map((f) => f.valor)).toEqual([20, 30, 45, 55])
    expect(REFERENCIAS_COLUNA.erroMedidaCobbGraus.faixas[0].faixa).toEqual([5, 7])
  })
  it('valores principais', () => {
    expect(REFERENCIAS_COLUNA.incidenciaPelvicaGraus.valor).toBe(52)
    expect(REFERENCIAS_COLUNA.svaMetaSchwabMm.valor).toBe(50)
    expect(REFERENCIAS_COLUNA.piMenosLlMetaSchwabGraus.valor).toBe(9)
    expect(REFERENCIAS_COLUNA.escolioseCobbMinimoGraus.valor).toBe(10)
    expect(REFERENCIAS_COLUNA.lordoseMenosCifoseGraus.faixa).toEqual([20, 30])
  })
  it('só se compara com a referência; sem média o desvio é NaN', () => {
    expect(compararComReferencia(25, REFERENCIAS_COLUNA.lordoseMenosCifoseGraus)).toEqual({ desvioDaMedia: NaN, dentro: true })
    expect(compararComReferencia(52, REFERENCIAS_COLUNA.incidenciaPelvicaGraus)).toEqual({ desvioDaMedia: 0, dentro: null })
  })
})
