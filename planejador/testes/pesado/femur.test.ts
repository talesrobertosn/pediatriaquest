/** Fêmur proximal (transtrocantérica) e colo do fêmur. */
import { describe, expect, it } from 'vitest'
import * as F from '../../../src/planejador/nucleo/femurProximal'
import * as C from '../../../src/planejador/nucleo/coloFemur'
import { referenciasValidas, testarInvariancia, testarRobustez, type Gerador, type Transf, type Vec } from './auxiliar'

const pontos = (g: Gerador, n: number): Vec[] => Array.from({ length: n }, () => g.vec())
const T = (t: Transf, ...ps: Vec[]) => ps.map(t.p)
const incid = (g: Gerador): F.IncidenciaTad => ({ ponta: g.vecCaotico(), apice: g.vecCaotico(), bordaParafusoA: g.vecCaotico(), bordaParafusoB: g.vecCaotico() })

describe('femurProximal (pesado): robustez', () => {
  testarRobustez([
    { nome: 'apiceDaCabeca', f: F.apiceDaCabeca, args: ['v', 'n', 'v'] },
    { nome: 'fatorPeloDiametro', f: F.fatorPeloDiametro, args: ['v', 'v', 'n'] },
    { nome: 'distanciaPontaApice', f: F.distanciaPontaApice, args: [incid, incid, 'n'] },
    { nome: 'apiceCalcar', f: F.apiceCalcar, args: ['v', 'n', 'v', 'v'] },
    { nome: 'calTad', f: F.calTad, args: ['v', 'v', 'v', 'v', incid, 'n'] },
    { nome: 'razaoParker', f: F.razaoParker, args: ['v', 'v', 'v'] },
    { nome: 'anguloColoDiafise', f: F.anguloColoDiafise, args: ['v', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    {
      nome: 'espessuraParedeLateral',
      f: F.espessuraParedeLateral,
      args: [
        (g) => ({
          tuberculoInominado: g.vecCaotico(),
          diafAlta: g.vecCaotico(),
          diafBaixa: g.vecCaotico(),
          centroCabeca: g.vecCaotico(),
          tracoA: g.vecCaotico(),
          tracoB: g.vecCaotico(),
          mmPorPx: g.mmCaotico(),
          distanciaRefMm: g.chance(0.5) ? undefined : g.numCaotico(),
          anguloGraus: g.chance(0.5) ? undefined : g.grausCaotico(),
        }),
      ],
    },
    { nome: 'anguloParafusoDiafise', f: F.anguloParafusoDiafise, args: ['v', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'comprimentoMm', f: F.comprimentoMm, args: ['v', 'v', 'mm'] },
    { nome: 'deslocamentoEntrada', f: F.deslocamentoEntrada, args: ['v', 'v', 'v', 'v', 'v', 'mm'] },
    { nome: 'distanciaPontaCortical', f: F.distanciaPontaCortical, args: ['v', 'v', 'v', 'mm'] },
  ])
})

describe('coloFemur (pesado): robustez', () => {
  const canulados = (g: Gerador) => ({
    parafusos: Array.from({ length: g.int(0, 4) }, () => ({ entrada: g.vecCaotico(), ponta: g.vecCaotico() })),
    mmPorPx: g.mmCaotico(),
    diametroMm: g.chance(0.5) ? undefined : g.numCaotico(),
    corticalRef: g.chance(0.4) ? undefined : ([g.vecCaotico(), g.vecCaotico()] as [Vec, Vec]),
    indiceReferencia: g.chance(0.6) ? undefined : g.int(-1, 5),
    cabeca: g.chance(0.4) ? undefined : { centro: g.vecCaotico(), raio: g.numCaotico() },
    diafAlta: g.chance(0.3) ? undefined : g.vecCaotico(),
    diafBaixa: g.chance(0.3) ? undefined : g.vecCaotico(),
    trocanterMenor: g.chance(0.3) ? undefined : g.vecCaotico(),
  })
  testarRobustez([
    { nome: 'indiceGardenAp', f: C.indiceGardenAp, args: ['v', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'indiceGardenPerfil', f: C.indiceGardenPerfil, args: ['v', 'v', 'v', 'v'], angulos: (o) => [o], faixa: [0, 180] },
    { nome: 'anguloPauwels', f: C.anguloPauwels, args: ['v', 'v', 'v', 'v', (g) => g.escolha(['perpendicularDiafise', 'horizontal'])], angulos: (o) => [o], faixa: [0, 90] },
    { nome: 'grupoPauwels', f: C.grupoPauwels, args: ['g'] },
    {
      nome: 'tiltPosteriorPalm',
      f: C.tiltPosteriorPalm,
      args: ['vs', (g) => Array.from({ length: g.int(0, 4) }, () => ({ anterior: g.vecCaotico(), posterior: g.vecCaotico() }))],
      angulos: (o) => [o.tiltGraus],
      faixa: [-180, 180],
    },
    { nome: 'avaliarCanulados', f: C.avaliarCanulados, args: [canulados], angulos: (o) => [o.paralelismoMaxGraus], faixa: [0, 180] },
    { nome: 'offsetFemoral', f: C.offsetFemoral, args: ['v', 'v', 'v', 'mm'] },
  ])
})

describe('fêmur (pesado): invariâncias', () => {
  testarInvariancia(
    'TAD, Cal-TAD, Parker e fator pelo diâmetro (mm vêm do parafuso: não dependem da escala)',
    (g) => ({ p: pontos(g, 12), d: g.num(5, 12) }),
    ({ p, d }, t) => {
      const q = T(t, ...p)
      const ap = { ponta: q[0], apice: q[1], bordaParafusoA: q[2], bordaParafusoB: q[3] }
      const pf = { ponta: q[4], apice: q[5], bordaParafusoA: q[6], bordaParafusoB: q[7] }
      const tad = F.distanciaPontaApice(ap, pf, d)
      const ct = F.calTad(q[8], q[9], q[2], q[3], pf, d)
      return [tad.apMm, tad.perfilMm, tad.tadMm, tad.fatorAp * t.k, ct.calTadMm, F.razaoParker(q[8], q[9], q[10])]
    },
  )

  testarInvariancia(
    'ápice da cabeça e do calcar (pontos covariantes), ângulos colo-diáfise e do parafuso',
    (g) => {
      const c = g.vec()
      const r = g.num(40, 120)
      const dirColo = g.num(0, 360)
      const meio = g.polar(c, r * 2, dirColo + 180)
      const medial = g.polar(c, r * 0.5, dirColo + 90 + g.num(-20, 20))
      return { c, r, meio, medial, p: pontos(g, 4) }
    },
    ({ c, r, meio, medial, p }, t) => {
      const [ct, mt, md, a, b, d, e] = T(t, c, meio, medial, ...p)
      const ap = F.apiceDaCabeca(ct, r * t.k, mt)
      const apEsperado = t.p(F.apiceDaCabeca(c, r, meio))
      const dir = { x: ct.x - mt.x, y: ct.y - mt.y }
      const cal = F.apiceCalcar(ct, r * t.k, dir, md)
      const cal0 = F.apiceCalcar(c, r, { x: c.x - meio.x, y: c.y - meio.y }, medial)
      const calEsp = cal0 ? t.p(cal0) : null
      return [
        (ap.x - apEsperado.x) / t.k,
        (ap.y - apEsperado.y) / t.k,
        cal && calEsp ? (cal.x - calEsp.x) / t.k : 999,
        cal && calEsp ? (cal.y - calEsp.y) / t.k : 999,
        F.anguloColoDiafise(a, b, d, e),
        F.anguloParafusoDiafise(a, b, d, e),
      ]
    },
    { tol: 1e-6 },
  )

  testarInvariancia(
    'parede lateral de HSU, entrada da haste e ponta à cortical (lado vem da cabeça)',
    (g) => {
      // fêmur com diáfise descendo, cabeça medial, traço cruzando a região lateral
      const alta = g.vec()
      const ang = g.num(60, 120)
      const baixa = g.polar(alta, 300, ang)
      const lado = g.escolha([1, -1])
      const tub = g.polar(alta, 20, ang + 90 * lado)
      const cab = g.polar(alta, 120, ang - 180 + 60 * lado)
      const ref = g.polar(tub, 60, ang)
      const tracoA = g.polar(ref, g.num(10, 40), ang + 180 - 45 * lado + g.num(-5, 5))
      const tracoB = g.polar(tracoA, 80, ang + 90 * lado + g.num(-30, 30))
      const tracoA2 = g.polar(tracoA, -40, ang + 90 * lado + g.num(-30, 30))
      return { alta, baixa, tub, cab, tracoA: tracoA2, tracoB, mm: g.num(0.1, 0.4), p: pontos(g, 3) }
    },
    ({ alta, baixa, tub, cab, tracoA, tracoB, mm, p }, t) => {
      const [a, b, tb, c, ta, tB, e1, e2, e3] = T(t, alta, baixa, tub, cab, tracoA, tracoB, ...p)
      const k = mm / t.k
      const w = F.espessuraParedeLateral({ tuberculoInominado: tb, diafAlta: a, diafBaixa: b, centroCabeca: c, tracoA: ta, tracoB: tB, mmPorPx: k, distanciaRefMm: 20 })
      return [w.espessuraMm ?? -1, F.deslocamentoEntrada(tb, e1, a, b, c, k), F.distanciaPontaCortical(e1, e2, e3, k)]
    },
    { minFinitos: 0.5 },
  )

  testarInvariancia(
    'colo: Garden, Pauwels, offset (com sinal: troca no espelho), canulados',
    (g) => ({ p: pontos(g, 10), mm: g.num(0.1, 0.4) }),
    ({ p, mm }, t) => {
      const q = T(t, ...p)
      const k = mm / t.k
      const av = C.avaliarCanulados({
        parafusos: [
          { entrada: q[0], ponta: q[1] },
          { entrada: q[2], ponta: q[3] },
          { entrada: q[4], ponta: q[5] },
        ],
        mmPorPx: k,
        diametroMm: 7,
        corticalRef: [q[6], q[7]],
        cabeca: { centro: q[8], raio: 60 * t.k },
        diafAlta: q[6],
        diafBaixa: q[9],
        trocanterMenor: q[7],
      })
      return [
        C.indiceGardenAp(q[0], q[1], q[2], q[3]),
        C.indiceGardenPerfil(q[0], q[1], q[2], q[3]),
        C.anguloPauwels(q[0], q[1], q[2], q[3], 'perpendicularDiafise'),
        C.offsetFemoral(q[0], q[1], q[2], k),
        av.paralelismoMaxGraus,
        ...av.espacamentoMm,
        av.eixoCorticalMm ?? -1,
        av.bordaCorticalMm ?? -1,
        ...(av.pontaSubcondralMm ?? []),
        av.entradaAbaixoTrocanterMenorMm ?? -1,
      ]
    },
    { opostos: [3] },
  )

  testarInvariancia(
    'tilt posterior de PALM: valor e sinal não dependem do lado da imagem',
    (g) => {
      const c = g.vec()
      const r = g.num(60, 120)
      const ang = g.num(0, 360)
      const tilt = g.num(-25, 25)
      const contorno = g.arco(c, r, ang - 70, ang + 70, 7)
      // colo saindo da cabeça na direção ang+180, com a linha média deslocada pelo tilt
      const dir = ang + 180 + tilt
      const cortes = [1.3, 1.6, 1.9].map((f) => {
        const m = g.polar(c, r * f, dir)
        return { anterior: g.polar(m, 30, dir - 90), posterior: g.polar(m, 30, dir + 90) }
      })
      return { contorno, cortes }
    },
    ({ contorno, cortes }, t) => {
      const r = C.tiltPosteriorPalm(contorno.map(t.p), cortes.map((c) => ({ anterior: t.p(c.anterior), posterior: t.p(c.posterior) })))
      return r ? [r.tiltGraus, r.raio / t.k] : [999, 999]
    },
    { tol: 1e-6 },
  )
})

describe('fêmur (pesado): casos dirigidos', () => {
  it('tilt de PALM recupera o ângulo construído (oráculo), com o sinal do lado posterior', () => {
    const rad = (g: number) => (g * Math.PI) / 180
    for (const theta of [-20, -7, 0, 5, 12, 24]) {
      for (const giro of [0, 33, 150, 271]) {
        const c = { x: 500, y: 400 }
        const r = 80
        const a = rad(giro)
        const P = { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) }
        // MCL sai de P para o colo, girada de theta em relação à reta centro->P
        const d = { x: Math.cos(a + rad(theta)), y: Math.sin(a + rad(theta)) }
        const nrm = { x: -d.y, y: d.x }
        const contorno = [-60, -30, 0, 30, 60].map((g) => ({ x: c.x + r * Math.cos(a + rad(180 + g)), y: c.y + r * Math.sin(a + rad(180 + g)) }))
        contorno.push(P)
        const cortes = [40, 80, 120].map((s) => {
          const m = { x: P.x + d.x * s, y: P.y + d.y * s }
          return { anterior: { x: m.x - nrm.x * 25, y: m.y - nrm.y * 25 }, posterior: { x: m.x + nrm.x * 25, y: m.y + nrm.y * 25 } }
        })
        const res = C.tiltPosteriorPalm(contorno, cortes)
        expect(res).not.toBeNull()
        // o centro fica do lado de nrm (posterior) quando theta > 0? lado = (centro - P)·nrm
        const lado = (c.x - P.x) * nrm.x + (c.y - P.y) * nrm.y
        const esperado = lado > 1e-9 ? Math.abs(theta) : lado < -1e-9 ? -Math.abs(theta) : 0
        expect(res!.tiltGraus).toBeCloseTo(esperado, 6)
      }
    }
  })
  it('Pauwels: as duas convenções somam 90 com a mesma referência', () => {
    const a = C.anguloPauwels({ x: 0, y: 0 }, { x: 10, y: 7 }, { x: 0, y: 0 }, { x: 0, y: 10 }, 'perpendicularDiafise')
    const b = C.anguloPauwels({ x: 0, y: 0 }, { x: 10, y: 7 }, { x: 0, y: 0 }, { x: 0, y: 10 }, 'horizontal')
    expect(a + b).toBeCloseTo(90, 12)
  })
  it('Parker: 0 na borda de referência, 100 na oposta', () => {
    expect(F.razaoParker({ x: 3, y: 4 }, { x: 3, y: 4 }, { x: 9, y: 1 })).toBeCloseTo(0, 12)
    expect(F.razaoParker({ x: 9, y: 1 }, { x: 3, y: 4 }, { x: 9, y: 1 })).toBeCloseTo(100, 12)
  })
  it('canulados desenhados em sentidos opostos (entrada e ponta trocadas num deles) dão paralelismo 180', () => {
    // documentado como "maior ângulo entre os eixos": eixo do parafuso é orientado entrada->ponta
    const r = C.avaliarCanulados({
      parafusos: [
        { entrada: { x: 0, y: 0 }, ponta: { x: 100, y: 0 } },
        { entrada: { x: 100, y: 20 }, ponta: { x: 0, y: 20 } },
      ],
      mmPorPx: 0.2,
    })
    expect(r.paralelismoMaxGraus).toBeCloseTo(180, 9)
    expect(r.espacamentoMm[0]).toBeNaN()
  })
})

describe('fêmur (pesado): referências', () => {
  it('REFERENCIAS_FEMUR_PROXIMAL e REFERENCIAS_COLO_FEMUR têm fonte e revisado false', () => {
    expect([...referenciasValidas('REFERENCIAS_FEMUR_PROXIMAL', F.REFERENCIAS_FEMUR_PROXIMAL), ...referenciasValidas('REFERENCIAS_COLO_FEMUR', C.REFERENCIAS_COLO_FEMUR)]).toEqual([])
  })
})

