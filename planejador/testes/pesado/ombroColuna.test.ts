/** Ombro (artroplastia) e coluna. */
import { describe, expect, it } from 'vitest'
import * as OM from '../../../src/planejador/nucleo/ombro'
import * as UP from '../../../src/planejador/nucleo/umeroProximal'
import * as CO from '../../../src/planejador/nucleo/coluna'
import { ROTACOES, cat, referenciasValidas, testarInvariancia, testarRobustez, type Gerador, type Transf, type Vec } from './auxiliar'

const pontos = (g: Gerador, n: number): Vec[] => Array.from({ length: n }, () => g.vec())
const T = (t: Transf, ...ps: Vec[]) => ps.map(t.p)
const r = (g: number) => (g * Math.PI) / 180
const fossa = (g: Gerador): OM.Fossa => ({ medial: g.vecCaotico(), lateral: g.vecCaotico() })
const glen = (g: Gerador): OM.Glenoide => ({ sup: g.vecCaotico(), inf: g.vecCaotico() })
const plato = (g: Gerador): CO.Plato => ({ a: g.vecCaotico(), b: g.vecCaotico() })
const s1 = (g: Gerador): CO.PlatoSacral => ({ posteroSup: g.vecCaotico(), anteroSup: g.vecCaotico() })

describe('ombro (pesado): robustez', () => {
  testarRobustez([
    { nome: 'inclinacaoContraFossa', f: OM.inclinacaoContraFossa, args: [fossa, 'v', 'v'], angulos: (o) => [o], faixa: [-90, 90] },
    { nome: 'anguloBeta', f: OM.anguloBeta, args: [fossa, glen], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'anguloRSA', f: OM.anguloRSA, args: [fossa, 'v', 'v'], angulos: (o) => [o.graus], faixa: [0, 90] },
    { nome: 'anguloTSA', f: OM.anguloTSA, args: [fossa, glen], angulos: (o) => [o], faixa: [0, 90] },
    { nome: 'anguloCriticoOmbro', f: OM.anguloCriticoOmbro, args: [glen, 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'indiceAcromial', f: OM.indiceAcromial, args: [glen, 'v', 'v'] },
    { nome: 'offsetLateral', f: OM.offsetLateral, args: ['v', 'v', (g) => (g.chance(0.2) ? null : { prox: g.vecCaotico(), dist: g.vecCaotico() }), 'mm'] },
    { nome: 'offsetMedial', f: OM.offsetMedial, args: ['e', 'v', 'mm'] },
    { nome: 'anguloCervicodiafisario', f: OM.anguloCervicodiafisario, args: ['e', 'v', 'v'], angulos: (o) => [o.acd, o.complemento], faixa: [0, 180] },
    { nome: 'deslocamentoCentro', f: OM.deslocamentoCentro, args: [glen, 'v', 'v', 'v', 'mm'] },
    { nome: 'anguloLSA', f: OM.anguloLSA, args: ['v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'anguloDSA', f: OM.anguloDSA, args: ['v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'posicaoPlacaBase', f: OM.posicaoPlacaBase, args: [glen, fossa, 'v', 'v', 'vn', 'mm'], angulos: (o) => [o.inclinacaoGraus], faixa: [-90, 90] },
    { nome: 'notchingRelativo', f: OM.notchingRelativo, args: ['v', 'v', 'v', 'v', 'mm', (g) => (g.chance(0.5) ? undefined : g.numCaotico())] },
    { nome: 'diferencaRaioGlenoide', f: OM.diferencaRaioGlenoide, args: ['n', 'n'] },
    { nome: 'variacao', f: OM.variacao, args: [(g) => ({ px: g.numCaotico(), mm: g.numCaotico() }), (g) => ({ px: g.numCaotico(), mm: g.numCaotico() })] },
    {
      nome: 'criteriosHamada',
      f: OM.criteriosHamada,
      args: [(g) => ({ iauMm: g.chance(0.2) ? null : g.numCaotico(), concavidadeAcromio: g.boolCaotico(), estreitamentoGU: g.boolCaotico(), colapsoCabeca: g.boolCaotico() })],
    },
    {
      nome: 'criteriosSirveaux',
      f: OM.criteriosSirveaux,
      args: [(g) => ({ defeito: g.boolCaotico(), limitadoAoPilar: g.boolCaotico(), alcancaParafuso: g.boolCaotico(), alemDoParafuso: g.boolCaotico(), sobPlacaBase: g.boolCaotico() })],
    },
    {
      nome: 'criteriosWalch',
      f: OM.criteriosWalch,
      args: [
        (g) => ({
          cabecaCentrada: g.boolCaotico(),
          linhaCortaCabeca: g.boolCaotico(),
          biconcava: g.boolCaotico(),
          retroversaoMaior15ComSubluxacao70: g.boolCaotico(),
          displasicaRetroversaoMaior25: g.boolCaotico(),
          anterior: g.boolCaotico(),
        }),
      ],
    },
  ])
})

describe('coluna (pesado): robustez', () => {
  testarRobustez([
    { nome: 'inclinacaoPlato', f: CO.inclinacaoPlato, args: [plato], angulos: (o) => [o], faixa: [-90, 90] },
    { nome: 'anguloCobb', f: CO.anguloCobb, args: [plato, plato], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'ladoConvexoNaImagem', f: CO.ladoConvexoNaImagem, args: [plato, plato] },
    { nome: 'cobbSagital', f: CO.cobbSagital, args: [plato, plato, 'v'], angulos: (o) => [o], faixa: [-180, 180] },
    {
      nome: 'sugerirTerminais',
      f: CO.sugerirTerminais,
      args: [(g) => Array.from({ length: g.int(0, 6) }, () => g.grausCaotico()), (g) => Array.from({ length: g.int(0, 6) }, () => g.grausCaotico())],
    },
    { nome: 'vertebraApical', f: CO.vertebraApical, args: ['vs', 'v', 'v', 'mm'] },
    { nome: 'equilibrioCoronal', f: CO.equilibrioCoronal, args: ['v', 'v', 'mm'] },
    { nome: 'sva', f: CO.sva, args: ['v', s1, 'mm'] },
    { nome: 'parametrosPelvicos', f: CO.parametrosPelvicos, args: [s1, 'v', 'v'], angulos: (o) => [o.PI, o.SS], faixa: [0, 180] },
    { nome: 't1spiETpa', f: CO.t1spiETpa, args: ['v', s1, 'v', 'v'], angulos: (o) => [o.T1SPI, o.TPA], faixa: [-180, 180] },
    { nome: 'piMenosLl', f: CO.piMenosLl, args: ['g', 'g'] },
    { nome: 'deslizamento', f: CO.deslizamento, args: [s1, 'v'] },
    { nome: 'anguloEscorregamento', f: CO.anguloEscorregamento, args: [(g) => ({ post: g.vecCaotico(), ant: g.vecCaotico() }), 'v', 'v'], angulos: (o) => [o], faixa: [-90, 90] },
    { nome: 'posicaoPediculo', f: CO.posicaoPediculo, args: ['v', 'v', 'v'] },
    { nome: 'criteriosRisser', f: CO.criteriosRisser, args: [(g) => ({ ossificacao: g.boolCaotico(), quadrantes: g.escolha([0, 1, 2, 3, 4, null]), fundida: g.boolCaotico() })] },
    { nome: 'modificadorSagitalLenke', f: CO.modificadorSagitalLenke, args: ['g'] },
    { nome: 'classeSchwab', f: CO.classeSchwab, args: ['n', (g) => [g.numCaotico(), g.numCaotico()]] },
  ])
})

describe('ombro e coluna (pesado): invariâncias', () => {
  testarInvariancia(
    'ombro: beta, RSA, TSA, ângulo crítico, índice acromial, offsets, ACD, centro de rotação, LSA/DSA, placa base, notching',
    (g) => {
      const med = g.vec()
      const ang = g.num(0, 360)
      const lat = g.polar(med, 150, ang + g.num(-10, 10))
      const inf = g.polar(lat, 60, ang + 90 + g.num(-15, 15))
      const sup = g.polar(inf, 40, ang - 90 + g.num(-20, 20))
      return { fo: { medial: med, lateral: lat }, gl: { sup, inf }, p: pontos(g, 6), mm: g.num(0.05, 0.4) }
    },
    ({ fo, gl, p, mm }, t) => {
      const [m, l, s, i, a, b, c, d, e, f] = T(t, fo.medial, fo.lateral, gl.sup, gl.inf, ...p)
      const k = mm / t.k
      const F = { medial: m, lateral: l }
      const G = { sup: s, inf: i }
      const rsa = OM.anguloRSA(F, a, b)
      const ol = OM.offsetLateral(a, b, { prox: c, dist: d }, k)
      const dc = OM.deslocamentoCentro(G, e, a, b, k)
      const pb = OM.posicaoPlacaBase(G, F, a, b, c, k)
      const no = OM.notchingRelativo(c, d, e, f, k, 1)
      return [
        OM.anguloBeta(F, G),
        rsa.graus,
        cat(rsa.sentido, ['inferior', 'superior', 'neutro']),
        OM.anguloTSA(F, G),
        OM.anguloCriticoOmbro(G, a),
        OM.indiceAcromial(G, a, b),
        ol.direta.mm,
        ol.perpendicular ? ol.perpendicular.mm : 999,
        OM.offsetMedial({ prox: c, dist: d }, e, k).mm,
        OM.anguloCervicodiafisario({ prox: c, dist: d }, a, b).acd,
        dc.lateralMm,
        dc.distalMm,
        OM.anguloLSA(a, s, b),
        OM.anguloDSA(a, s, b),
        pb.alturaBase.mm,
        pb.inclinacaoGraus,
        pb.excessoInferior ? pb.excessoInferior.mm : 999,
        no.distanciaMm,
        cat(no.tocaParafuso, [true, false]),
        cat(no.alemDoParafuso, [true, false]),
      ]
    },
    { tol: 1e-6 },
  )

  // Coluna: COBB, PI e TPA não dependem da vertical (rotações pequenas); SVA, PT, SS e T1SPI dependem
  const colunaGerar = (g: Gerador) => {
    const tS = g.num(-35, 35)
    const tI = g.num(-35, 35)
    const cs = g.vec()
    const ci = { x: cs.x + g.num(-60, 60), y: cs.y + g.num(150, 400) }
    const pl = (c: Vec, t: number) => ({ a: g.polar(c, 40, 180 + t), b: g.polar(c, 40, t) })
    // pelve em perfil, anterior para +x: S1 inclinado (SS 30 a 50), cabeças à frente e abaixo
    const m = g.vec()
    const ss = g.num(25, 50)
    const post = g.polar(m, 22, 180 - ss)
    const ant = g.polar(m, 22, -ss)
    const h = { x: m.x + g.num(10, 60), y: m.y + g.num(60, 120) }
    return { sup: pl(cs, -tS), inf: pl(ci, -tI), s1: { posteroSup: post, anteroSup: ant }, h1: { x: h.x - 3, y: h.y + 2 }, h2: { x: h.x + 3, y: h.y - 2 }, t1: { x: m.x + g.num(-80, 80), y: m.y - g.num(300, 500) } }
  }
  testarInvariancia(
    'coluna: COBB, PI, TPA e deslizamento são invariantes a rotação pequena, translação e escala; lado convexo troca no espelho',
    colunaGerar,
    ({ sup, inf, s1: s, h1, h2, t1 }, t) => {
      const P = (pl: CO.Plato) => ({ a: t.p(pl.a), b: t.p(pl.b) })
      const S = { posteroSup: t.p(s.posteroSup), anteroSup: t.p(s.anteroSup) }
      const pp = CO.parametrosPelvicos(S, t.p(h1), t.p(h2))
      const tp = CO.t1spiETpa(t.p(t1), S, t.p(h1), t.p(h2))
      const lado = CO.ladoConvexoNaImagem(P(sup), P(inf))
      return [
        CO.anguloCobb(P(sup), P(inf)),
        pp.PI,
        tp.TPA,
        CO.deslizamento(S, t.p(h1)).porcentagem,
        t.espelho ? -cat(lado, ['direita', 'esquerda']) * 2 + 1 : cat(lado, ['direita', 'esquerda']) * 2 - 1,
      ]
    },
    {
      transformacoes: [
        ...[-15, 8, 20].map((g) => ({ ...ROTACOES[0], nome: `rotação ${g}`, rot: g, p: (v: Vec) => ({ x: v.x * Math.cos(r(g)) - v.y * Math.sin(r(g)), y: v.x * Math.sin(r(g)) + v.y * Math.cos(r(g)) }) })),
        { nome: 'translação', p: (v: Vec) => ({ x: v.x + 500, y: v.y - 2000 }), k: 1, espelho: false, rot: 0 },
        { nome: 'escala 3', p: (v: Vec) => ({ x: v.x * 3, y: v.y * 3 }), k: 3, espelho: false, rot: 0 },
        { nome: 'espelho x', p: (v: Vec) => ({ x: -v.x, y: v.y }), k: 1, espelho: true, rot: 0 },
      ],
    },
  )

  testarInvariancia(
    'coluna: SVA, PT, SS e T1SPI não mudam no espelho (o sentido anterior vem de S1) nem com escala/translação',
    colunaGerar,
    ({ s1: s, h1, h2, t1 }, t) => {
      const S = { posteroSup: t.p(s.posteroSup), anteroSup: t.p(s.anteroSup) }
      const pp = CO.parametrosPelvicos(S, t.p(h1), t.p(h2))
      const tp = CO.t1spiETpa(t.p(t1), S, t.p(h1), t.p(h2))
      return [CO.sva(t.p(t1), S, 0.2 / t.k).mm, pp.PT, pp.SS, pp.residuo, tp.T1SPI]
    },
    { semRotacao: true },
  )

  testarInvariancia(
    'coluna: PI não depende da vertical também em rotações grandes (o JSDoc diz que PI não depende dela)',
    colunaGerar,
    ({ s1: s, h1, h2 }, t) => [CO.parametrosPelvicos({ posteroSup: t.p(s.posteroSup), anteroSup: t.p(s.anteroSup) }, t.p(h1), t.p(h2)).PI],
    {
      transformacoes: ROTACOES.filter((x) => Math.abs(x.rot) >= 90),
    },
  )
})

describe('ombro e coluna (pesado): casos dirigidos', () => {
  it('reexportações do ombro são as mesmas funções do úmero proximal', () => {
    expect(OM.alturaCabecaTuberculo).toBe(UP.alturaCabecaTuberculo)
    expect(OM.distanciaAcromioCabeca).toBe(UP.distanciaAcromioCabeca)
    expect(OM.cabecaPorCirculo).toBe(UP.cabecaPorCirculo)
  })
  it('beta de MAURER: glenoide perpendicular à fossa = 90; com inclinação inferior de 10 = 100', () => {
    const fo = { medial: { x: 0, y: 0 }, lateral: { x: 100, y: 0 } }
    expect(OM.anguloBeta(fo, { inf: { x: 120, y: 30 }, sup: { x: 120, y: -30 } })).toBeCloseTo(90, 12)
    // sup mais lateral que inf: face voltada para baixo = inclinação inferior
    const sup = { x: 120 + 60 * Math.sin(r(10)), y: 30 - 60 * Math.cos(r(10)) }
    expect(OM.anguloBeta(fo, { inf: { x: 120, y: 30 }, sup })).toBeCloseTo(100, 9)
    expect(OM.anguloRSA(fo, { x: 120, y: 30 }, sup).sentido).toBe('inferior')
  })
  it('HAMADA com intervalo de 3 mm e colapso "não sei" mantém o grau 5 (o colapso não foi respondido)', () => {
    const r1 = OM.criteriosHamada({ iauMm: 3, concavidadeAcromio: null, estreitamentoGU: null, colapsoCabeca: null })
    expect(r1.possiveis).toContain(5)
  })
  it('HAMADA: sem intervalo e sem colapso respondido, o 5 continua possível (comparação com o caso acima)', () => {
    expect(OM.criteriosHamada({ iauMm: null, concavidadeAcromio: null, estreitamentoGU: null, colapsoCabeca: null }).possiveis).toContain(5)
  })
  it('SIRVEAUX: respostas cumulativas coerentes dão um grau só', () => {
    expect(OM.criteriosSirveaux({ defeito: true, limitadoAoPilar: false, alcancaParafuso: true, alemDoParafuso: true, sobPlacaBase: false }).possiveis).toEqual([3])
  })
  it('COBB: oráculo de 40 graus (platôs a +20 e -20), lado convexo pela interseção', () => {
    const sup = { a: { x: 0, y: 0 }, b: { x: 100 * Math.cos(r(20)), y: -100 * Math.sin(r(20)) } }
    const inf = { a: { x: 0, y: 300 }, b: { x: 100 * Math.cos(r(20)), y: 300 + 100 * Math.sin(r(20)) } }
    expect(CO.anguloCobb(sup, inf)).toBeCloseTo(40, 9)
    // platôs se abrem para a direita: interseção à esquerda, convexidade à direita
    expect(CO.ladoConvexoNaImagem(sup, inf)).toBe('direita')
    expect(CO.anguloCobb({ a: sup.b, b: sup.a }, inf)).toBeCloseTo(40, 9)
  })
  it('COBB acima de 90 graus (curva grave de 110) é medido como 110, não 70', () => {
    const sup = { a: { x: 0, y: 0 }, b: { x: 100 * Math.cos(r(55)), y: -100 * Math.sin(r(55)) } }
    const inf = { a: { x: 0, y: 300 }, b: { x: 100 * Math.cos(r(55)), y: 300 + 100 * Math.sin(r(55)) } }
    expect(CO.anguloCobb(sup, inf)).toBeCloseTo(110, 9)
  })
  it('parâmetros pélvicos: oráculo PI = PT + SS com PT e SS construídos', () => {
    for (const [ss, pt] of [
      [40, 12],
      [30, -5],
      [50, 25],
    ]) {
      const m = { x: 500, y: 500 }
      const s = {
        posteroSup: { x: m.x - 22 * Math.cos(r(ss)), y: m.y - 22 * Math.sin(r(ss)) },
        anteroSup: { x: m.x + 22 * Math.cos(r(ss)), y: m.y + 22 * Math.sin(r(ss)) },
      }
      // H a 100 px de M, PT graus à frente da vertical
      const H = { x: m.x + 100 * Math.sin(r(pt)), y: m.y + 100 * Math.cos(r(pt)) }
      const p = CO.parametrosPelvicos(s, H, H)
      expect(p.SS).toBeCloseTo(ss, 9)
      expect(p.PT).toBeCloseTo(pt, 9)
      expect(p.PI).toBeCloseTo(ss + pt, 9)
      expect(p.residuo).toBeCloseTo(0, 9)
    }
  })
  it('TPA = T1SPI + PT (JSDoc) vale com sinal quando T1 fica atrás da reta H-M', () => {
    const m = { x: 500, y: 500 }
    const s = { posteroSup: { x: 480, y: 485 }, anteroSup: { x: 520, y: 515 } }
    const H = { x: m.x + 100 * Math.sin((5 * Math.PI) / 180), y: m.y + 100 * Math.cos((5 * Math.PI) / 180) }
    // T1 20 graus atrás da vertical por H
    const t1 = { x: H.x - 500 * Math.sin((20 * Math.PI) / 180), y: H.y - 500 * Math.cos((20 * Math.PI) / 180) }
    const pt = CO.parametrosPelvicos(s, H, H).PT
    const r2 = CO.t1spiETpa(t1, s, H, H)
    expect(r2.TPA).toBeCloseTo(r2.T1SPI + pt, 6)
  })
  it('TPA = T1SPI + PT no caso usual (T1 à frente)', () => {
    const s = { posteroSup: { x: 480, y: 485 }, anteroSup: { x: 520, y: 515 } }
    const H = { x: 520, y: 590 }
    const t1 = { x: 560, y: 100 }
    const pt = CO.parametrosPelvicos(s, H, H).PT
    const r2 = CO.t1spiETpa(t1, s, H, H)
    expect(r2.TPA).toBeCloseTo(r2.T1SPI + pt, 9)
  })
  it('Meyerding: 25 é I, 25,01 é II, negativo (retrolistese) é 0', () => {
    const s = { posteroSup: { x: 0, y: 0 }, anteroSup: { x: 100, y: 0 } }
    expect(CO.deslizamento(s, { x: 25, y: -3 }).grauMeyerding).toBe(1)
    expect(CO.deslizamento(s, { x: 25.01, y: -3 }).grauMeyerding).toBe(2)
    expect(CO.deslizamento(s, { x: -5, y: -3 }).grauMeyerding).toBe(0)
  })
  it('cobbSagital com retas não paralelas e coordenadas minúsculas dá o mesmo que na escala 1 (interseção com limiar relativo)', () => {
    const k = 1e-9
    const sup = { a: { x: 0, y: 0 }, b: { x: 100 * k, y: -20 * k } }
    const inf = { a: { x: 0, y: 300 * k }, b: { x: 100 * k, y: 320 * k } }
    expect(Math.abs(CO.cobbSagital(sup, inf, { x: 1, y: 0 }))).toBeCloseTo(CO.anguloCobb(sup, inf), 6)
  })
})

describe('ombro e coluna (pesado): referências', () => {
  it('REFERENCIAS_OMBRO e REFERENCIAS_COLUNA', () => {
    expect([...referenciasValidas('REFERENCIAS_OMBRO', OM.REFERENCIAS_OMBRO), ...referenciasValidas('REFERENCIAS_COLUNA', CO.REFERENCIAS_COLUNA)]).toEqual([])
  })
})
