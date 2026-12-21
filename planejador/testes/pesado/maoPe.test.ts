/** Calcâneo, escafoide e fraturas da mão. */
import { describe, expect, it } from 'vitest'
import * as CA from '../../../src/planejador/nucleo/calcaneo'
import * as ES from '../../../src/planejador/nucleo/escafoide'
import * as MA from '../../../src/planejador/nucleo/maoFraturas'
import { distanciaAReta } from '../../../src/planejador/nucleo/olecrano'
import { razaoCominuicao } from '../../../src/planejador/nucleo/radioDistal'
import { cat, referenciasValidas, testarInvariancia, testarRobustez, type Gerador, type Transf, type Vec } from './auxiliar'

const pontos = (g: Gerador, n: number): Vec[] => Array.from({ length: n }, () => g.vec())
const T = (t: Transf, ...ps: Vec[]) => ps.map(t.p)
const r = (g: number) => (g * Math.PI) / 180

describe('calcâneo, escafoide e mão (pesado): robustez', () => {
  testarRobustez([
    { nome: 'calcaneo.anguloBohler', f: CA.anguloBohler, args: ['v', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [-180, 180] },
    { nome: 'calcaneo.anguloGissane', f: CA.anguloGissane, args: ['v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'calcaneo.alturaCalcaneo', f: CA.alturaCalcaneo, args: ['v', 'v', 'v', 'mm'] },
    { nome: 'calcaneo.larguraPerpendicularAoEixo', f: CA.larguraPerpendicularAoEixo, args: ['e', 'v', 'v', 'mm'] },
    { nome: 'calcaneo.fracaoSuperficie', f: CA.fracaoSuperficie, args: ['v', 'v', 'v', 'v'] },
    { nome: 'calcaneo.desvioMm', f: CA.desvioMm, args: ['v', 'v', 'mm'] },
    { nome: 'escafoide.localizacaoNoEscafoide', f: ES.localizacaoNoEscafoide, args: ['v', 'v', 'v'] },
    { nome: 'escafoide.anguloIntraescafoide', f: ES.anguloIntraescafoide, args: ['v', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'escafoide.razaoAlturaComprimento', f: ES.razaoAlturaComprimento, args: ['v', 'v', 'v', 'mm'] },
    {
      nome: 'escafoide.angulosCarpais',
      f: ES.angulosCarpais,
      args: ['e', 'v', 'v', 'v', 'v', (g) => (g.chance(0.3) ? undefined : g.vecCaotico()), (g) => (g.chance(0.3) ? undefined : g.vecCaotico())],
      angulos: (o) => [o.sl, o.rl, o.cl ?? Number.NaN],
      faixa: [-180, 180],
    },
    { nome: 'escafoide.desvioDoEixoCentral', f: ES.desvioDoEixoCentral, args: ['v', 'v', 'v', 'v', 'mm'], angulos: (o) => [o.anguloGraus], faixa: [0, 90] },
    { nome: 'escafoide.comprimentoParafusoEscafoide', f: ES.comprimentoParafusoEscafoide, args: ['v', 'v', 'mm', (g) => (g.chance(0.5) ? undefined : g.numCaotico())] },
    {
      nome: 'escafoide.contarCriteriosCooney',
      f: ES.contarCriteriosCooney,
      args: [(g) => ({ desvioMaior1mm: g.boolCaotico(), intraescafoideMaior35: g.boolCaotico(), cominuicao: g.boolCaotico(), perilunar: g.boolCaotico(), disi: g.boolCaotico(), poloProximal: g.boolCaotico() })],
    },
    { nome: 'mao.anguloEntreFragmentos', f: MA.anguloEntreFragmentos, args: ['v', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 90] },
    { nome: 'mao.comprimentoOsso', f: MA.comprimentoOsso, args: ['v', 'v', 'mm'] },
    { nome: 'mao.deficitExtensorVahey', f: MA.deficitExtensorVahey, args: ['n'] },
    { nome: 'mao.razaoTracoDiametro', f: MA.razaoTracoDiametro, args: ['v', 'v', 'v', 'v'] },
    { nome: 'mao.distanciaBordaEmDiametros', f: MA.distanciaBordaEmDiametros, args: ['v', 'v', 'v', 'n', 'mm'] },
    { nome: 'mao.referenciaAngulacao', f: MA.referenciaAngulacao, args: [(g) => g.int(1, 5), (g) => g.escolha(['colo', 'diafise'])] },
    { nome: 'mao.contarRotacaoClinica', f: MA.contarRotacaoClinica, args: [(g) => ({ sobreposicao: g.boolCaotico(), planoUnhas: g.boolCaotico(), naoApontaEscafoide: g.boolCaotico() })] },
  ])
})

describe('calcâneo, escafoide e mão (pesado): invariâncias', () => {
  testarInvariancia(
    'BÖHLER (sinal pelo ponto plantar), GISSANE, altura, HARRIS, fração da superfície',
    (g) => {
      // calcâneo em perfil com orientação qualquer
      const base = g.vec()
      const ang = g.num(0, 360)
      const ant = base
      const tub = g.polar(base, g.num(150, 250), ang)
      const meio = { x: (ant.x + tub.x) / 2, y: (ant.y + tub.y) / 2 }
      const faceta = g.polar(meio, g.num(10, 40), ang - 90 + g.num(-20, 20))
      const plantar = g.polar(meio, 80, ang + 90 + g.num(-30, 30))
      return { ant, tub, faceta, plantar, p: pontos(g, 4), mm: g.num(0.05, 0.4) }
    },
    ({ ant, tub, faceta, plantar, p, mm }, t) => {
      const [a, tb, f, pl, b, c, d, e] = T(t, ant, tub, faceta, plantar, ...p)
      const k = mm / t.k
      return [
        CA.anguloBohler(a, f, tb, pl),
        CA.anguloGissane(f, a, tb),
        CA.alturaCalcaneo(f, a, tb, k).mm,
        CA.larguraPerpendicularAoEixo({ prox: a, dist: tb }, b, c, k).mm,
        CA.fracaoSuperficie(a, tb, d, e),
        CA.desvioMm(d, e, k).mm,
      ]
    },
  )

  testarInvariancia(
    'escafoide: terço, intraescafoide, razão, ângulos carpais SL/RL/CL (RL com sinal pelo corno dorsal), eixo central',
    (g) => {
      const prox = g.vec()
      const ang = g.num(0, 360)
      const e = { prox, dist: g.polar(prox, 300, ang) }
      const cv = g.polar(e.dist, 30, ang + 90)
      const cd = g.polar(cv, 40, ang - 90 + g.num(-25, 25))
      return { e, cv, cd, p: pontos(g, 6), mm: g.num(0.05, 0.4) }
    },
    ({ e, cv, cd, p, mm }, t) => {
      const [ep, ed, v, d, a, b, c, h, i, j] = T(t, e.prox, e.dist, cv, cd, ...p)
      const k = mm / t.k
      const ca = ES.angulosCarpais({ prox: ep, dist: ed }, a, b, v, d, c, h)
      const lo = ES.localizacaoNoEscafoide(a, b, c)
      const ra = ES.razaoAlturaComprimento(a, b, c, k)
      const dc = ES.desvioDoEixoCentral(a, b, i, j, k)
      return [
        lo.t,
        cat(lo.terco, ['proximal', 'medio', 'distal', 'fora']),
        ES.anguloIntraescafoide(a, b, c, h),
        ra.razao,
        ra.alturaMm,
        ca.sl,
        ca.rl,
        ca.cl ?? 999,
        dc.maxMm,
        dc.anguloGraus,
      ]
    },
  )

  testarInvariancia(
    'mão: ângulo entre fragmentos, comprimento, razão do traço, borda em diâmetros',
    (g) => ({ p: pontos(g, 6), mm: g.num(0.05, 0.4) }),
    ({ p, mm }, t) => {
      const q = T(t, ...p)
      const k = mm / t.k
      return [
        MA.anguloEntreFragmentos(q[0], q[1], q[2], q[3]),
        MA.comprimentoOsso(q[0], q[4], k).mm,
        MA.razaoTracoDiametro(q[0], q[1], q[2], q[3]),
        MA.distanciaBordaEmDiametros(q[5], q[0], q[1], 2.0, k),
      ]
    },
  )
})

describe('calcâneo, escafoide e mão (pesado): casos dirigidos', () => {
  it('BÖHLER: oráculo de 30 graus normal e de -10 (invertido), o lado plantar decide o sinal', () => {
    // processo anterior e tuberosidade na mesma altura; a faceta acima (y menor) forma ângulos de 15 de cada lado
    const ant = { x: 0, y: 0 }
    const tub = { x: 200, y: 0 }
    const faceta = { x: 100, y: -100 * Math.tan(r(15)) }
    const plantar = { x: 100, y: 80 }
    expect(CA.anguloBohler(ant, faceta, tub, plantar)).toBeCloseTo(30, 9)
    const afundada = { x: 100, y: 100 * Math.tan(r(5)) }
    expect(CA.anguloBohler(ant, afundada, tub, plantar)).toBeCloseTo(-10, 9)
  })
  it('altura do calcâneo = distanciaAReta do olécrano (reaproveitada)', () => {
    const a = { x: 3, y: 7 }
    const b = { x: 200, y: 31 }
    const f = { x: 90, y: -50 }
    expect(CA.alturaCalcaneo(f, a, b, 0.3)).toEqual(distanciaAReta(f, a, b, 0.3))
  })
  it('razão traço/diâmetro da mão = razão de cominuição do rádio (mesma fórmula)', () => {
    const q = [{ x: 0, y: 0 }, { x: 13, y: 4 }, { x: 2, y: 30 }, { x: 22, y: 33 }]
    expect(MA.razaoTracoDiametro(q[0], q[1], q[2], q[3])).toBeCloseTo(razaoCominuicao(q[0], q[1], q[2], q[3]), 12)
  })
  it('ângulos carpais: oráculo SL 47, RL +10 (semilunar estendido) e CL', () => {
    // rádio descendo em +y (prox -> dist); dorsal = +x
    const eixo = { prox: { x: 0, y: 0 }, dist: { x: 0, y: 300 } }
    // semilunar estendido 10 graus: eixo do semilunar (perpendicular aos cornos, para distal) inclinado para dorsal
    const vS = { x: Math.sin(r(10)), y: Math.cos(r(10)) }
    const centro = { x: 0, y: 340 }
    const h = { x: vS.y, y: -vS.x } // de volar para dorsal, perpendicular a vS
    const cornoVolar = { x: centro.x - 15 * h.x, y: centro.y - 15 * h.y }
    const cornoDorsal = { x: centro.x + 15 * h.x, y: centro.y + 15 * h.y }
    // escafoide a 47 graus do semilunar, inclinado para volar
    const vE = { x: Math.sin(r(10 - 47)), y: Math.cos(r(10 - 47)) }
    const ep = { x: -20, y: 320 }
    const ed = { x: ep.x + 60 * vE.x, y: ep.y + 60 * vE.y }
    const cap = { x: centro.x + 5, y: centro.y + 20 }
    const vC = { x: Math.sin(r(-5)), y: Math.cos(r(-5)) }
    const res = ES.angulosCarpais(eixo, ep, ed, cornoVolar, cornoDorsal, cap, { x: cap.x + 50 * vC.x, y: cap.y + 50 * vC.y })
    expect(res.sl).toBeCloseTo(47, 9)
    expect(res.rl).toBeCloseTo(10, 9)
    expect(res.cl!).toBeCloseTo(15, 9)
  })
  it('Vahey: 12 graus por mm, negativo conta zero', () => {
    expect(MA.deficitExtensorVahey(2)).toBe(24)
    expect(MA.deficitExtensorVahey(-3)).toBe(0)
    expect(MA.deficitExtensorVahey(Number.NaN)).toBeNaN()
  })
  it('referência de angulação: toda faixa com min <= max e fonte, para os 5 dedos e os dois locais', () => {
    for (const d of [1, 2, 3, 4, 5] as const) {
      for (const l of ['colo', 'diafise'] as const) {
        for (const f of MA.referenciaAngulacao(d, l).faixas) {
          expect(f.fonte.length).toBeGreaterThan(0)
          if (f.min !== undefined && f.max !== undefined) expect(f.min).toBeLessThanOrEqual(f.max)
        }
      }
    }
  })
})

describe('calcâneo, escafoide e mão (pesado): referências', () => {
  it('REFERENCIAS_CALCANEO, REFERENCIAS_ESCAFOIDE e REFERENCIAS_MAO_FRATURAS', () => {
    expect([
      ...referenciasValidas('REFERENCIAS_CALCANEO', CA.REFERENCIAS_CALCANEO),
      ...referenciasValidas('REFERENCIAS_ESCAFOIDE', ES.REFERENCIAS_ESCAFOIDE),
      ...referenciasValidas('REFERENCIAS_MAO_FRATURAS', MA.REFERENCIAS_MAO_FRATURAS),
    ]).toEqual([])
  })
})
