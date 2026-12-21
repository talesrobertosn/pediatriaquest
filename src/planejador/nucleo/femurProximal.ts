/**
 * Fêmur proximal, fratura transtrocantérica: funções puras de medida (sem interface), definidas só pelos pontos marcados.
 *
 * Convenções: pontos em px da imagem (y para baixo); distâncias saem em mm quando recebem `mmPorPx` (ou o
 * diâmetro real de um parafuso); ângulos em graus. Entrada degenerada (pontos coincidentes, eixo de
 * comprimento zero, escala inválida) devolve NaN ou null, nunca lança.
 *
 * Especificação: coordenacao/ESPECIFICACOES/transtrocanterica.md, seção 5.
 * Nenhum valor clínico de referência é decisão aqui: ver REFERENCIAS_FEMUR_PROXIMAL (todos "conferir com o Tales").
 */
import { anguloEntre, dist, girar, norma, ponto, radianos, sub, type Vec } from './geometria'

/**
 * Valores de referência citados na especificação. NÃO são limites de decisão: o app só os mostra ao lado
 * da medida, com a fonte e o selo "conferir". Referência: conferir com o Tales.
 */
export const REFERENCIAS_FEMUR_PROXIMAL = {
  tadClassicoMm: {
    valor: 25,
    faixa: null,
    fonte: 'Baumgaertner et al., JBJS Am 1995, p. 1058. Rubio-Avila et al., J Orthop Sci 2013, p. 592 (risco de cut-out)',
    revisado: false,
  },
  calTadMm: {
    valor: null,
    faixa: null,
    fonte: 'Kuzyk 2012, J Orthop Trauma 26(7):414-421; Kashigar 2014, Bone Joint J 96-B(8):1029-1034. Limiar numérico sem fonte confirmada',
    revisado: false,
  },
  paredeLateralHsuMm: {
    valor: 20.5,
    faixa: null,
    fonte: 'Hsu et al., Bone Joint J 2013, p. 1134 (<20,5 mm com DHS). Ratanakornphan et al., Asian Biomed 2024, fig. 1 e tab. 1 (≤20,5 mm na AO/OTA)',
    revisado: false,
  },
  anguloColoDiafiseGraus: {
    valor: 130,
    faixa: null,
    fonte: '130° é regra do modelo, sem fonte. Compare com o outro lado em rotação semelhante (Haddad et al., 2022, fig. 2 e tab. 2).',
    revisado: false,
  },
  anguloImplanteGraus: {
    valor: null,
    faixa: [125, 150],
    fonte: 'Rockwood and Green; AO Surgery Reference (página a conferir); 130 e 135 os mais citados',
    revisado: false,
  },
  razaoParker: {
    valor: null,
    faixa: null,
    fonte: 'Parker 1992, J Bone Joint Surg Br 74(4):625 (valores não confirmados)',
    revisado: false,
  },
} as const

const NAO_NUM = Number.NaN
const VEC_NAN: Vec = { x: NAO_NUM, y: NAO_NUM }

/** Vetor unitário ou null se o comprimento é zero ou não finito. */
function unitario(v: Vec): Vec | null {
  const n = norma(v)
  if (!(n > 0) || !Number.isFinite(n)) return null
  return { x: v.x / n, y: v.y / n }
}

/** Ângulo entre dois vetores (graus, 0..180) ou NaN se algum tem comprimento zero. */
function anguloSeguro(a: Vec, b: Vec): number {
  if (!(norma(a) > 0) || !(norma(b) > 0)) return NAO_NUM
  return anguloEntre(a, b)
}

/** Distância não negativa do ponto à reta a-b, em px; NaN se a reta é degenerada. */
function distanciaAReta(p: Vec, a: Vec, b: Vec): number {
  const u = unitario(sub(b, a))
  if (!u) return NAO_NUM
  const w = sub(p, a)
  return Math.abs(u.x * w.y - u.y * w.x)
}

/** Ápice da cabeça: ponto em que a reta meio do colo para o centro sai do círculo da cabeça. Degenerado: (NaN, NaN). */
export function apiceDaCabeca(centro: Vec, raioPx: number, meioColo: Vec): Vec {
  const u = unitario(sub(centro, meioColo))
  if (!u || !(raioPx >= 0) || !Number.isFinite(raioPx)) return VEC_NAN
  return { x: centro.x + u.x * raioPx, y: centro.y + u.y * raioPx }
}

/** Fator mm por px de uma incidência pelo diâmetro conhecido do parafuso. NaN se as bordas coincidem ou o diâmetro não é positivo. */
export function fatorPeloDiametro(bordaA: Vec, bordaB: Vec, diametroRealMm: number): number {
  const d = dist(bordaA, bordaB)
  if (!(d > 0) || !Number.isFinite(d) || !(diametroRealMm > 0) || !Number.isFinite(diametroRealMm)) return NAO_NUM
  return diametroRealMm / d
}

/** Marcos de uma incidência para o TAD. */
export interface IncidenciaTad {
  ponta: Vec
  apice: Vec
  bordaParafusoA: Vec
  bordaParafusoB: Vec
}

/** TAD de Baumgaertner com correção de ampliação pelo diâmetro do parafuso em cada incidência. Referência: conferir com o Tales. */
export function distanciaPontaApice(
  ap: IncidenciaTad,
  perfil: IncidenciaTad,
  diametroRealMm: number,
): { apMm: number; perfilMm: number; tadMm: number; fatorAp: number; fatorPerfil: number } {
  const fatorAp = fatorPeloDiametro(ap.bordaParafusoA, ap.bordaParafusoB, diametroRealMm)
  const fatorPerfil = fatorPeloDiametro(perfil.bordaParafusoA, perfil.bordaParafusoB, diametroRealMm)
  const apMm = dist(ap.ponta, ap.apice) * fatorAp
  const perfilMm = dist(perfil.ponta, perfil.apice) * fatorPerfil
  return { apMm, perfilMm, tadMm: apMm + perfilMm, fatorAp, fatorPerfil }
}

/**
 * Ponto de referência do Cal-TAD na AP: a paralela ao eixo do colo pela cortical medial cruza o círculo da cabeça.
 * `direcaoColo` aponta do colo para a cabeça; devolve a interseção mais à frente nesse sentido. null se a reta não toca o círculo.
 */
export function apiceCalcar(centro: Vec, raioPx: number, direcaoColo: Vec, pontoCorticalMedial: Vec): Vec | null {
  const u = unitario(direcaoColo)
  if (!u || !(raioPx > 0) || !Number.isFinite(raioPx)) return null
  const w = sub(pontoCorticalMedial, centro)
  const b = ponto(w, u)
  const disc = b * b - (ponto(w, w) - raioPx * raioPx)
  if (!(disc >= 0)) return null
  const t = -b + Math.sqrt(disc)
  return { x: pontoCorticalMedial.x + u.x * t, y: pontoCorticalMedial.y + u.y * t }
}

/** Cal-TAD (Kuzyk): na AP mede até o ponto do calcar; no perfil é o TAD. Referência: conferir com o Tales. */
export function calTad(
  apPonta: Vec,
  apApiceCalcar: Vec,
  apBordaA: Vec,
  apBordaB: Vec,
  perfil: IncidenciaTad,
  diametroRealMm: number,
): { apMm: number; perfilMm: number; calTadMm: number } {
  const apMm = dist(apPonta, apApiceCalcar) * fatorPeloDiametro(apBordaA, apBordaB, diametroRealMm)
  const perfilMm = dist(perfil.ponta, perfil.apice) * fatorPeloDiametro(perfil.bordaParafusoA, perfil.bordaParafusoB, diametroRealMm)
  return { apMm, perfilMm, calTadMm: apMm + perfilMm }
}

/** Relação de Parker (adimensional): 0 na borda de referência, 100 na oposta. NaN se as bordas coincidem. */
export function razaoParker(ponta: Vec, bordaReferencia: Vec, bordaOposta: Vec): number {
  const v = sub(bordaOposta, bordaReferencia)
  const n2 = ponto(v, v)
  if (!(n2 > 0)) return NAO_NUM
  return (100 * ponto(sub(ponta, bordaReferencia), v)) / n2
}

/** Ângulo colo-diáfise (CCD), 0..180: eixo do colo (meio do colo para o centro) contra a diáfise (alta para baixa). */
export function anguloColoDiafise(centroCabeca: Vec, meioColo: Vec, diafAlta: Vec, diafBaixa: Vec): number {
  return anguloSeguro(sub(centroCabeca, meioColo), sub(diafBaixa, diafAlta))
}

/**
 * Espessura da parede lateral (Hsu): referência a `distanciaRefMm` (30) abaixo do tubérculo inominado ao longo da
 * diáfise. A cortical lateral é aproximada por uma paralela à diáfise pelo ponto marcado.
 * Semirreta a `anguloGraus` (135) da diáfise distal, voltada para o lado da cabeça, contra o segmento do traço.
 * `intersecao` e `espessuraMm` são null se a semirreta não encontra o segmento (a reta infinita não vale).
 */
export function espessuraParedeLateral(e: {
  tuberculoInominado: Vec
  corticalLateral?: Vec
  diafAlta: Vec
  diafBaixa: Vec
  centroCabeca: Vec
  tracoA: Vec
  tracoB: Vec
  mmPorPx: number
  distanciaRefMm?: number
  anguloGraus?: number
}): { referencia: Vec; intersecao: Vec | null; espessuraMm: number | null } {
  const semResultado = { referencia: VEC_NAN, intersecao: null, espessuraMm: null }
  const distRef = e.distanciaRefMm ?? 30
  const angulo = e.anguloGraus ?? 135
  const uDist = unitario(sub(e.diafBaixa, e.diafAlta))
  if (!uDist || !(e.mmPorPx > 0) || !Number.isFinite(e.mmPorPx)) return semResultado
  const passo = distRef / e.mmPorPx
  // Ratanakornphan et al. (2024), fig. 1. Sem o ponto da cortical, mantém a construção antiga.
  const base = e.corticalLateral ?? e.tuberculoInominado
  const deslocamento = passo + ponto(sub(e.tuberculoInominado, base), uDist)
  const ref: Vec = { x: base.x + uDist.x * deslocamento, y: base.y + uDist.y * deslocamento }
  const uProx: Vec = { x: -uDist.x, y: -uDist.y }
  const rad = radianos(180 - angulo)
  const lado = uDist.x * (e.centroCabeca.y - ref.y) - uDist.y * (e.centroCabeca.x - ref.x)
  if (!(Math.abs(lado) > 0)) return { referencia: ref, intersecao: null, espessuraMm: null }
  const candidatos = [girar(uProx, rad), girar(uProx, -rad)]
  const d = candidatos.find((c) => (uDist.x * c.y - uDist.y * c.x) * lado > 0)
  if (!d) return { referencia: ref, intersecao: null, espessuraMm: null }
  const seg = sub(e.tracoB, e.tracoA)
  const den = d.x * seg.y - d.y * seg.x
  if (Math.abs(den) < 1e-12) return { referencia: ref, intersecao: null, espessuraMm: null }
  const aRef = sub(e.tracoA, ref)
  const t = (aRef.x * seg.y - aRef.y * seg.x) / den
  const s = (aRef.x * d.y - aRef.y * d.x) / den
  const tol = 1e-9
  if (!Number.isFinite(t) || !Number.isFinite(s) || t < -tol || s < -tol || s > 1 + tol) return { referencia: ref, intersecao: null, espessuraMm: null }
  const inter: Vec = { x: ref.x + d.x * t, y: ref.y + d.y * t }
  return { referencia: ref, intersecao: inter, espessuraMm: Math.abs(t) * e.mmPorPx }
}

/** Ângulo entre o parafuso cefálico (entrada para ponta) e a diáfise (alta para baixa), 0..180. */
export function anguloParafusoDiafise(entrada: Vec, ponta: Vec, diafAlta: Vec, diafBaixa: Vec): number {
  return anguloSeguro(sub(ponta, entrada), sub(diafBaixa, diafAlta))
}

/** Comprimento entre dois pontos, em mm. */
export function comprimentoMm(a: Vec, b: Vec, mmPorPx: number): number {
  return dist(a, b) * mmPorPx
}

/**
 * Deslocamento do ponto de entrada da haste em relação à ponta do trocânter maior, perpendicular à diáfise,
 * em mm (positivo = medial, o lado da cabeça). NaN se o eixo é degenerado ou a cabeça está sobre a ponta.
 */
export function deslocamentoEntrada(
  pontaTrocanter: Vec,
  entrada: Vec,
  diafAlta: Vec,
  diafBaixa: Vec,
  centroCabeca: Vec,
  mmPorPx: number,
): number {
  const u = unitario(sub(diafBaixa, diafAlta))
  if (!u) return NAO_NUM
  const n: Vec = { x: -u.y, y: u.x }
  const lado = ponto(sub(centroCabeca, pontaTrocanter), n)
  if (!(Math.abs(lado) > 0)) return NAO_NUM
  return ponto(sub(entrada, pontaTrocanter), n) * Math.sign(lado) * mmPorPx
}

/** Distância da ponta da haste à reta da cortical anterior (perfil), em mm, sempre não negativa. */
export function distanciaPontaCortical(ponta: Vec, corticalA: Vec, corticalB: Vec, mmPorPx: number): number {
  return distanciaAReta(ponta, corticalA, corticalB) * mmPorPx
}
