import { describe, expect, it } from 'vitest'
import * as R from '../../../src/planejador/nucleo/radioDistal'
import { ESCALAS_EXTREMAS, cat, referenciasValidas, testarInvariancia, testarRobustez, type Gerador, type Transf, type Vec } from './auxiliar'

const pontos = (g: Gerador, n: number): Vec[] => Array.from({ length: n }, () => g.vec())
const T = (t: Transf, ...ps: Vec[]) => ps.map(t.p)

describe('radioDistal (pesado): robustez', () => {
  testarRobustez([
    { nome: 'aoLongoDoEixo', f: R.aoLongoDoEixo, args: ['v', 'v', 'e'] },
    { nome: 'inclinacaoContraEixo', f: R.inclinacaoContraEixo, args: ['v', 'v', 'e'], angulos: (o) => [o], faixa: [-90, 90] },
    { nome: 'inclinacaoRadial', f: R.inclinacaoRadial, args: ['e', 'v', 'v'], angulos: (o) => [o], faixa: [-90, 90] },
    { nome: 'alturaRadial', f: R.alturaRadial, args: ['e', 'v', 'v', 'mm'] },
    { nome: 'varianciaUlnar', f: R.varianciaUlnar, args: ['e', 'v', 'v', 'mm'] },
    { nome: 'tiltVolar', f: R.tiltVolar, args: ['e', 'v', 'v'], angulos: (o) => [o], faixa: [-90, 90] },
    { nome: 'degrauEGap', f: R.degrauEGap, args: ['v', 'v', 'v', 'v', 'mm'] },
    { nome: 'anguloGotaLagrima', f: R.anguloGotaLagrima, args: ['e', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'distanciaAP', f: R.distanciaAP, args: ['v', 'v', 'mm'] },
    { nome: 'profundidadeCavidade', f: R.profundidadeCavidade, args: ['v', 'v', 'v', 'mm'] },
    { nome: 'razaoApSemilunar', f: R.razaoApSemilunar, args: ['v', 'v', 'vs'] },
    { nome: 'alinhamentoCarpal', f: R.alinhamentoCarpal, args: ['e', 'v', 'v', 'v', 'v'], angulos: (o) => [o.anguloGraus], faixa: [0, 90] },
    { nome: 'caixaRadial', f: R.caixaRadial, args: ['v', 'v', 'v', 'v', 'v'] },
    { nome: 'translacaoCoronal', f: R.translacaoCoronal, args: ['v', 'v', 'v', 'v'] },
    { nome: 'razaoCominuicao', f: R.razaoCominuicao, args: ['v', 'v', 'v', 'v'] },
    { nome: 'labioDorsalPA', f: R.labioDorsalPA, args: ['e', 'v', 'v', 'mm'] },
    { nome: 'estiloideUlnar', f: R.estiloideUlnar, args: ['v', 'v', 'v', 'mm'] },
    {
      nome: 'contarLafontaine',
      f: R.contarLafontaine,
      args: [(g) => ({ dorsalMaior20: g.boolCaotico(), cominuicaoDorsal: g.boolCaotico(), articular: g.boolCaotico(), ulna: g.boolCaotico(), idadeMaior60: g.boolCaotico() })],
    },
    { nome: 'compararContralateral', f: R.compararContralateral, args: [(g) => ({ a: g.numCaotico(), b: g.numCaotico() }), (g) => ({ a: g.numCaotico(), b: g.numCaotico() })] },
    { nome: 'grauSoong', f: R.grauSoong, args: ['v', 'v', 'v', 'v', 'v', 'e', 'mm'] },
    { nome: 'comprimentoAteCortical', f: R.comprimentoAteCortical, args: ['v', 'v', 'v', 'v', 'mm'] },
    { nome: 'corticaisProximais', f: R.corticaisProximais, args: ['n'] },
  ])
})

describe('radioDistal (pesado): invariâncias', () => {
  const eixoAleatorio = (g: Gerador): R.Eixo => {
    const prox = g.vec()
    return { prox, dist: g.polar(prox, g.num(100, 400), g.num(0, 360)) }
  }
  const E = (t: Transf, e: R.Eixo): R.Eixo => ({ prox: t.p(e.prox), dist: t.p(e.dist) })

  testarInvariancia(
    'ângulos contra o eixo (inclinação, tilt, gota) e projeções ao longo do eixo em mm',
    (g) => ({ e: eixoAleatorio(g), p: pontos(g, 4), mm: g.num(0.05, 0.5) }),
    ({ e, p, mm }, t) => {
      const [a, b, c, d] = T(t, ...p)
      const et = E(t, e)
      return [
        R.inclinacaoRadial(et, a, b),
        R.tiltVolar(et, c, d),
        R.anguloGotaLagrima(et, a, d),
        R.alturaRadial(et, a, b, mm / t.k).mm,
        R.varianciaUlnar(et, c, d, mm / t.k).mm,
        R.labioDorsalPA(et, a, c, mm / t.k).mm,
        R.aoLongoDoEixo(a, b, et) / t.k,
      ]
    },
  )

  testarInvariancia(
    'degrau, gap, distância AP, cavidade, razão AP/semilunar, cominuição, estiloide ulnar',
    (g) => {
      const c = g.vec()
      return { p: pontos(g, 5), sem: g.arco(c, g.num(30, 80), 0, g.num(90, 250), 6, 2), mm: g.num(0.05, 0.5) }
    },
    ({ p, sem, mm }, t) => {
      const [a, b, c, d, e] = T(t, ...p)
      const k = mm / t.k
      const dg = R.degrauEGap(a, b, c, d, k)
      const es = R.estiloideUlnar(a, b, c, k)
      return [
        dg.degrauMm,
        dg.gapMm,
        R.distanciaAP(a, b, k).mm,
        R.profundidadeCavidade(a, b, e, k).mm,
        R.razaoApSemilunar(a, b, sem.map(t.p)),
        R.razaoCominuicao(a, b, c, d),
        es.nivel,
        es.comprimentoMm,
      ]
    },
    { tol: 1e-6 },
  )

  testarInvariancia(
    'alinhamento carpal, caixa radial, translação coronal e comprimento até a cortical',
    (g) => ({ e: eixoAleatorio(g), p: pontos(g, 6), mm: g.num(0.05, 0.5) }),
    ({ e, p, mm }, t) => {
      const [a, b, c, d, f, h] = T(t, ...p)
      const al = R.alinhamentoCarpal(E(t, e), a, b, c, d)
      const cx = R.caixaRadial(a, b, c, d, f)
      const tc = R.translacaoCoronal(a, b, c, d)
      const dir = { x: h.x - f.x, y: h.y - f.y }
      const cc = R.comprimentoAteCortical(f, dir, a, b, mm / t.k)
      return [al.anguloGraus, cat(al.dentro, [true, false, null]), cx.fracao, cat(cx.dentro, [true, false]), tc.fracaoRadial, cc ? cc.mm : -1]
    },
  )

  testarInvariancia(
    'grau de SOONG e distâncias (o lado volar vem de pontoDorsal, não da imagem)',
    (g) => {
      const e = eixoAleatorio(g)
      return { e, p: pontos(g, 5), mm: g.num(0.05, 0.5) }
    },
    ({ e, p, mm }, t) => {
      const [a, b, c, d, f] = T(t, ...p)
      const s = R.grauSoong(a, b, c, d, f, E(t, e), mm / t.k)
      return [s.grau, s.alemDaLinhaMm, s.distalAoLabioMm]
    },
  )

  for (const t of ESCALAS_EXTREMAS) {
    testarInvariancia(
      `translacaoCoronal com ${t.nome} (limiar absoluto em intersecao)`,
      (g) => pontos(g, 4),
      (p, tt) => {
        const [a, b, c, d] = T(tt, ...p)
        return [R.translacaoCoronal(a, b, c, d).fracaoRadial]
      },
      {
        transformacoes: [t],
      },
    )
  }
})

describe('radioDistal (pesado): casos dirigidos', () => {
  const E: R.Eixo = { prox: { x: 0, y: 0 }, dist: { x: 0, y: 100 } }
  it('simetria: degrauEGap não depende da ordem dos fragmentos nem do sentido da tangente', () => {
    const a = R.degrauEGap({ x: 0, y: 0 }, { x: 10, y: 1 }, { x: 3, y: 4 }, { x: 8, y: -2 }, 0.2)
    const b = R.degrauEGap({ x: 10, y: 1 }, { x: 0, y: 0 }, { x: 8, y: -2 }, { x: 3, y: 4 }, 0.2)
    expect(b.degrauPx).toBeCloseTo(a.degrauPx, 12)
    expect(b.gapPx).toBeCloseTo(a.gapPx, 12)
  })
  it('inclinação contra o eixo é ímpar na troca dos pontos', () => {
    const a = R.inclinacaoContraEixo({ x: 3, y: 50 }, { x: 40, y: 61 }, E)
    expect(R.inclinacaoContraEixo({ x: 40, y: 61 }, { x: 3, y: 50 }, E)).toBeCloseTo(-a, 12)
  })
  it(
    'grauSoong com entrada degenerada (eixo nulo) devolve grau nulo, não 0',
    () => {
      const s = R.grauSoong({ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 5, y: 5 }, { x: -5, y: 5 }, { x: 9, y: 9 }, { prox: { x: 1, y: 1 }, dist: { x: 1, y: 1 } }, 0.1)
      expect(s.grau).toBeNull()
    },
  )
  it('grauSoong com o canto da placa NaN devolve grau nulo', () => {
    const s = R.grauSoong({ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 5, y: 5 }, { x: -5, y: 5 }, { x: Number.NaN, y: 9 }, E, 0.1)
    expect(s.grau).toBeNull()
  })
  it('grauSoong com pontoDorsal sobre a reta da cortical dá lado indefinido (NaN e grau nulo)', () => {
    // pontoDorsal sobre a cortical: o sinal de "além da linha" não tem como ser decidido
    const a = R.grauSoong({ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 0, y: 5 }, { x: 0, y: 20 }, { x: 3, y: -1 }, E, 0.1)
    expect(Number.isNaN(a.alemDaLinhaMm)).toBe(true)
  })
})

describe('radioDistal (pesado): referências', () => {
  it('todo REFERENCIAS_RADIO_DISTAL tem fonte, revisado false e valor dentro da faixa', () => {
    expect(referenciasValidas('REFERENCIAS_RADIO_DISTAL', R.REFERENCIAS_RADIO_DISTAL)).toEqual([])
  })
})
