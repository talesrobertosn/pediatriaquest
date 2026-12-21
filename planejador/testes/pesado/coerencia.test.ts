/**
 * Coerência entre módulos: funções que medem a mesma coisa em núcleos diferentes devem concordar em entradas
 * aleatórias bem condicionadas (e as diferenças de convenção documentadas são conferidas explicitamente).
 */
import { describe, expect, it } from 'vitest'
import * as R from '../../../src/planejador/nucleo/radioDistal'
import * as P from '../../../src/planejador/nucleo/planaltoTibial'
import * as F from '../../../src/planejador/nucleo/femurProximal'
import * as C from '../../../src/planejador/nucleo/coloFemur'
import * as TZ from '../../../src/planejador/nucleo/tornozelo'
import * as D from '../../../src/planejador/nucleo/diafise'
import * as UP from '../../../src/planejador/nucleo/umeroProximal'
import * as SC from '../../../src/planejador/nucleo/supracondiliana'
import * as CL from '../../../src/planejador/nucleo/clavicula'
import * as OL from '../../../src/planejador/nucleo/olecrano'
import * as UD from '../../../src/planejador/nucleo/umeroDistal'
import * as CA from '../../../src/planejador/nucleo/calcaneo'
import * as ES from '../../../src/planejador/nucleo/escafoide'
import * as MA from '../../../src/planejador/nucleo/maoFraturas'
import * as DF from '../../../src/planejador/nucleo/deformidade'
import * as AP from '../../../src/planejador/nucleo/acetabuloPelve'
import * as OM from '../../../src/planejador/nucleo/ombro'
import * as CO from '../../../src/planejador/nucleo/coluna'
import { cora } from '../../../src/planejador/nucleo/osteotomia'
import { slopeTibial } from '../../../src/planejador/nucleo/perfilJoelho'
import { Gerador, type Vec } from './auxiliar'

const N = 2000
const quase = (a: number, b: number, tol = 1e-9) => (Number.isNaN(a) && Number.isNaN(b)) || Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b))

/** Roda `n` amostras; devolve a primeira discordância. */
function concordam(semente: number, amostra: (g: Gerador) => [number, number] | null): string | null {
  const g = new Gerador(semente)
  for (let i = 0; i < N; i++) {
    const par = amostra(g)
    if (par && !quase(par[0], par[1])) return `amostra ${i}: ${par[0]} x ${par[1]}`
  }
  return null
}

const v = (g: Gerador): Vec => g.vec()
const e = (g: Gerador) => ({ prox: g.vec(), dist: g.vec() })

describe('coerência entre módulos (pesado)', () => {
  it('slope do planalto = slopeTibial (perfilJoelho) = tilt volar (rádio) = inclinação contra a fossa sem sinal', () => {
    expect(
      concordam(1, (g) => {
        const ex = e(g)
        const a = v(g)
        const b = v(g)
        const s = P.slopeNoPlanalto(ex, a, b)
        const t = slopeTibial({ planaltoA: a, planaltoP: b, eixoProx: ex.prox, eixoDist: ex.dist })
        return quase(s, t) ? [s, R.tiltVolar(ex, a, b)] : [s, t]
      }),
    ).toBeNull()
  })

  it('ângulo agudo entre dois segmentos: clavícula = mão = diáfise = planalto (fragmento) = tornozelo (talocrural)', () => {
    expect(
      concordam(2, (g) => {
        const [a, b, c, d] = [v(g), v(g), v(g), v(g)]
        const ref = CL.anguloEntreFragmentos({ prox: a, dist: b }, { prox: c, dist: d })
        const outros = [
          MA.anguloEntreFragmentos(a, b, c, d),
          D.desvioAngular(a, b, c, d, { x: 1, y: 0.3 }).graus,
          P.inclinacaoFragmento(a, b, c, d),
          TZ.anguloTalocrural({ lat: a, med: b }, c, d).paralelo,
          P.anguloComInterlinha(a, b, c, d),
          SC.anguloEntreEixoELinha({ prox: a, dist: b }, c, d),
        ]
        const ruim = outros.find((x) => !quase(x, ref))
        return [ruim ?? ref, ref]
      }),
    ).toBeNull()
  })

  it('distância de ponto à reta: olécrano = calcâneo (altura) = fêmur (ponta à cortical) = tornozelo (degrau) = úmero (dobradiça)', () => {
    expect(
      concordam(3, (g) => {
        const [p, a, b] = [v(g), v(g), v(g)]
        const k = g.num(0.05, 0.5)
        const ref = OL.distanciaAReta(p, a, b, k).mm
        const outros = [
          CA.alturaCalcaneo(p, a, b, k).mm,
          F.distanciaPontaCortical(p, a, b, k),
          TZ.degrauArticularMm(a, b, p, k),
          UP.desvioDobradica(a, b, p, k).mm,
          D.distanciaAoTracoMm(p, a, b, k),
          R.profundidadeCavidade(a, b, p, k).mm,
          AP.gotaIlioisquiatica(p, a, b, k).mm,
          R.degrauEGap(a, b, a, p, k).degrauMm,
        ]
        return [outros.find((x) => !quase(x, ref)) ?? ref, ref]
      }),
    ).toBeNull()
  })

  it('projeção ao longo do eixo: rádio (aoLongoDoEixo) = úmero distal (placas) = clavícula (sobreposição com as pontas trocadas) = planalto (desnível)', () => {
    expect(
      concordam(4, (g) => {
        const ex = e(g)
        const [a, b] = [v(g), v(g)]
        const ref = R.aoLongoDoEixo(a, b, ex)
        const outros = [
          UD.diferencaNivelPlacas(ex, a, b, 1).px,
          CL.sobreposicaoAoLongoDe(ex, b, a, 1).px,
          P.desnivelPlanaltos(ex, b, a, 1).px,
          UP.alturaCabecaTuberculo(ex, a, b, 1).px,
          UP.distanciaPlacaTuberculo(ex, a, b, 1).px,
          UP.deslocamento(ex, a, b, 1).axialMm,
        ]
        return [outros.find((x) => !quase(x, ref)) ?? ref, ref]
      }),
    ).toBeNull()
  })

  it('distância com sinal ao eixo: offset femoral (colo) = deslocamento transversal (úmero proximal)', () => {
    expect(
      concordam(5, (g) => {
        const ex = e(g)
        const p = v(g)
        return [C.offsetFemoral(p, ex.prox, ex.dist, 0.3), UP.deslocamento(ex, ex.prox, p, 0.3).transversalMm]
      }),
    ).toBeNull()
  })

  it('ponta ao subcondral: úmero proximal = colo do fêmur (canulados) = parafuso do calcar', () => {
    expect(
      concordam(6, (g) => {
        const c = { centro: v(g), raio: g.num(20, 90), rms: 0 }
        const [en, pt] = [v(g), v(g)]
        const a = UP.distanciaPontaSubcondral(c, pt, 0.2).mm
        const b = C.avaliarCanulados({ parafusos: [{ entrada: en, ponta: pt }], mmPorPx: 0.2, cabeca: c }).pontaSubcondralMm![0]
        const d = UP.parafusoCalcar(c, e(g), en, pt, 0.2).distanciaSubcondralMm
        return [quase(a, b) ? d : b, a]
      }),
    ).toBeNull()
  })

  it('fração ao longo de um segmento: escafoide (t) = clavícula (Allman) = calcâneo (superfície, módulo)', () => {
    expect(
      concordam(7, (g) => {
        const [a, b, p] = [v(g), v(g), v(g)]
        const t = ES.localizacaoNoEscafoide(a, b, p).t
        const al = CL.tercoDeAllman(a, b, p)
        const fs = CA.fracaoSuperficie(a, b, a, p)
        return [al ? al.fracao : Number.NaN, quase(Math.abs(t), fs) ? t : Number.POSITIVE_INFINITY]
      }),
    ).toBeNull()
  })

  it('CORA: coraOrientado = osteotomia.cora quando os eixos têm o mesmo sentido', () => {
    expect(
      concordam(8, (g) => {
        const p = e(g)
        const d = e(g)
        const a = DF.coraOrientado(p, d)
        if (!a || a.invertido) return null
        const b = cora(p.prox, p.dist, d.prox, d.dist)
        if (!b) return [a.magnitudeGraus, Number.NaN]
        return quase(a.ponto.x, b.ponto.x, 1e-7) && quase(a.ponto.y, b.ponto.y, 1e-7) ? [a.magnitudeGraus, b.magnitudeGraus] : [a.ponto.x, b.ponto.x]
      }),
    ).toBeNull()
  })

  it('ângulo contra a perpendicular: Pauwels (perpendicularDiafise) = traço da diáfise; RSA do ombro = inclinação do rádio sem sinal de lado', () => {
    expect(
      concordam(9, (g) => {
        const [a, b, c, d] = [v(g), v(g), v(g), v(g)]
        return [C.anguloPauwels(a, b, c, d, 'perpendicularDiafise'), D.anguloTracoComPerpendicular(a, b, c, d)]
      }),
    ).toBeNull()
    expect(
      concordam(10, (g) => {
        const [m, l, a, b] = [v(g), v(g), v(g), v(g)]
        // inclinação contra a perpendicular à fossa = inclinação contra o "eixo" fossa (medial->lateral)
        return [Math.abs(OM.inclinacaoContraFossa({ medial: m, lateral: l }, a, b)), Math.abs(R.inclinacaoContraEixo(a, b, { prox: m, dist: l }))]
      }),
    ).toBeNull()
  })

  it('escorregamento da coluna é a mesma construção da inclinação contra a fossa (sacro no lugar da fossa)', () => {
    expect(
      concordam(11, (g) => {
        const [s1, s2, a, b] = [v(g), v(g), v(g), v(g)]
        return [CO.anguloEscorregamento({ post: a, ant: b }, s1, s2), OM.inclinacaoContraFossa({ medial: s1, lateral: s2 }, a, b)]
      }),
    ).toBeNull()
  })

  it('círculo da cabeça: úmero proximal = acetábulo (centro e raio)', () => {
    expect(
      concordam(12, (g) => {
        const c = v(g)
        const pts = g.arco(c, g.num(30, 90), g.num(0, 360), g.num(60, 300), 6, 1)
        const a = UP.cabecaPorCirculo(pts, 1)
        const b = AP.centroDaCabeca(pts)
        if (!a || !b) return [a ? 1 : 0, b ? 1 : 0]
        return quase(a.circulo.centro.x, b.centro.x) ? [a.circulo.raio, b.raioPx] : [a.circulo.centro.x, b.centro.x]
      }),
    ).toBeNull()
  })

  it('diferença contralateral: tornozelo = supracondiliana = rádio (compararContralateral)', () => {
    expect(
      concordam(13, (g) => {
        const a = g.num(-100, 100)
        const b = g.num(-100, 100)
        const x = TZ.diferencaContralateral(a, b)
        return quase(x, SC.diferencaContralateral(a, b)) ? [x, R.compararContralateral({ k: a }, { k: b }).k] : [x, Number.NaN]
      }),
    ).toBeNull()
  })

  it('nível ao longo do eixo (deformidade) e distância ao longo do eixo até a reta (olécrano) têm sinais opostos documentados', () => {
    expect(
      concordam(14, (g) => {
        const ex = e(g)
        const t = g.num(-1, 2)
        const p = { x: ex.prox.x + t * (ex.dist.x - ex.prox.x), y: ex.prox.y + t * (ex.dist.y - ex.prox.y) }
        const [a, b] = [v(g), v(g)]
        const n = DF.nivelAoLongoDoEixo(p, a, b, ex, 1).px
        const o = OL.distanciaAoLongoDoEixoAteReta(p, ex, a, b, 1)
        return [n, o ? -o.px : Number.NaN]
      }),
    ).toBeNull()
  })
})
