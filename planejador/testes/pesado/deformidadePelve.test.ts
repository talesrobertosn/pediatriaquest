/** Deformidade (CORA de Paley) e acetábulo/anel pélvico. */
import { describe, expect, it } from 'vitest'
import * as DF from '../../../src/planejador/nucleo/deformidade'
import * as AP from '../../../src/planejador/nucleo/acetabuloPelve'
import { cora } from '../../../src/planejador/nucleo/osteotomia'
import { mMPTA } from '../../../src/planejador/nucleo/membro'
import type { MarcosMembro } from '../../../src/planejador/nucleo/membro'
import { ESCALAS_EXTREMAS, cat, referenciasValidas, testarInvariancia, testarRobustez, type Gerador, type Transf, type Vec } from './auxiliar'

const pontos = (g: Gerador, n: number): Vec[] => Array.from({ length: n }, () => g.vec())
const T = (t: Transf, ...ps: Vec[]) => ps.map(t.p)
const seg = (g: Gerador): DF.Segmentos => ({ quadril: g.vecCaotico(), joelho: g.vecCaotico(), tornozelo: g.vecCaotico() })
const nomesRef = Object.keys(DF.REFERENCIAS_DEFORMIDADE) as DF.NomeReferenciaDeformidade[]

describe('deformidade (pesado): robustez', () => {
  testarRobustez([
    {
      nome: 'compararComReferencia',
      f: DF.compararComReferencia,
      args: ['n', (g) => ({ valor: g.chance(0.3) ? null : g.numCaotico(), faixa: g.chance(0.3) ? null : [g.numCaotico(), g.numCaotico()] })],
    },
    { nome: 'mLPFA', f: DF.mLPFA, args: ['v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'aMPFA', f: DF.aMPFA, args: ['v', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'LDTA', f: DF.LDTA, args: ['v', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'PDFA', f: DF.PDFA, args: ['v', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'PPTAdoSlope', f: DF.PPTAdoSlope, args: ['g'] },
    { nome: 'ADTA', f: DF.ADTA, args: ['v', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'foraDaFaixa', f: DF.foraDaFaixa, args: [(g) => Object.fromEntries(nomesRef.filter(() => g.chance(0.6)).map((n) => [n, g.chance(0.5) ? g.num(-10, 200) : g.numCaotico()]))] },
    { nome: 'coraOrientado', f: DF.coraOrientado, args: ['e', 'e'], angulos: (o) => [o.magnitudeGraus], faixa: [0, 90] },
    { nome: 'bissetrizCora', f: DF.bissetrizCora, args: ['e', 'e'] },
    { nome: 'distanciaAoApice', f: DF.distanciaAoApice, args: ['v', 'v', 'mm'] },
    { nome: 'nivelAoLongoDoEixo', f: DF.nivelAoLongoDoEixo, args: ['v', 'v', 'v', 'e', 'mm'] },
    { nome: 'compararNiveis', f: DF.compararNiveis, args: ['n', 'n', 'n'] },
    { nome: 'planoObliquo', f: DF.planoObliquo, args: ['g', 'g'], angulos: (o) => [o.magnitudeGraus], faixa: [0, 90] },
    { nome: 'translacaoNoNivel', f: DF.translacaoNoNivel, args: ['e', 'e', 'v', 'mm'] },
    { nome: 'translacaoObliqua', f: DF.translacaoObliqua, args: ['n', 'n'] },
    { nome: 'regraDePaley', f: DF.regraDePaley, args: ['e', 'e', 'v', 'v', 'v', 'n'] },
    { nome: 'tipoDeCunha', f: DF.tipoDeCunha, args: ['v', 'v', 'v', 'g'] },
    { nome: 'alturaCunhaPorLargura', f: DF.alturaCunhaPorLargura, args: ['n', 'g'] },
    { nome: 'anguloPorAltura', f: DF.anguloPorAltura, args: ['n', 'n'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'variacaoComprimentoOsso', f: DF.variacaoComprimentoOsso, args: ['v', 'v', 'g', 'e', 'mm'] },
    { nome: 'variacaoComprimentoMembro', f: DF.variacaoComprimentoMembro, args: ['v', 'v', 'v', 'mm'] },
    { nome: 'inclinacaoInterlinha', f: DF.inclinacaoInterlinha, args: ['v', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 90] },
    { nome: 'discrepancia', f: DF.discrepancia, args: [seg, seg, 'mm'] },
    { nome: 'obliquidadePelvica', f: DF.obliquidadePelvica, args: ['v', 'v', 'v', 'v', 'v', 'mm'] },
    { nome: 'discrepanciaComBlocos', f: DF.discrepanciaComBlocos, args: ['n', 'n'] },
  ])
})

describe('acetábulo e pelve (pesado): robustez', () => {
  testarRobustez([
    { nome: 'centroDaCabeca', f: AP.centroDaCabeca, args: ['vs'] },
    { nome: 'direcaoCranial', f: AP.direcaoCranial, args: ['v', 'v', 'v'] },
    { nome: 'arcoDoTeto', f: AP.arcoDoTeto, args: ['v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    {
      nome: 'compararArcos',
      f: AP.compararArcos,
      args: [(g) => ({ medial: g.chance(0.2) ? undefined : g.grausCaotico(), anterior: g.grausCaotico(), posterior: g.grausCaotico() }), (g) => g.escolha(['matta45', 'vrahas'])],
    },
    { nome: 'desvioMaximo', f: AP.desvioMaximo, args: [(g) => Array.from({ length: g.int(0, 5) }, () => g.numCaotico())] },
    { nome: 'qualidadeReducaoMatta', f: AP.qualidadeReducaoMatta, args: ['n'] },
    { nome: 'gotaIlioisquiatica', f: AP.gotaIlioisquiatica, args: ['v', 'v', 'v', 'mm'] },
    { nome: 'distanciaMm', f: AP.distanciaMm, args: ['v', 'v', 'mm'] },
    { nome: 'deslocamentoVertical', f: AP.deslocamentoVertical, args: ['v', 'v', 'v', 'v', 'mm'] },
    { nome: 'deslocamentoHorizontal', f: AP.deslocamentoHorizontal, args: ['v', 'v', 'v', 'v', 'mm'] },
    { nome: 'keshishyan', f: AP.keshishyan, args: ['v', 'v', 'v', 'v', 'mm'] },
    { nome: 'grauTornettaMatta', f: AP.grauTornettaMatta, args: ['n'] },
    {
      nome: 'letournelCompativeis',
      f: AP.letournelCompativeis,
      args: [(g) => ({ iliopectinea: g.boolCaotico(), ilioisquiatica: g.boolCaotico(), paredePosterior: g.boolCaotico(), ramoIsquiopubico: g.boolCaotico(), tetoLigadoAoIlio: g.boolCaotico(), hemitransversoPosterior: g.boolCaotico() })],
    },
    {
      nome: 'youngBurgessCompativeis',
      f: AP.youngBurgessCompativeis,
      args: [
        (g) => ({
          impaccaoSacro: g.boolCaotico(),
          crescente: g.boolCaotico(),
          livroAbertoContralateral: g.boolCaotico(),
          diastaseMm: g.chance(0.3) ? null : g.numCaotico(),
          siAnteriorAberta: g.boolCaotico(),
          siPosteriorRota: g.boolCaotico(),
          hemipelveSubida: g.boolCaotico(),
        }),
      ],
    },
  ])
})

const eixo = (g: Gerador, de?: Vec, ang?: number) => {
  const prox = de ?? g.vec()
  return { prox, dist: g.polar(prox, g.num(150, 350), ang ?? g.num(0, 360)) }
}
const ET = (t: Transf, e: { prox: Vec; dist: Vec }) => ({ prox: t.p(e.prox), dist: t.p(e.dist) })

describe('deformidade e pelve (pesado): invariâncias', () => {
  testarInvariancia(
    'ângulos articulares, CORA (ponto covariante), magnitude, nível, distância ao ápice',
    (g) => {
      const ang = g.num(0, 360)
      const p = eixo(g, undefined, ang)
      const d = eixo(g, g.polar(p.dist, g.num(20, 100), ang + g.num(-60, 60)), ang + g.num(-40, 40))
      return { p, d, q: pontos(g, 5), mm: g.num(0.05, 0.4) }
    },
    ({ p, d, q, mm }, t) => {
      const [a, b, c, e, f] = T(t, ...q)
      const k = mm / t.k
      const pt = ET(t, p)
      const dt = ET(t, d)
      const co = DF.coraOrientado(pt, dt)
      const co0 = DF.coraOrientado(p, d)
      const esp = co0 ? t.p(co0.ponto) : null
      return [
        DF.mLPFA(a, b, c),
        DF.aMPFA(a, b, c, e),
        DF.LDTA(a, b, c, e),
        DF.PDFA(a, b, c, e),
        DF.ADTA(a, b, c, e),
        DF.inclinacaoInterlinha(a, b, c, e),
        co ? co.magnitudeGraus : 999,
        co ? cat(co.invertido, [true, false]) : 999,
        co && esp ? (co.ponto.x - esp.x) / t.k / (1 + Math.hypot(esp.x, esp.y) / t.k) : 999,
        co && esp ? (co.ponto.y - esp.y) / t.k / (1 + Math.hypot(esp.x, esp.y) / t.k) : 999,
        DF.nivelAoLongoDoEixo(f, a, b, pt, k).mm,
        co ? DF.distanciaAoApice(co.ponto, f, k).mm : 999,
        DF.variacaoComprimentoMembro(a, b, c, k).mm,
      ]
    },
    { tol: 1e-6 },
  )

  testarInvariancia(
    'regra de Paley (tolerância em px escala junto), cunha e comprimento do osso (rotação troca de sinal no espelho)',
    (g) => {
      const ang = g.num(0, 360)
      const p = eixo(g, undefined, ang)
      const d = eixo(g, g.polar(p.dist, g.num(20, 100), ang + g.num(-60, 60)), ang + g.num(-40, 40))
      return { p, d, q: pontos(g, 5), rot: g.num(-30, 30), mm: g.num(0.05, 0.4) }
    },
    ({ p, d, q, rot, mm }, t) => {
      const [a, b, c, e, f] = T(t, ...q)
      const k = mm / t.k
      const pt = ET(t, p)
      const dt = ET(t, d)
      const giro = t.espelho ? -rot : rot
      const rp = DF.regraDePaley(pt, dt, a, b, c, 30 * t.k)
      const tn = DF.translacaoNoNivel(pt, dt, e, k)
      return [
        rp ? rp.regra : 999,
        rp ? rp.distAcaBissetrizPx / t.k : 999,
        cat(DF.tipoDeCunha(a, b, c, giro), ['abertura', 'fechamento', 'neutra', null]),
        DF.variacaoComprimentoOsso(e, f, giro, pt, k).mm,
        tn.mm,
      ]
    },
    // translacaoNoNivel tem sinal pelo lado da IMAGEM (documentado): só se compara fora do espelho e da rotação
    { tol: 1e-6, ignorarNoEspelho: [4], semRotacao: false, opostos: [] },
  )

  testarInvariancia(
    'discrepância e obliquidade (lado vem dos pontos D/E e do ponto cranial)',
    (g) => ({ q: pontos(g, 11), mm: g.num(0.05, 0.4) }),
    ({ q, mm }, t) => {
      const s = T(t, ...q)
      const k = mm / t.k
      const di = DF.discrepancia({ quadril: s[0], joelho: s[1], tornozelo: s[2] }, { quadril: s[3], joelho: s[4], tornozelo: s[5] }, k)
      const ob = DF.obliquidadePelvica(s[6], s[7], s[8], s[9], s[10], k)
      return [di.femurMm, di.tibiaMm, di.totalMm, cat(di.maisCurto, ['D', 'E', 'iguais', null]), ob.mm, cat(ob.maisBaixo, ['D', 'E', 'iguais', null])]
    },
  )

  testarInvariancia(
    'pelve: cabeça, arco do teto (cranial pelas gotas), gota ilioisquiática, deslocamentos, KESHISHYAN',
    (g) => {
      const c = g.vec()
      return { q: pontos(g, 8), cab: g.arco(c, g.num(40, 90), 0, 180, 6, 0.5), mm: g.num(0.05, 0.4) }
    },
    ({ q, cab, mm }, t) => {
      const s = T(t, ...q)
      const k = mm / t.k
      const cc = AP.centroDaCabeca(cab.map(t.p))
      const cr = AP.direcaoCranial(s[0], s[1], s[2])
      const dv = AP.deslocamentoVertical(s[0], s[1], s[3], s[4], k)
      const dh = AP.deslocamentoHorizontal(s[0], s[1], s[3], s[4], k)
      const ke = AP.keshishyan(s[4], s[5], s[6], s[7], k)
      return [
        cc ? cc.raioPx / t.k : 999,
        cc && cr ? AP.arcoDoTeto(cc.centro, cr, s[5]) : 999,
        AP.gotaIlioisquiatica(s[3], s[4], s[5], k).mm,
        dv.mm,
        cat(dv.maisCranial, ['D', 'E', 'iguais', null]),
        dh.mm,
        cat(dh.maisAfastado, ['D', 'E', 'iguais', null]),
        ke.razao,
        ke.diferencaMm,
      ]
    },
  )

  for (const t of ESCALAS_EXTREMAS) {
    testarInvariancia(
      `coraOrientado com ${t.nome}`,
      (g) => {
        const ang = g.num(0, 360)
        const p = eixo(g, undefined, ang)
        return { p, d: eixo(g, g.polar(p.dist, 50, ang), ang + g.num(5, 40)) }
      },
      ({ p, d }, tt) => {
        const c = DF.coraOrientado(ET(tt, p), ET(tt, d))
        return [c ? c.magnitudeGraus : 999]
      },
      {
        transformacoes: [t],
      },
    )
  }
})

describe('deformidade e pelve (pesado): casos dirigidos', () => {
  // Fêmur normal no AP (x positivo = lateral, y para baixo): cabeça na origem, ponta do trocânter 50 px lateral,
  // eixo mecânico com 3 graus (joelho medial), eixo anatômico 6 graus mais inclinado (proximal lateral).
  const quadril = { x: 0, y: 0 }
  const trocanter = { x: 50, y: 0 }
  const joelho = { x: -450 * Math.tan((3 * Math.PI) / 180), y: 450 }
  const anatProx = { x: joelho.x + 450 * Math.tan((9 * Math.PI) / 180), y: 0 }
  it('mLPFA de um fêmur normal fica na faixa de PALEY (85 a 95)', () => {
    const v = DF.mLPFA(quadril, joelho, trocanter)
    expect(v).toBeGreaterThanOrEqual(85)
    expect(v).toBeLessThanOrEqual(95)
  })
  it('aMPFA de um fêmur normal fica entre ~78 e 89 (lado distal, como PALEY; corrigido em 14/12)', () => {
    const v = DF.aMPFA(anatProx, joelho, trocanter, quadril)
    expect(v).toBeGreaterThanOrEqual(78)
    expect(v).toBeLessThanOrEqual(89)
  })
  it('aMPFA é o ângulo do lado distal (mesma reta)', () => {
    const v = DF.aMPFA(anatProx, joelho, trocanter, quadril)
    const ladoDistal = DF.mLPFA(trocanter, { x: trocanter.x + (joelho.x - anatProx.x), y: trocanter.y + (joelho.y - anatProx.y) }, quadril)
    expect(v).toBeCloseTo(ladoDistal, 9)
  })
  it('LDTA, PDFA e ADTA medem o quadrante de dentro do osso (como o mLPFA e o mLDFA)', () => {
    // tíbia com pilão perpendicular inclinado 3 graus: LDTA = 87 ou 93 conforme o lado
    expect(DF.LDTA({ x: 0, y: 0 }, { x: 0, y: 400 }, { x: -30, y: 400 + 30 * Math.tan((3 * Math.PI) / 180) }, { x: 30, y: 400 - 30 * Math.tan((3 * Math.PI) / 180) })).toBeCloseTo(87, 9)
    // perfil do fêmur: junção posterior 7 graus mais proximal -> PDFA 83
    expect(DF.PDFA({ x: 0, y: 0 }, { x: 0, y: 400 }, { x: -20, y: 400 + 20 * Math.tan((7 * Math.PI) / 180) }, { x: 20, y: 400 - 20 * Math.tan((7 * Math.PI) / 180) })).toBeCloseTo(83, 9)
    // perfil da tíbia (anterior = +x): pilão anterior 10 graus mais proximal -> ADTA 80
    expect(DF.ADTA({ x: 0, y: 0 }, { x: 0, y: 400 }, { x: 20, y: 400 - 20 * Math.tan((10 * Math.PI) / 180) }, { x: -20, y: 400 + 20 * Math.tan((10 * Math.PI) / 180) })).toBeCloseTo(80, 9)
  })
  it('coraOrientado concorda com osteotomia.cora quando os eixos têm o mesmo sentido', () => {
    const p = { prox: { x: 0, y: 0 }, dist: { x: 10, y: 300 } }
    const d = { prox: { x: 15, y: 320 }, dist: { x: 90, y: 600 } }
    const a = DF.coraOrientado(p, d)!
    const b = cora(p.prox, p.dist, d.prox, d.dist)!
    expect(a.invertido).toBe(false)
    expect(a.ponto.x).toBeCloseTo(b.ponto.x, 9)
    expect(a.ponto.y).toBeCloseTo(b.ponto.y, 9)
    expect(a.magnitudeGraus).toBeCloseTo(b.magnitudeGraus, 12)
  })
  it('coraOrientado com o eixo distal desenhado ao contrário dá a mesma magnitude e o mesmo ponto', () => {
    const p = { prox: { x: 0, y: 0 }, dist: { x: 10, y: 300 } }
    const d = { prox: { x: 15, y: 320 }, dist: { x: 90, y: 600 } }
    const a = DF.coraOrientado(p, d)!
    const b = DF.coraOrientado(p, { prox: d.dist, dist: d.prox })!
    expect(b.invertido).toBe(true)
    expect(b.magnitudeGraus).toBeCloseTo(a.magnitudeGraus, 12)
    expect(b.ponto.x).toBeCloseTo(a.ponto.x, 9)
  })
  it('bissetriz passa pelo CORA e faz ângulos iguais com os dois eixos', () => {
    const p = { prox: { x: 0, y: 0 }, dist: { x: 10, y: 300 } }
    const d = { prox: { x: 15, y: 320 }, dist: { x: 120, y: 600 } }
    const b = DF.bissetrizCora(p, d)!
    const u = { x: 10, y: 300 }
    const v = { x: 105, y: 280 }
    const ang = (a: Vec, c: Vec) => Math.acos(Math.abs(a.x * c.x + a.y * c.y) / Math.hypot(a.x, a.y) / Math.hypot(c.x, c.y))
    expect(ang(b.direcao, u)).toBeCloseTo(ang(b.direcao, v), 12)
  })
  it('PPTA do slope do planalto: 90 - slope', () => {
    expect(DF.PPTAdoSlope(7)).toBe(83)
  })
  it('LDTA mede o mesmo ângulo que mMPTA na tíbia (pilão no lugar do planalto, ângulo lateral distal)', () => {
    // tíbia vertical; pilão perpendicular: 90 nos dois
    const m = { joelhoTibia: { x: 0, y: 0 }, tornozelo: { x: 0, y: 400 }, planaltoMedial: { x: 40, y: 0 }, planaltoLateral: { x: -40, y: 0 } } as unknown as MarcosMembro
    expect(mMPTA(m)).toBeCloseTo(90, 12)
    expect(DF.LDTA({ x: 0, y: 0 }, { x: 0, y: 400 }, { x: 30, y: 400 }, { x: -30, y: 400 })).toBeCloseTo(90, 12)
  })
  it('alturaCunhaPorLargura com ângulo de 90 ou mais dá tangente NaN, não negativa ou gigante', () => {
    const r = DF.alturaCunhaPorLargura(60, 120)
    expect(Number.isNaN(r.tangenteMm) || r.tangenteMm >= 0).toBe(true)
    const r90 = DF.alturaCunhaPorLargura(60, 90)
    expect(Number.isNaN(r90.tangenteMm) || r90.tangenteMm < 1e6).toBe(true)
  })
  it('cunha: espelhar a imagem e inverter o sentido da rotação não muda o tipo', () => {
    const e = { x: 100, y: 0 }
    const h = { x: 0, y: 0 }
    const ref = { x: 50, y: 80 }
    const tipo = DF.tipoDeCunha(e, h, ref, 10)
    expect(DF.tipoDeCunha({ x: -e.x, y: e.y }, { x: -h.x, y: h.y }, { x: -ref.x, y: ref.y }, -10)).toBe(tipo)
  })
  it('Matta e Tornetta: limites inclusivos como o JSDoc diz', () => {
    expect(AP.qualidadeReducaoMatta(1)).toBe('anatomica')
    expect(AP.qualidadeReducaoMatta(3)).toBe('imperfeita')
    expect(AP.qualidadeReducaoMatta(3.0001)).toBe('ruim')
    expect(AP.grauTornettaMatta(4)).toBe('excelente')
    expect(AP.grauTornettaMatta(20)).toBe('regular')
  })
  it('LETOURNEL: tudo nulo devolve os dez; tudo respondido devolve no máximo um', () => {
    const tudoNulo = { iliopectinea: null, ilioisquiatica: null, paredePosterior: null, ramoIsquiopubico: null, tetoLigadoAoIlio: null, hemitransversoPosterior: null }
    expect(AP.letournelCompativeis(tudoNulo)).toHaveLength(10)
    const vals = [true, false]
    for (const a of vals) for (const b of vals) for (const c of vals) for (const d of vals) for (const e of vals) for (const f of vals) {
      const r = AP.letournelCompativeis({ iliopectinea: a, ilioisquiatica: b, paredePosterior: c, ramoIsquiopubico: d, tetoLigadoAoIlio: e, hemitransversoPosterior: f })
      expect(r.length, JSON.stringify([a, b, c, d, e, f, r])).toBeLessThanOrEqual(1)
    }
  })
  it('YOUNG e BURGESS: hemipelve subida só CV; diástase 25 é CAP I e 25,1 é CAP II', () => {
    const base = { impaccaoSacro: false, crescente: false, livroAbertoContralateral: false, siAnteriorAberta: null, siPosteriorRota: false, hemipelveSubida: false }
    expect(AP.youngBurgessCompativeis({ ...base, diastaseMm: 25 })).toEqual(['CAP I'])
    expect(AP.youngBurgessCompativeis({ ...base, diastaseMm: 25.1 })).toEqual(['CAP II'])
    expect(AP.youngBurgessCompativeis({ ...base, diastaseMm: null, hemipelveSubida: true })).toEqual(['CV'])
  })
  it('KESHISHYAN: trocar D e E inverte a razão e o sinal da diferença', () => {
    const a = AP.keshishyan({ x: 10, y: 0 }, { x: 200, y: 5 }, { x: 40, y: 300 }, { x: 170, y: 290 }, 0.2)
    const b = AP.keshishyan({ x: 200, y: 5 }, { x: 10, y: 0 }, { x: 170, y: 290 }, { x: 40, y: 300 }, 0.2)
    expect(b.razao).toBeCloseTo(1 / a.razao, 12)
    expect(b.diferencaMm).toBeCloseTo(-a.diferencaMm, 12)
  })
  it('LIMIARES_ARCO: todo critério tem fonte (são limites de decisão de compararArcos, documentados)', () => {
    for (const v of Object.values(AP.LIMIARES_ARCO)) expect(v.fonte.length).toBeGreaterThan(0)
  })
})

describe('deformidade e pelve (pesado): referências', () => {
  it('REFERENCIAS_DEFORMIDADE e REFERENCIAS_ACETABULO_PELVE', () => {
    expect([
      ...referenciasValidas('REFERENCIAS_DEFORMIDADE', DF.REFERENCIAS_DEFORMIDADE),
      ...referenciasValidas('REFERENCIAS_ACETABULO_PELVE', AP.REFERENCIAS_ACETABULO_PELVE),
    ]).toEqual([])
  })
})
