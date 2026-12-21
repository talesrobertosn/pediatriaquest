/** Tornozelo, diáfises (haste) e planalto tibial. */
import { describe, expect, it } from 'vitest'
import * as TZ from '../../../src/planejador/nucleo/tornozelo'
import * as D from '../../../src/planejador/nucleo/diafise'
import * as P from '../../../src/planejador/nucleo/planaltoTibial'
import { slopeTibial } from '../../../src/planejador/nucleo/perfilJoelho'
import { ESCALAS_EXTREMAS, cat, referenciasValidas, testarInvariancia, testarRobustez, type Gerador, type Transf, type Vec } from './auxiliar'

const pontos = (g: Gerador, n: number): Vec[] => Array.from({ length: n }, () => g.vec())
const T = (t: Transf, ...ps: Vec[]) => ps.map(t.p)
const plafond = (g: Gerador): TZ.Plafond => ({ lat: g.vecCaotico(), med: g.vecCaotico() })

describe('tornozelo (pesado): robustez', () => {
  testarRobustez([
    { nome: 'dirPlafond', f: TZ.dirPlafond, args: [plafond] },
    { nome: 'distanciaParalelaMm', f: TZ.distanciaParalelaMm, args: ['v', 'v', plafond, 'mm'] },
    { nome: 'alturaSobrePlafondMm', f: TZ.alturaSobrePlafondMm, args: ['v', plafond, 'mm', 'v'] },
    { nome: 'espacoClaroMedialMm', f: TZ.espacoClaroMedialMm, args: ['v', 'v', plafond, 'mm'] },
    { nome: 'espacoClaroSuperiorMm', f: TZ.espacoClaroSuperiorMm, args: [plafond, 'v', 'v', 'mm'] },
    { nome: 'espacoClaroTibiofibularMm', f: TZ.espacoClaroTibiofibularMm, args: ['v', 'v', plafond, 'mm'] },
    { nome: 'sobreposicaoTibiofibularMm', f: TZ.sobreposicaoTibiofibularMm, args: ['v', 'v', plafond, 'mm'] },
    { nome: 'sobreposicaoPctFibula', f: TZ.sobreposicaoPctFibula, args: ['n', 'n'] },
    { nome: 'anguloTalocrural', f: TZ.anguloTalocrural, args: [plafond, 'v', 'v'], angulos: (o) => [o.paralelo, o.perpendicular], faixa: [0, 90] },
    { nome: 'inclinacaoTalar', f: TZ.inclinacaoTalar, args: [plafond, 'v', 'v', 'mm'], angulos: (o) => [o.graus], faixa: [-90, 90] },
    { nome: 'varianciaFibularMm', f: TZ.varianciaFibularMm, args: ['v', 'v', plafond, 'mm', 'v'] },
    { nome: 'fragmentoPosteriorPct', f: TZ.fragmentoPosteriorPct, args: ['v', 'v', 'v'] },
    { nome: 'degrauArticularMm', f: TZ.degrauArticularMm, args: ['v', 'v', 'v', 'mm'] },
    { nome: 'diferencaContralateral', f: TZ.diferencaContralateral, args: ['n', 'n'] },
    { nome: 'parafusoSindesmose', f: TZ.parafusoSindesmose, args: ['v', 'v', plafond, 'mm', 'v'], angulos: (o) => [o.anguloComPlafond], faixa: [0, 90] },
  ])
})

describe('diafise (pesado): robustez', () => {
  testarRobustez([
    { nome: 'comprimentoHasteMm', f: D.comprimentoHasteMm, args: ['vs', 'mm'] },
    { nome: 'tamanhosVizinhos', f: D.tamanhosVizinhos, args: ['n', (g) => Array.from({ length: g.int(0, 6) }, () => g.numCaotico())] },
    { nome: 'diametroIstmoMm', f: D.diametroIstmoMm, args: [(g) => Array.from({ length: g.int(0, 4) }, () => [g.vecCaotico(), g.vecCaotico()]), 'v', 'v', 'mm'] },
    { nome: 'folgaFresagemMm', f: D.folgaFresagemMm, args: ['n', 'n'] },
    { nome: 'desvioAngular', f: D.desvioAngular, args: ['v', 'v', 'v', 'v', 'v'], angulos: (o) => [o.graus], faixa: [0, 90] },
    { nome: 'encurtamentoMm', f: D.encurtamentoMm, args: ['n', 'n'] },
    { nome: 'translacaoPct', f: D.translacaoPct, args: ['n', 'n'] },
    { nome: 'desvioEntradaFemurMm', f: D.desvioEntradaFemurMm, args: ['v', 'v', 'v', 'mm', 'v'] },
    { nome: 'entradaTibiaAP', f: D.entradaTibiaAP, args: ['v', 'v', 'v', 'mm'] },
    { nome: 'distanciaAoTracoMm', f: D.distanciaAoTracoMm, args: ['v', 'v', 'v', 'mm'] },
    { nome: 'anguloTracoComPerpendicular', f: D.anguloTracoComPerpendicular, args: ['v', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 90] },
  ])
})

describe('planaltoTibial (pesado): robustez', () => {
  testarRobustez([
    { nome: 'abaixoDaLinha', f: P.abaixoDaLinha, args: ['e', 'v', 'v', 'v'] },
    { nome: 'afundamento', f: P.afundamento, args: ['e', 'v', 'v', 'v', 'mm'] },
    { nome: 'fracaoAfundada', f: P.fracaoAfundada, args: ['v', 'v', 'v', 'v'] },
    { nome: 'alargamentoLateral', f: P.alargamentoLateral, args: ['v', 'v', 'v', 'v', 'mm'] },
    { nome: 'alargamentoTotal', f: P.alargamentoTotal, args: ['v', 'v', 'v', 'v', 'mm'] },
    { nome: 'inclinacaoFragmento', f: P.inclinacaoFragmento, args: ['v', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 90] },
    { nome: 'desnivelPlanaltos', f: P.desnivelPlanaltos, args: ['e', 'v', 'v', 'mm'] },
    { nome: 'mpta', f: P.mpta, args: ['e', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'slopeNoPlanalto', f: P.slopeNoPlanalto, args: ['e', 'v', 'v'], angulos: (o) => [o], faixa: [-90, 90] },
    { nome: 'anguloFemorotibial', f: P.anguloFemorotibial, args: ['e', 'e', 'v', 'v'], angulos: (o) => [o], faixa: [-180, 180] },
    { nome: 'fragmentoPosteromedial', f: P.fragmentoPosteromedial, args: ['e', 'v', 'v', 'v', 'v', 'mm'], angulos: (o) => [o.anguloSagital], faixa: [0, 90] },
    { nome: 'distanciaSubcondral', f: P.distanciaSubcondral, args: ['v', 'v', 'v', 'v', 'mm'] },
    { nome: 'anguloComInterlinha', f: P.anguloComInterlinha, args: ['v', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 90] },
    { nome: 'contarColunasLuo', f: P.contarColunasLuo, args: [(g) => ({ lateral: g.boolCaotico(), medial: g.boolCaotico(), posterior: g.boolCaotico() })] },
    {
      nome: 'sugerirSchatzker',
      f: P.sugerirSchatzker,
      args: [(g) => ({ planalto: g.escolha(['lateral', 'medial', 'ambos', null]), cunha: g.boolCaotico(), afundamento: g.boolCaotico(), blocoPresoDiafise: g.boolCaotico() })],
    },
  ])
})

describe('perna (pesado): invariâncias', () => {
  const plaf = (g: Gerador) => {
    const lat = g.vec()
    const ang = g.num(0, 360)
    const med = g.polar(lat, g.num(80, 200), ang)
    const prox = g.polar(lat, 150, ang + g.escolha([90, -90]) + g.num(-30, 30))
    return { lat, med, prox, ang }
  }

  testarInvariancia(
    'tornozelo: espaços claros, sobreposição, alturas, talocrural, inclinação talar, sindesmose (mm proporcionais)',
    (g) => ({ pl: plaf(g), p: pontos(g, 6), mm: g.num(0.05, 0.4) }),
    ({ pl, p, mm }, t) => {
      const [lat, med, prox, a, b, c, d, e, f] = T(t, pl.lat, pl.med, pl.prox, ...p)
      const k = mm / t.k
      const pf = { lat, med }
      const tf = TZ.espacoClaroTibiofibularMm(a, b, pf, k)
      const it = TZ.inclinacaoTalar(pf, c, d, k)
      const ps = TZ.parafusoSindesmose(e, f, pf, k, prox)
      const tc = TZ.anguloTalocrural(pf, a, f)
      return [
        TZ.espacoClaroMedialMm(a, b, pf, k),
        TZ.espacoClaroSuperiorMm(pf, c, d, k),
        tf.mm,
        tf.alturaMm,
        TZ.sobreposicaoTibiofibularMm(a, b, pf, k),
        TZ.alturaSobrePlafondMm(c, pf, k, prox),
        TZ.varianciaFibularMm(a, d, pf, k, prox),
        it.graus,
        it.difMm,
        ps.alturaMm,
        ps.anguloComPlafond,
        ps.comprimentoMm,
        tc.paralelo,
        TZ.fragmentoPosteriorPct(a, b, c),
        TZ.degrauArticularMm(a, b, c, k),
      ]
    },
  )

  testarInvariancia(
    'diáfise: comprimento, istmo, desvio angular e ápice (a referência transforma junto), entrada, traço',
    (g) => ({ p: pontos(g, 9), mm: g.num(0.05, 0.4) }),
    ({ p, mm }, t) => {
      const q = T(t, ...p)
      const k = mm / t.k
      // refPositiva é um VETOR: transforma pela parte linear
      const o = t.p({ x: 0, y: 0 })
      const ref = { x: t.p(p[8]).x - o.x, y: t.p(p[8]).y - o.y }
      const da = D.desvioAngular(q[0], q[1], q[2], q[3], ref)
      const ta = D.entradaTibiaAP(q[4], q[5], q[6], k)
      return [
        D.comprimentoHasteMm([q[0], q[1], q[2]], k),
        D.diametroIstmoMm([[q[0], q[1]], [q[2], q[3]]], q[4], q[5], k).mm,
        da.graus,
        cat(da.apice, ['positivo', 'negativo', 'nenhum']),
        D.desvioEntradaFemurMm(q[4], q[5], q[6], k, ref),
        ta.pctDoLateral,
        ta.mmLateralAMedia,
        D.distanciaAoTracoMm(q[7], q[0], q[1], k),
        D.anguloTracoComPerpendicular(q[0], q[1], q[2], q[3]),
      ]
    },
  )

  testarInvariancia(
    'planalto: afundamento (lado distal vem do eixo), alargamentos, desnível, MPTA, slope, femorotibial (sinal pelos pontos medial/lateral)',
    (g) => {
      const prox = g.vec()
      const ang = g.num(0, 360)
      const dist = g.polar(prox, 300, ang)
      return { e: { prox, dist }, f: { prox: g.polar(prox, -300, ang + g.num(-12, 12)), dist: g.polar(prox, -20, ang) }, p: pontos(g, 6), mm: g.num(0.05, 0.4) }
    },
    ({ e, f, p, mm }, t) => {
      const [ep, ed, fp, fd, a, b, c, d, h, i] = T(t, e.prox, e.dist, f.prox, f.dist, ...p)
      const k = mm / t.k
      const et = { prox: ep, dist: ed }
      const pm = P.fragmentoPosteromedial(et, a, b, c, d, k)
      const sc = P.distanciaSubcondral(a, b, c, d, k)
      return [
        P.afundamento(et, a, b, c, k).mm,
        P.fracaoAfundada(a, b, c, d),
        P.alargamentoLateral(a, b, c, d, k).mm,
        P.alargamentoTotal(a, b, c, d, k).mm,
        P.inclinacaoFragmento(a, b, c, d),
        P.desnivelPlanaltos(et, h, i, k).mm,
        P.mpta(et, h, i),
        P.slopeNoPlanalto(et, h, i),
        P.anguloFemorotibial({ prox: fp, dist: fd }, et, h, i),
        pm.alturaMm,
        pm.anguloSagital,
        sc.mm,
        cat(sc.cruza, [true, false]),
        P.anguloComInterlinha(a, b, c, d),
      ]
    },
  )

  for (const t of ESCALAS_EXTREMAS) {
    testarInvariancia(
      `planalto e tornozelo com ${t.nome}`,
      (g) => ({ pl: plaf(g), p: pontos(g, 4) }),
      ({ pl, p }, tt) => {
        const [lat, med, prox, a, b, c, d] = T(tt, pl.lat, pl.med, pl.prox, ...p)
        return [
          TZ.alturaSobrePlafondMm(c, { lat, med }, 0.2 / tt.k, prox),
          P.afundamento({ prox, dist: lat }, a, b, d, 0.2 / tt.k).mm,
          P.anguloFemorotibial({ prox: a, dist: b }, { prox, dist: lat }, c, d),
        ]
      },
      { transformacoes: [t] },
    )
  }
})

describe('perna (pesado): casos dirigidos', () => {
  const E: P.Eixo = { prox: { x: 0, y: 0 }, dist: { x: 0, y: 100 } }
  it('slope do planalto e tilt do rádio são a mesma construção: concordam em pontos válidos', async () => {
    const { tiltVolar } = await import('../../../src/planejador/nucleo/radioDistal')
    for (const [a, b] of [
      [{ x: -20, y: 5 }, { x: 25, y: 9 }],
      [{ x: 30, y: 2 }, { x: -10, y: -6 }],
    ] as [Vec, Vec][]) {
      expect(P.slopeNoPlanalto(E, a, b)).toBeCloseTo(tiltVolar(E, a, b), 12)
      expect(P.slopeNoPlanalto(E, a, b)).toBeCloseTo(slopeTibial({ planaltoA: a, planaltoP: b, eixoProx: E.prox, eixoDist: E.dist }), 12)
    }
  })
  it('slopeNoPlanalto com planaltoA = planaltoP devolve NaN (como tiltVolar), não 0', async () => {
    const { tiltVolar } = await import('../../../src/planejador/nucleo/radioDistal')
    const a = { x: 10, y: 10 }
    expect(tiltVolar(E, a, a)).toBeNaN()
    expect(P.slopeNoPlanalto(E, a, a)).toBeNaN()
  })
  it('MPTA é o ângulo medial: 90 com interlinha perpendicular, 87 num varo leve, independe do lado da imagem', () => {
    expect(P.mpta(E, { x: -40, y: 0 }, { x: 40, y: 0 })).toBeCloseTo(90, 9)
    const r = (g: number) => (g * Math.PI) / 180
    // planalto medial 3 graus mais baixo (mais distal) -> MPTA 87
    const med = { x: -40 * Math.cos(r(3)), y: 40 * Math.sin(r(3)) }
    const lat = { x: 40 * Math.cos(r(3)), y: -40 * Math.sin(r(3)) }
    expect(P.mpta(E, med, lat)).toBeCloseTo(87, 9)
    expect(P.mpta(E, { x: -med.x, y: med.y }, { x: -lat.x, y: lat.y })).toBeCloseTo(87, 9)
  })
  it('femorotibial: valgo positivo (fêmur desce para medial), varo negativo', () => {
    const tib: P.Eixo = { prox: { x: 0, y: 0 }, dist: { x: 0, y: 300 } }
    const med = { x: 40, y: 0 }
    const lat = { x: -40, y: 0 }
    // medial = +x; fêmur desce para medial: começa em -x
    const fem: P.Eixo = { prox: { x: -50, y: -400 }, dist: { x: 0, y: -10 } }
    expect(P.anguloFemorotibial(fem, tib, med, lat)).toBeGreaterThan(0)
    const femVaro: P.Eixo = { prox: { x: 50, y: -400 }, dist: { x: 0, y: -10 } }
    expect(P.anguloFemorotibial(femVaro, tib, med, lat)).toBeLessThan(0)
  })
  it('fragmento posterior do tornozelo = fração da superfície do calcâneo (mesma construção, x100)', async () => {
    const { fracaoSuperficie } = await import('../../../src/planejador/nucleo/calcaneo')
    const a = { x: 0, y: 0 }
    const b = { x: 40, y: 3 }
    const s = { x: 27, y: -5 }
    expect(TZ.fragmentoPosteriorPct(a, b, s)).toBeCloseTo(100 * fracaoSuperficie(a, b, s, b), 9)
  })
  it('degrau do tornozelo = degrau de degrauEGap (rádio distal) com o fragmento contra o ponto A', async () => {
    const { degrauEGap } = await import('../../../src/planejador/nucleo/radioDistal')
    const a = { x: 3, y: 1 }
    const b = { x: 50, y: 8 }
    const f = { x: 21, y: 9 }
    expect(TZ.degrauArticularMm(a, b, f, 0.25)).toBeCloseTo(degrauEGap(a, b, a, f, 0.25).degrauMm, 12)
  })
  it('traço da diáfise contra a perpendicular = Pauwels na convenção "perpendicularDiafise"', async () => {
    const { anguloPauwels } = await import('../../../src/planejador/nucleo/coloFemur')
    const t1 = { x: 0, y: 0 }
    const t2 = { x: 30, y: 17 }
    const e1 = { x: 5, y: -100 }
    const e2 = { x: 12, y: 200 }
    expect(D.anguloTracoComPerpendicular(t1, t2, e1, e2)).toBeCloseTo(anguloPauwels(t1, t2, e1, e2, 'perpendicularDiafise'), 12)
  })
  it('desvioAngular com refPositiva NaN devolve ápice "nenhum"', () => {
    const r = D.desvioAngular({ x: 0, y: 0 }, { x: 0, y: 100 }, { x: 0, y: 110 }, { x: 20, y: 300 }, { x: Number.NaN, y: 0 })
    expect(r.apice).toBe('nenhum')
  })
  it('Schatzker: lateral sem cunha e sem afundamento é incoerente (lista vazia); nada nulo devolve os seis', () => {
    expect(P.sugerirSchatzker({ planalto: 'lateral', cunha: false, afundamento: false, blocoPresoDiafise: null })).toEqual([])
    expect(P.sugerirSchatzker({ planalto: null, cunha: null, afundamento: null, blocoPresoDiafise: null })).toHaveLength(6)
  })
})

describe('perna (pesado): referências', () => {
  it('REFERENCIAS_TORNOZELO, REFERENCIAS_DIAFISE e REFERENCIAS_PLANALTO têm fonte e revisado false', () => {
    expect([
      ...referenciasValidas('REFERENCIAS_TORNOZELO', TZ.REFERENCIAS_TORNOZELO),
      ...referenciasValidas('REFERENCIAS_DIAFISE', D.REFERENCIAS_DIAFISE),
      ...referenciasValidas('REFERENCIAS_PLANALTO', P.REFERENCIAS_PLANALTO),
    ]).toEqual([])
  })
})
