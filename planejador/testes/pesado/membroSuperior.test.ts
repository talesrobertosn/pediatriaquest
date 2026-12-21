/** Úmero proximal, supracondiliana, clavícula, olécrano e úmero distal. */
import { describe, expect, it } from 'vitest'
import * as UP from '../../../src/planejador/nucleo/umeroProximal'
import * as SC from '../../../src/planejador/nucleo/supracondiliana'
import * as CL from '../../../src/planejador/nucleo/clavicula'
import * as OL from '../../../src/planejador/nucleo/olecrano'
import * as UD from '../../../src/planejador/nucleo/umeroDistal'
import { ESCALAS_EXTREMAS, cat, referenciasValidas, testarInvariancia, testarRobustez, type Gerador, type Transf, type Vec } from './auxiliar'

const pontos = (g: Gerador, n: number): Vec[] => Array.from({ length: n }, () => g.vec())
const T = (t: Transf, ...ps: Vec[]) => ps.map(t.p)
const fio = (g: Gerador) => ({ entrada: g.vecCaotico(), ponta: g.vecCaotico() })
const circ = (g: Gerador) => ({ centro: g.vecCaotico(), raio: g.numCaotico(), rms: 0 })
const seg = (g: Gerador) => ({ translacaoMm: g.chance(0.2) ? null : g.numCaotico(), angulacaoGraus: g.chance(0.2) ? null : g.grausCaotico() })

describe('úmero proximal (pesado): robustez', () => {
  testarRobustez([
    { nome: 'anguloCabecaDiafise', f: UP.anguloCabecaDiafise, args: ['e', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'angulacaoNeer', f: UP.angulacaoNeer, args: ['g', 'g'] },
    { nome: 'alturaCabecaTuberculo', f: UP.alturaCabecaTuberculo, args: ['e', 'v', 'v', 'mm'] },
    { nome: 'deslocamento', f: UP.deslocamento, args: ['e', 'v', 'v', 'mm'] },
    { nome: 'translacaoCabecaDiafise', f: UP.translacaoCabecaDiafise, args: ['e', 'v', 'v', 'vn', 'vn', 'mm'] },
    { nome: 'extensaoMetafisaria', f: UP.extensaoMetafisaria, args: ['v', 'v', 'mm'] },
    { nome: 'desvioDobradica', f: UP.desvioDobradica, args: ['v', 'v', 'v', 'mm'] },
    { nome: 'espessuraCorticalSomada', f: UP.espessuraCorticalSomada, args: [(g) => Array.from({ length: g.int(0, 3) }, () => [g.vecCaotico(), g.vecCaotico(), g.vecCaotico(), g.vecCaotico()]), 'mm'] },
    { nome: 'distanciaAcromioCabeca', f: UP.distanciaAcromioCabeca, args: ['v', 'v', 'mm'] },
    { nome: 'cabecaPorCirculo', f: UP.cabecaPorCirculo, args: ['vs', 'mm'] },
    { nome: 'distanciaPontaSubcondral', f: UP.distanciaPontaSubcondral, args: [circ, 'v', 'mm'] },
    { nome: 'comprimentoDescritoPelaFonte', f: UP.comprimentoDescritoPelaFonte, args: ['n', 'b'] },
    { nome: 'parafusoCalcar', f: UP.parafusoCalcar, args: [circ, 'e', 'v', 'v', 'mm'] },
    { nome: 'distanciaPlacaTuberculo', f: UP.distanciaPlacaTuberculo, args: ['e', 'v', 'v', 'mm'] },
    { nome: 'contarPartesNeer', f: UP.contarPartesNeer, args: [(g) => ({ tuberculoMaior: seg(g), tuberculoMenor: seg(g), diafise: seg(g) })] },
  ])
})

describe('supracondiliana (pesado): robustez', () => {
  testarRobustez([
    { nome: 'anguloBaumann', f: SC.anguloBaumann, args: ['e', 'v', 'v'], angulos: (o) => [o.comEixo, o.comPerpendicular], faixa: [0, 90] },
    { nome: 'anguloUmeroUlnar', f: SC.anguloUmeroUlnar, args: ['e', 'e', 'v'], angulos: (o) => [o], faixa: [-180, 180] },
    { nome: 'anguloEntreEixoELinha', f: SC.anguloEntreEixoELinha, args: ['e', 'v', 'v'], angulos: (o) => [o], faixa: [0, 90] },
    { nome: 'linhaUmeralAnterior', f: SC.linhaUmeralAnterior, args: ['v', 'v', 'v', 'vs', 'mm'] },
    { nome: 'linhaRadiocapitelar', f: SC.linhaRadiocapitelar, args: ['v', 'v', 'vs', 'mm'] },
    { nome: 'percentualRotacaoLateral', f: SC.percentualRotacaoLateral, args: ['v', 'v', 'v', 'v', 'mm'] },
    {
      nome: 'fiosNoFoco',
      f: SC.fiosNoFoco,
      args: ['v', 'v', 'v', 'v', (g) => Array.from({ length: g.int(0, 4) }, () => fio(g)), 'mm'],
      angulos: (o) => [o.divergenciaMaxGraus],
      faixa: [0, 90],
    },
    { nome: 'contarErrosSankar', f: SC.contarErrosSankar, args: [(g) => ({ fiosQueCruzamFoco: g.int(0, 4), fiosBicorticais: g.int(0, 4), separacaoMm: g.numCaotico() })] },
    { nome: 'cruzamentoDosFios', f: SC.cruzamentoDosFios, args: [fio, fio, 'v', 'v', 'e', 'mm'] },
    { nome: 'diferencaContralateral', f: SC.diferencaContralateral, args: ['n', 'n'] },
  ])
})

describe('clavícula, olécrano e úmero distal (pesado): robustez', () => {
  testarRobustez([
    { nome: 'clavicula.sobreposicaoAoLongoDe', f: CL.sobreposicaoAoLongoDe, args: ['e', 'v', 'v', 'mm'] },
    { nome: 'clavicula.encurtamentoHill', f: CL.encurtamentoHill, args: ['e', 'v', 'v', 'mm'] },
    { nome: 'clavicula.encurtamentoSilva', f: CL.encurtamentoSilva, args: ['e', 'e', 'v', 'v', 'mm'] },
    { nome: 'clavicula.encurtamentoLazarides', f: CL.encurtamentoLazarides, args: ['v', 'v', 'v', 'v', 'mm'] },
    { nome: 'clavicula.desvioEmLarguras', f: CL.desvioEmLarguras, args: ['v', 'v', 'v', 'v', 'v', 'mm'] },
    { nome: 'clavicula.anguloEntreFragmentos', f: CL.anguloEntreFragmentos, args: ['e', 'e'], angulos: (o) => [o], faixa: [0, 90] },
    { nome: 'clavicula.distanciaCC', f: CL.distanciaCC, args: ['v', 'v', 'mm'] },
    { nome: 'clavicula.aumentoPercentual', f: CL.aumentoPercentual, args: ['n', 'n'] },
    { nome: 'clavicula.comprimentoFragmentoLateral', f: CL.comprimentoFragmentoLateral, args: ['e', 'v', 'v', 'mm'] },
    { nome: 'clavicula.tercoDeAllman', f: CL.tercoDeAllman, args: ['v', 'v', 'v'] },
    { nome: 'olecrano.fracaoIncisura', f: OL.fracaoIncisura, args: ['vs', 'v'] },
    { nome: 'olecrano.anguloDorsalUlnaProximal', f: OL.anguloDorsalUlnaProximal, args: ['v', 'v', 'v', 'v', 'v', 'mm'], angulos: (o) => [o.graus], faixa: [0, 90] },
    {
      nome: 'olecrano.fiosBandaTensao',
      f: OL.fiosBandaTensao,
      args: [fio, fio, 'e', 'v', 'v', 'v', 'mm'],
      angulos: (o) => [...o.anguloComEixo, o.paralelismoGraus],
      faixa: [0, 90],
    },
    { nome: 'olecrano.distanciaAoLongoDoEixoAteReta', f: OL.distanciaAoLongoDoEixoAteReta, args: ['v', 'e', 'v', 'v', 'mm'] },
    { nome: 'olecrano.distanciaAReta', f: OL.distanciaAReta, args: ['v', 'v', 'v', 'mm'] },
    { nome: 'umeroDistal.anguloUmeroTroclear', f: UD.anguloUmeroTroclear, args: ['e', 'v', 'v'], angulos: (o) => [o.anguloGraus, Math.abs(o.valgoArticularGraus)], faixa: [0, 90] },
    { nome: 'umeroDistal.divergenciaColuna', f: UD.divergenciaColuna, args: ['e', 'v', 'v'], angulos: (o) => [o], faixa: [0, 90] },
    { nome: 'umeroDistal.inclinacaoAnteriorCapitulo', f: UD.inclinacaoAnteriorCapitulo, args: ['e', 'v', 'vs'], angulos: (o) => [o], faixa: [0, 90] },
    { nome: 'umeroDistal.quadradoDeMuller', f: UD.quadradoDeMuller, args: ['v', 'v', 'e', 'v'] },
    { nome: 'umeroDistal.diferencaNivelPlacas', f: UD.diferencaNivelPlacas, args: ['e', 'v', 'v', 'mm'] },
    { nome: 'umeroDistal.segmentoCruzaPoligono', f: UD.segmentoCruzaPoligono, args: ['v', 'v', 'vs'] },
  ])
})

const eixoAleatorio = (g: Gerador) => {
  const prox = g.vec()
  return { prox, dist: g.polar(prox, g.num(150, 400), g.num(0, 360)) }
}
const ET = (t: Transf, e: { prox: Vec; dist: Vec }) => ({ prox: t.p(e.prox), dist: t.p(e.dist) })

describe('membro superior (pesado): invariâncias', () => {
  testarInvariancia(
    'úmero proximal: ACD, alturas e deslocamentos (transversal troca de sinal no espelho), círculo, calcar',
    (g) => {
      const c = g.vec()
      return { e: eixoAleatorio(g), p: pontos(g, 6), cab: g.arco(c, g.num(60, 120), 0, g.num(100, 200), 6, 1), mm: g.num(0.05, 0.4) }
    },
    ({ e, p, cab, mm }, t) => {
      const [a, b, c, d, f, h] = T(t, ...p)
      const et = ET(t, e)
      const k = mm / t.k
      const ds = UP.deslocamento(et, a, b, k)
      const tr = UP.translacaoCabecaDiafise(et, a, b, c, d, k)
      const cc = UP.cabecaPorCirculo(cab.map(t.p), k)
      const ci = cc ? cc.circulo : { centro: c, raio: 50 * t.k, rms: 0 }
      const pc = UP.parafusoCalcar(ci, et, f, h, k)
      return [
        UP.anguloCabecaDiafise(et, a, b, c),
        UP.alturaCabecaTuberculo(et, a, b, k).mm,
        ds.totalMm,
        ds.axialMm,
        ds.transversalMm,
        tr.mm,
        tr.fracao,
        UP.desvioDobradica(a, b, c, k).mm,
        UP.espessuraCorticalSomada([[a, b, c, d]], k),
        cc ? cc.raioMm : -1,
        UP.distanciaPontaSubcondral(ci, f, k).mm,
        cat(pc.inferomedial, [true, false]),
        pc.distanciaSubcondralMm,
        UP.distanciaPlacaTuberculo(et, a, b, k).mm,
      ]
    },
    { opostos: [4], tol: 1e-6 },
  )

  testarInvariancia(
    'supracondiliana: Baumann, úmero-ulnar (sinal pelo ponto lateral), LUA, radiocapitelar, LRP, fios, cruzamento',
    (g) => {
      const c = g.vec()
      return {
        e: eixoAleatorio(g),
        u: eixoAleatorio(g),
        p: pontos(g, 8),
        cap: g.arco(c, g.num(30, 60), 0, g.num(120, 220), 6, 0.5),
        mm: g.num(0.05, 0.4),
      }
    },
    ({ e, u, p, cap, mm }, t) => {
      const q = T(t, ...p)
      const et = ET(t, e)
      const k = mm / t.k
      const capT = cap.map(t.p)
      const lua = SC.linhaUmeralAnterior(q[0], q[1], q[2], capT, k)
      const rc = SC.linhaRadiocapitelar(q[3], q[4], capT, k)
      const lrp = SC.percentualRotacaoLateral(q[0], q[1], q[2], q[3], k)
      const fios = SC.fiosNoFoco(q[0], q[1], q[2], q[3], [
        { entrada: q[4], ponta: q[5] },
        { entrada: q[6], ponta: q[7] },
        { entrada: q[5], ponta: q[2] },
      ], k)
      const cr = SC.cruzamentoDosFios({ entrada: q[4], ponta: q[5] }, { entrada: q[6], ponta: q[7] }, q[0], q[1], et, k)
      return [
        SC.anguloBaumann(et, q[0], q[1]).comEixo,
        SC.anguloUmeroUlnar(et, ET(t, u), q[2]),
        SC.anguloEntreEixoELinha(et, q[3], q[4]),
        lua ? lua.fracao : 999,
        lua ? lua.centroAFrenteMm : 999,
        lua ? cat(lua.zona, ['linha_atras_do_capitulo', 'terco_posterior', 'terco_medio', 'terco_anterior', 'linha_a_frente_do_capitulo']) : 999,
        rc ? rc.distanciaMm : 999,
        rc ? rc.razaoRaio : 999,
        lrp.percentual,
        lrp.degrauMm,
        fios.cruzamFoco,
        fios.separacaoMm,
        fios.fracaoLargura,
        fios.divergenciaMaxGraus,
        cr ? cr.proximalAoFocoMm : 999,
      ]
    },
    { tol: 1e-6 },
  )

  testarInvariancia(
    'clavícula e olécrano: encurtamentos, desvio, ângulos, Allman, incisura, PUDA, banda de tensão',
    (g) => {
      const c = g.vec()
      return {
        e: eixoAleatorio(g),
        f: eixoAleatorio(g),
        p: pontos(g, 8),
        inc: g.arco(c, g.num(40, 70), g.num(0, 360), 0, 7, 0.3).map((v, i, xs) => xs[xs.length - 1 - i] ?? v),
        mm: g.num(0.05, 0.4),
      }
    },
    ({ e, f, p, inc, mm }, t) => {
      const q = T(t, ...p)
      const k = mm / t.k
      const et = ET(t, e)
      const ft = ET(t, f)
      const fi = OL.fracaoIncisura(inc.map(t.p), q[0])
      const pu = OL.anguloDorsalUlnaProximal(q[0], q[1], q[2], q[3], q[4], k)
      const bt = OL.fiosBandaTensao({ entrada: q[0], ponta: q[1] }, { entrada: q[2], ponta: q[3] }, et, q[4], q[5], q[6], k)
      const al = CL.tercoDeAllman(q[0], q[1], q[2])
      const dr = OL.distanciaAoLongoDoEixoAteReta(q[7], et, q[1], q[2], k)
      return [
        CL.encurtamentoHill(et, q[0], q[1], k).mm,
        CL.encurtamentoSilva(et, ft, q[0], q[1], k).mm,
        CL.encurtamentoLazarides(q[0], q[1], q[2], q[3], k).mm,
        CL.desvioEmLarguras(q[0], q[1], q[2], q[3], q[4], k).larguras,
        CL.anguloEntreFragmentos(et, ft),
        CL.comprimentoFragmentoLateral(ft, q[2], q[3], k).mm,
        al ? al.fracao : 999,
        fi ? fi.fracao : 999,
        fi ? fi.varreduraGraus : 999,
        pu.graus,
        pu.pontaAoVerticeMm,
        ...bt.anguloComEixo,
        bt.paralelismoGraus,
        bt.separacaoMm,
        ...bt.alemDaCorticalMm,
        dr ? dr.mm : 999,
      ]
    },
    { tol: 1e-6 },
  )

  testarInvariancia(
    'úmero distal: troclear, colunas, capítulo, quadrado de Müller (fração da largura a partir do medial), placas, polígono',
    (g) => {
      const c = g.vec()
      return { e: eixoAleatorio(g), p: pontos(g, 6), cap: g.arco(c, g.num(20, 50), 0, 200, 6, 0.3), mm: g.num(0.05, 0.4) }
    },
    ({ e, p, cap, mm }, t) => {
      const q = T(t, ...p)
      const et = ET(t, e)
      const mu = UD.quadradoDeMuller(q[0], q[1], et, q[2])
      const ic = UD.inclinacaoAnteriorCapitulo(et, q[3], cap.map(t.p))
      return [
        UD.anguloUmeroTroclear(et, q[0], q[1]).anguloGraus,
        UD.divergenciaColuna(et, q[2], q[3]),
        ic ?? 999,
        cat(mu.dentro, [true, false]),
        mu.fracaoLargura,
        mu.fracaoAltura,
        UD.diferencaNivelPlacas(et, q[4], q[5], mm / t.k).mm,
        cat(UD.segmentoCruzaPoligono(q[4], q[5], [q[0], q[1], q[2], q[3]]), [true, false]),
      ]
    },
    { tol: 1e-6 },
  )

  for (const t of ESCALAS_EXTREMAS) {
    testarInvariancia(
      `supracondiliana e olécrano com ${t.nome} (interseções)`,
      (g) => ({ e: eixoAleatorio(g), p: pontos(g, 6) }),
      ({ e, p }, tt) => {
        const q = T(tt, ...p)
        const cr = SC.cruzamentoDosFios({ entrada: q[0], ponta: q[1] }, { entrada: q[2], ponta: q[3] }, q[4], q[5], ET(tt, e), 1)
        const pu = OL.anguloDorsalUlnaProximal(q[0], q[1], q[2], q[3], q[4], 1)
        return [cr ? cr.proximalAoFocoPx / tt.k : 999, pu.vertice ? pu.pontaAoVerticeMm / tt.k : 999]
      },
      {
        transformacoes: [t],
        tol: 1e-6,
      },
    )
  }
})

describe('membro superior (pesado): casos dirigidos', () => {
  const E = { prox: { x: 0, y: 0 }, dist: { x: 0, y: 300 } }
  it('ACD não depende da ordem de coloSup e coloInf (como o JSDoc promete)', () => {
    const a = UP.anguloCabecaDiafise(E, { x: 30, y: -20 }, { x: 60, y: 25 }, { x: 80, y: -40 })
    const b = UP.anguloCabecaDiafise(E, { x: 60, y: 25 }, { x: 30, y: -20 }, { x: 80, y: -40 })
    expect(a).toBeCloseTo(b, 12)
  })
  it('ACD do úmero proximal concorda com o ACD do corte do ombro (90 + ângulo do corte) numa cabeça proximal', async () => {
    const { anguloCervicodiafisario } = await import('../../../src/planejador/nucleo/ombro')
    const r = (g: number) => (g * Math.PI) / 180
    for (const alfa of [35, 41, 45, 50]) {
      // corte do colo anatômico com alfa graus contra o eixo; a cabeça fica acima e medial
      const sup = { x: 40, y: -50 }
      const inf = { x: sup.x + 60 * Math.sin(r(alfa)), y: sup.y + 60 * Math.cos(r(alfa)) }
      const meio = { x: (sup.x + inf.x) / 2, y: (sup.y + inf.y) / 2 }
      const cabeca = { x: meio.x + 40 * Math.cos(r(alfa)), y: meio.y - 40 * Math.sin(r(alfa)) }
      expect(UP.anguloCabecaDiafise(E, sup, inf, cabeca)).toBeCloseTo(anguloCervicodiafisario(E, sup, inf).acd, 9)
    }
  })
  it('úmero-ulnar: valgo positivo quando a ulna desvia para o lado lateral, igual nas duas imagens espelhadas', () => {
    const ul = { prox: { x: 0, y: 300 }, dist: { x: 40, y: 600 } }
    expect(SC.anguloUmeroUlnar(E, ul, { x: 50, y: 300 })).toBeGreaterThan(0)
    expect(SC.anguloUmeroUlnar(E, ul, { x: -50, y: 300 })).toBeLessThan(0)
  })
  it('úmero-ulnar com eixos colineares e opostos devolve NaN (o JSDoc só documenta 0 para colineares)', () => {
    // registrado como DEFEITO baixo: comportamento não documentado
    const r = SC.anguloUmeroUlnar(E, { prox: { x: 0, y: 600 }, dist: { x: 0, y: 300 } }, { x: 50, y: 0 })
    expect(r).toBeNaN()
  })
  it('Neer: contagem por limites; translação negativa nunca conta como desviada', () => {
    const r = UP.contarPartesNeer({
      tuberculoMaior: { translacaoMm: -15, angulacaoGraus: 0 },
      tuberculoMenor: { translacaoMm: 0, angulacaoGraus: 0 },
      diafise: { translacaoMm: 12, angulacaoGraus: 0 },
    })
    expect(r.partes).toBe(2)
    expect(r.desviados).toEqual(['diafise'])
  })
  it('clavícula: Silva coincide com Hill quando os fragmentos são paralelos', () => {
    const f = { prox: { x: 0, y: 0 }, dist: { x: 100, y: 10 } }
    const l = { prox: { x: 120, y: 30 }, dist: { x: 220, y: 40 } }
    expect(CL.encurtamentoSilva(f, l, { x: 105, y: 12 }, { x: 95, y: 20 }, 0.2).mm).toBeCloseTo(CL.encurtamentoHill(f, { x: 105, y: 12 }, { x: 95, y: 20 }, 0.2).mm, 12)
  })
  it('clavícula, mão e diáfise medem o mesmo ângulo agudo entre fragmentos', async () => {
    const { anguloEntreFragmentos } = await import('../../../src/planejador/nucleo/maoFraturas')
    const { desvioAngular } = await import('../../../src/planejador/nucleo/diafise')
    const a = { x: 0, y: 0 }
    const b = { x: 10, y: 200 }
    const c = { x: 15, y: 220 }
    const d = { x: 70, y: 400 }
    const cl = CL.anguloEntreFragmentos({ prox: a, dist: b }, { prox: c, dist: d })
    expect(anguloEntreFragmentos(a, b, c, d)).toBeCloseTo(cl, 12)
    expect(desvioAngular(a, b, c, d, { x: 1, y: 0 }).graus).toBeCloseTo(cl, 12)
  })
  it('Allman (clavícula) e terço do escafoide usam a mesma fração e os mesmos cortes', async () => {
    const { localizacaoNoEscafoide } = await import('../../../src/planejador/nucleo/escafoide')
    for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const a = { x: 10, y: 20 }
      const b = { x: 310, y: 120 }
      const tr = { x: a.x + f * (b.x - a.x) + 3, y: a.y + f * (b.y - a.y) - 9 }
      const al = CL.tercoDeAllman(a, b, tr)!
      const es = localizacaoNoEscafoide(a, b, tr)
      expect(al.fracao).toBeCloseTo(es.t, 12)
      expect({ medial: 'proximal', medio: 'medio', distal: 'distal' }[al.terco]).toBe(es.terco)
    }
  })
  it('fração da incisura: 0 no olécrano, 1 no coronoide, 0,5 no meio, nos dois sentidos de marcação', () => {
    const c = { x: 100, y: 100 }
    const arco = [200, 230, 260, 290, 320].map((g) => ({ x: c.x + 50 * Math.cos((g * Math.PI) / 180), y: c.y + 50 * Math.sin((g * Math.PI) / 180) }))
    const meio = arco[2]
    expect(OL.fracaoIncisura(arco, arco[0])!.fracao).toBeCloseTo(0, 9)
    expect(OL.fracaoIncisura(arco, arco[4])!.fracao).toBeCloseTo(1, 9)
    expect(OL.fracaoIncisura(arco, meio)!.fracao).toBeCloseTo(0.5, 9)
    expect(OL.fracaoIncisura([...arco].reverse(), arco[4])!.fracao).toBeCloseTo(0, 9)
  })
  it('fiosBandaTensao com `posterior` sobre a reta da cortical dá NaN (lado indefinido)', () => {
    const r = OL.fiosBandaTensao(
      { entrada: { x: 0, y: 0 }, ponta: { x: 10, y: 100 } },
      { entrada: { x: 5, y: 0 }, ponta: { x: 15, y: 100 } },
      { prox: { x: 0, y: 0 }, dist: { x: 0, y: 300 } },
      { x: 20, y: 0 },
      { x: 20, y: 300 },
      { x: 20, y: 150 },
      0.2,
    )
    expect(r.alemDaCorticalMm[0]).toBeNaN()
  })
  it('úmero proximal: círculo e acetábulo dão o mesmo centro da cabeça', async () => {
    const { centroDaCabeca } = await import('../../../src/planejador/nucleo/acetabuloPelve')
    const pts = [10, 50, 90, 130, 170].map((g) => ({ x: 300 + 70 * Math.cos((g * Math.PI) / 180), y: 200 + 70 * Math.sin((g * Math.PI) / 180) + (g % 3) }))
    const a = UP.cabecaPorCirculo(pts, 1)!
    const b = centroDaCabeca(pts)!
    expect(a.circulo.centro.x).toBeCloseTo(b.centro.x, 9)
    expect(a.circulo.raio).toBeCloseTo(b.raioPx, 9)
  })
})

describe('membro superior (pesado): referências', () => {
  it('REFERENCIAS_* do úmero proximal, supracondiliana, clavícula, olécrano e úmero distal', () => {
    expect([
      ...referenciasValidas('REFERENCIAS_UMERO_PROXIMAL', UP.REFERENCIAS_UMERO_PROXIMAL),
      ...referenciasValidas('REFERENCIAS_SUPRACONDILIANA', SC.REFERENCIAS_SUPRACONDILIANA),
      ...referenciasValidas('REFERENCIAS_CLAVICULA', CL.REFERENCIAS_CLAVICULA),
      ...referenciasValidas('REFERENCIAS_OLECRANO', OL.REFERENCIAS_OLECRANO),
      ...referenciasValidas('REFERENCIAS_UMERO_DISTAL', UD.REFERENCIAS_UMERO_DISTAL),
    ]).toEqual([])
  })
})
