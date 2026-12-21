/**
 * Calcâneo do adulto: funções puras de medida (sem interface), definidas só pelos pontos marcados.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN quando não calibrado: o campo
 * em mm sai NaN e o em px continua valendo). Ângulos em graus. Entrada degenerada (pontos coincidentes, eixo
 * de comprimento zero) devolve NaN, nunca lança.
 *
 * Especificação: coordenacao/ESPECIFICACOES/calcaneo.md, seção 5.
 * Reaproveitadas (importe dos módulos de origem, sem duplicar): `degrauEGap`, `comprimentoAteCortical` e
 * `compararContralateral` (radioDistal.ts); `anguloUmeroUlnar` (supracondiliana.ts; ângulo com sinal entre
 * dois eixos, usado no varo e valgo da tuberosidade). Nenhum valor clínico é limite de decisão: ver
 * REFERENCIAS_CALCANEO.
 */
import { anguloEntre, cruz, dist, norma, ponto, sub, type Vec } from './geometria'
import { distanciaAReta } from './olecrano'
import type { Eixo, PxMm } from './radioDistal'

export type { Eixo, PxMm } from './radioDistal'

/**
 * Valores de referência citados na especificação. NÃO são limites de decisão: o app só os mostra ao lado da
 * medida, com a fonte e o selo "conferir". `valor: null` = sem valor único (fontes divergem) ou sem fonte
 * confirmada; nos casos de divergência, `faixas` lista cada fonte.
 */
export const REFERENCIAS_CALCANEO = {
  bohlerGraus: {
    valor: null,
    faixa: null,
    faixas: [
      { fonte: 'RW67 (parecido com o outro lado)', min: 25, max: 40 },
      { fonte: 'CA93 Fig. 93.4; SH (sempre comparativo)', min: 20, max: 40 },
    ],
    fonte: 'RW67 (25 a 40) e CA93/SH (20 a 40) divergem',
    revisado: false,
  },
  gissaneGraus: {
    valor: null,
    faixa: null,
    faixas: [
      { fonte: 'Greenspan fig. 10.23, arquivo p. 712', min: 125, max: 140 },
      { fonte: 'Allegra et al., 2020, fig. 2B', min: 120, max: 145 },
    ],
    fonte: 'Greenspan, fig. 10.23, e Allegra et al., fig. 2B, divergem. O ângulo pode aumentar ou diminuir.',
    revisado: false,
  },
  alturaCalcaneoMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (comparar com o lado sadio)', revisado: false },
  larguraCalcaneoMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (comparar com o lado sadio)', revisado: false },
  varoValgoTuberosidadeGraus: { valor: null, faixa: null, fonte: 'sem fonte confirmada (RW67 descreve só o varo da tuberosidade, sem número)', revisado: false },
  degrauFacetaPosteriorMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (RW67: desvio da faceta posterior é indicação cirúrgica, sem número)', revisado: false },
  ccFragmentoPercentual: { valor: 25, faixa: null, fonte: 'RW67 (menos de 25% da CC entre as indicações não operatórias; mais de 25% entre as operatórias)', revisado: false },
  extraArticularDesvioNaoOperatorioCm: { valor: 1, faixa: null, fonte: 'RW67 (extra-articular com desvio menor que 1 cm entre as não operatórias)', revisado: false },
  peleEmRiscoPercentual: { valor: 20, faixa: null, fonte: 'RW67 (cerca de 20%, fratura em bico)', revisado: false },
  linguaPercentual: { valor: 15, faixa: null, fonte: 'RW67 (cerca de 15%)', revisado: false },
  necrosePeleLinguaPercentual: { valor: 21, faixa: null, fonte: 'GARDNER, citado no RW67 (até 21%)', revisado: false },
  sustentaculoAbaixoMaleoloMedialCm: { valor: 2.5, faixa: null, fonte: 'RW67 (cerca de 2,5 cm abaixo da ponta do maléolo medial)', revisado: false },
  parafusoSustentaculoMm: { valor: null, faixa: [2.7, 3.5], fonte: 'RW67 (seio do tarso)', revisado: false },
  parafusoTuberosidadeMm: { valor: 6.5, faixa: null, fonte: 'RW67 (seio do tarso; língua canulado de 6,5 pela técnica de ESSEX-LOPRESTI modificada por TORNETTA)', revisado: false },
} as const

const NAO_NUM = Number.NaN

/** Vetor unitário do eixo (prox para dist) ou null se o eixo é degenerado. */
function dirDoEixo(e: Eixo): Vec | null {
  const v = sub(e.dist, e.prox)
  const n = norma(v)
  if (!(n > 0) || !Number.isFinite(n)) return null
  return { x: v.x / n, y: v.y / n }
}

/**
 * Ângulo de BÖHLER no perfil: suplemento do ângulo interno no vértice da faceta posterior (processo anterior,
 * faceta, tuberosidade). Positivo quando a faceta fica do lado oposto a `plantar` em relação à reta
 * processo anterior-tuberosidade; negativo (BÖHLER invertido) quando fica do mesmo lado. NaN se algum vetor
 * é nulo, se a reta processo-tuberosidade é nula ou se `plantar` está sobre ela (sem como orientar o sinal).
 */
export function anguloBohler(processoAnterior: Vec, facetaPosterior: Vec, tuberosidade: Vec, plantar: Vec): number {
  const va = sub(processoAnterior, facetaPosterior)
  const vt = sub(tuberosidade, facetaPosterior)
  const reta = sub(tuberosidade, processoAnterior)
  if (!(norma(va) > 0) || !(norma(vt) > 0) || !(norma(reta) > 0)) return NAO_NUM
  const ab = 180 - anguloEntre(va, vt)
  const lF = cruz(reta, sub(facetaPosterior, processoAnterior))
  const lP = cruz(reta, sub(plantar, processoAnterior))
  if (lP === 0 || !Number.isFinite(lP) || !Number.isFinite(lF)) return NAO_NUM
  if (lF === 0) return ab
  return Math.sign(lF) !== Math.sign(lP) ? ab : -ab
}

/** Ângulo crítico de GISSANE (0 a 180): entre as direções vértice-posterior e vértice-anterior. NaN se algum vetor é nulo. */
export function anguloGissane(vertice: Vec, posterior: Vec, anterior: Vec): number {
  const p = sub(posterior, vertice)
  const a = sub(anterior, vertice)
  if (!(norma(p) > 0) || !(norma(a) > 0)) return NAO_NUM
  return anguloEntre(p, a)
}

/** Altura do calcâneo: distância perpendicular da faceta posterior à tangente plantar (px e mm). NaN se a tangente é nula. */
export function alturaCalcaneo(faceta: Vec, plantarA: Vec, plantarB: Vec, mmPx: number): PxMm {
  return distanciaAReta(faceta, plantarA, plantarB, mmPx)
}

/** Largura na HARRIS: módulo da componente de (lateral - medial) perpendicular ao eixo da tuberosidade (px e mm). */
export function larguraPerpendicularAoEixo(eixo: Eixo, medial: Vec, lateral: Vec, mmPx: number): PxMm {
  const u = dirDoEixo(eixo)
  if (!u) return { px: NAO_NUM, mm: NAO_NUM }
  const px = Math.abs(cruz(u, sub(lateral, medial)))
  return { px, mm: px * mmPx }
}

/**
 * Fração da superfície articular ocupada pelo fragmento: |tB - tA| / |articB - articA|, com tA e tB as
 * projeções de `fragA` e `fragB` na reta articular. Pode passar de 1. NaN se a superfície é nula.
 */
export function fracaoSuperficie(articA: Vec, articB: Vec, fragA: Vec, fragB: Vec): number {
  const s = sub(articB, articA)
  const n2 = ponto(s, s)
  if (!(n2 > 0) || !Number.isFinite(n2)) return NAO_NUM
  const ta = ponto(sub(fragA, articA), s)
  const tb = ponto(sub(fragB, articA), s)
  return Math.abs(tb - ta) / n2
}

/** Distância entre dois pontos marcados (px e mm), por exemplo o desvio da tuberosidade. */
export function desvioMm(a: Vec, b: Vec, mmPx: number): PxMm {
  const px = dist(a, b)
  return { px, mm: px * mmPx }
}
