/**
 * Fratura da clavícula (adulto): funções puras de medida (sem interface), definidas só pelos pontos marcados.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN quando não calibrado: o campo
 * em mm sai NaN e o em px continua valendo). Ângulos em graus. Eixos orientados de medial para lateral
 * (`prox` = medial, `dist` = lateral). Entrada degenerada (eixo de comprimento zero, pontos coincidentes)
 * devolve NaN ou null, nunca lança. O comprimento de parafuso reaproveita `comprimentoAteCortical` de
 * `radioDistal.ts` (importar de lá).
 *
 * Especificação: coordenacao/ESPECIFICACOES/clavicula.md, seção 5.
 * Nenhum valor clínico é limite de decisão: ver REFERENCIAS_CLAVICULA (todos "conferir com o Tales").
 */
import { anguloEntreRetas, cruz, dist, norma, ponto, sub, type Vec } from './geometria'
import type { Eixo, PxMm } from './radioDistal'

export type { Eixo, PxMm } from './radioDistal'

/** Terço da clavícula segundo ALLMAN (só pré-preenchimento, editável). */
export type TercoAllman = 'medial' | 'medio' | 'distal'

/**
 * Valores de referência citados na especificação. NÃO são limites de decisão: o app só os mostra ao lado da
 * medida, com a fonte e o selo "conferir". `valor: null` = sem valor único ou sem fonte confirmada.
 */
export const REFERENCIAS_CLAVICULA = {
  encurtamentoMaisDeMm: { valor: 20, faixa: null, fonte: 'THORSMARK 2017 (número mais citado como indicação operatória); RW34 (2 cm ou mais, indicação relativa; tabela 34-1)', revisado: false },
  desvioIndicacaoRelativaMm: { valor: 20, faixa: null, fonte: 'RW34 (tabela de indicações: desvio maior que 2 cm)', revisado: false },
  desvioEmLargurasDiafise: { valor: 1, faixa: null, fonte: 'RW34 (algoritmo: mais de uma largura de diáfise define a fratura desviada)', revisado: false },
  assimetriaFisiologicaMm: { valor: 5, faixa: null, fonte: 'RW34 (30% com pelo menos 5 mm, Hoogervorst 2018, p. 803)', revisado: false },
  distanciaCoracoclavicularMm: { valor: null, faixa: [11, 13], fonte: 'RW32', revisado: false },
  aumentoDccLuxacaoCompletaPercentual: { valor: 50, faixa: null, fonte: 'RW32 (luxação completa da acromioclavicular; já vista com 25%)', revisado: false },
  aumentoDccJaVistoPercentual: { valor: 25, faixa: null, fonte: 'RW32', revisado: false },
  parafusoSuperiorMulherMm: { valor: null, faixa: [14, 16], fonte: 'RW34 (técnica da placa)', revisado: false },
  parafusoSuperiorHomemMm: { valor: null, faixa: [16, 18], fonte: 'RW34 (técnica da placa)', revisado: false },
  veiaSubclaviaDaCorticalPosteriorMm: { valor: 10, faixa: null, fonte: 'RW34 (Fig. 34-18): a menos de 1 cm em toda a metade medial', revisado: false },
  vasosNoTercoMedioMm: { valor: 20, faixa: null, fonte: 'RW34 (Fig. 34-18): até 2 cm em direção posteroinferior', revisado: false },
  apiceCurvaSuperiorMm: { valor: 37, faixa: null, fonte: 'RW34 (a partir da acromioclavicular, magnitude de cerca de 5 mm)', revisado: false },
  decubitoSubestimaDesvioPercentual: { valor: 89, faixa: null, fonte: 'RW34 (BACKUS: 89% mais desvio em pé)', revisado: false },
  angulacaoEntreFragmentosGraus: { valor: null, faixa: null, fonte: 'sem fonte confirmada (ROBINSON 2A2 = angulada, sem número)', revisado: false },
  comprimentoMinimoFragmentoLateralMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada para placa distal', revisado: false },
  cortesPorSexoLazaridesMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (valores por sexo atribuídos a LAZARIDES só em textos de internet)', revisado: false },
} as const

const NAO_NUM = Number.NaN
const PXMM_NAN: PxMm = { px: NAO_NUM, mm: NAO_NUM }

/** Vetor unitário do eixo (medial para lateral) ou null se o eixo é degenerado. */
function dirDoEixo(e: Eixo): Vec | null {
  const v = sub(e.dist, e.prox)
  const n = norma(v)
  if (!(n > 0) || !Number.isFinite(n)) return null
  return { x: v.x / n, y: v.y / n }
}

function emPxMm(px: number, mmPx: number): PxMm {
  return { px, mm: mmPx > 0 && Number.isFinite(mmPx) ? px * mmPx : NAO_NUM }
}

/**
 * Sobreposição das pontas ao longo do eixo de referência: (pontaMedial - pontaLateral) projetado no eixo.
 * Positivo = sobreposição (encurtamento); negativo = afastamento.
 */
export function sobreposicaoAoLongoDe(eixoRef: Eixo, pontaMedial: Vec, pontaLateral: Vec, mmPx: number): PxMm {
  const u = dirDoEixo(eixoRef)
  if (!u) return { ...PXMM_NAN }
  return emPxMm(ponto(sub(pontaMedial, pontaLateral), u), mmPx)
}

/** Encurtamento pelo método de HILL (THORSMARK 2017): sobreposição ao longo do eixo do fragmento medial. */
export function encurtamentoHill(fragMedial: Eixo, pontaMedial: Vec, pontaLateral: Vec, mmPx: number): PxMm {
  return sobreposicaoAoLongoDe(fragMedial, pontaMedial, pontaLateral, mmPx)
}

/**
 * Encurtamento pelo método de SILVA (THORSMARK 2017), operacionalização proposta na especificação: ao longo da
 * direção média dos dois fragmentos. NaN se algum eixo é degenerado ou os eixos são opostos.
 */
export function encurtamentoSilva(fragMedial: Eixo, fragLateral: Eixo, pontaMedial: Vec, pontaLateral: Vec, mmPx: number): PxMm {
  const a = dirDoEixo(fragMedial)
  const b = dirDoEixo(fragLateral)
  if (!a || !b) return { ...PXMM_NAN }
  const soma = { x: a.x + b.x, y: a.y + b.y }
  const n = norma(soma)
  if (!(n > 1e-12)) return { ...PXMM_NAN }
  return emPxMm(ponto(sub(pontaMedial, pontaLateral), { x: soma.x / n, y: soma.y / n }), mmPx)
}

/**
 * Encurtamento pelo método de LAZARIDES: comprimento do lado sadio menos o do lesado (positivo = lesado mais
 * curto; THORSMARK usa o sinal inverso). Corda reta entre as extremidades articulares.
 */
export function encurtamentoLazarides(sadioEsterno: Vec, sadioAcromio: Vec, lesadoEsterno: Vec, lesadoAcromio: Vec, mmPx: number): PxMm {
  if (!dist(sadioEsterno, sadioAcromio) || !dist(lesadoEsterno, lesadoAcromio)) return { ...PXMM_NAN }
  return emPxMm(dist(sadioEsterno, sadioAcromio) - dist(lesadoEsterno, lesadoAcromio), mmPx)
}

/**
 * Desvio em larguras de diáfise: translação do fragmento lateral perpendicular à cortical superior do medial,
 * dividida pela largura do medial no foco. NaN se a cortical ou a largura são degeneradas.
 */
export function desvioEmLarguras(
  corticalSupA: Vec,
  corticalSupB: Vec,
  corticalSupLateral: Vec,
  larguraA: Vec,
  larguraB: Vec,
  mmPx: number,
): { larguras: number; translacaoPx: number; translacaoMm: number } {
  const c = sub(corticalSupB, corticalSupA)
  const nc = norma(c)
  const largura = Math.abs(cruz(c, sub(larguraB, larguraA))) / nc
  if (!(nc > 0)) return { larguras: NAO_NUM, translacaoPx: NAO_NUM, translacaoMm: NAO_NUM }
  const translacaoPx = Math.abs(c.x * (corticalSupLateral.y - corticalSupA.y) - c.y * (corticalSupLateral.x - corticalSupA.x)) / nc
  return { larguras: largura > 0 ? translacaoPx / largura : NAO_NUM, translacaoPx, translacaoMm: emPxMm(translacaoPx, mmPx).mm }
}

/** Ângulo agudo (0 a 90) entre os eixos dos dois fragmentos; NaN se algum eixo é degenerado. */
export function anguloEntreFragmentos(fragMedial: Eixo, fragLateral: Eixo): number {
  const a = dirDoEixo(fragMedial)
  const b = dirDoEixo(fragLateral)
  if (!a || !b) return NAO_NUM
  return anguloEntreRetas(a, b)
}

/** Distância coracoclavicular: da face inferior da clavícula ao topo do coracoide. */
export function distanciaCC(claviculaInferior: Vec, coracoideSuperior: Vec, mmPx: number): PxMm {
  return emPxMm(dist(claviculaInferior, coracoideSuperior), mmPx)
}

/** Aumento percentual: 100 (lesado - sadio) / sadio. NaN se `sadio` é 0. */
export function aumentoPercentual(lesado: number, sadio: number): number {
  return sadio === 0 ? NAO_NUM : (100 * (lesado - sadio)) / sadio
}

/** Comprimento do fragmento lateral: do traço à extremidade da AC, ao longo do eixo do fragmento lateral. */
export function comprimentoFragmentoLateral(fragLateral: Eixo, tracoLateral: Vec, extremidadeAC: Vec, mmPx: number): PxMm {
  const u = dirDoEixo(fragLateral)
  if (!u) return { ...PXMM_NAN }
  return emPxMm(ponto(sub(extremidadeAC, tracoLateral), u), mmPx)
}

/**
 * Terço de ALLMAN em que cai o traço (só pré-preenchimento): fração da projeção do traço na linha
 * esterno-acrômio; menos de 1/3 medial, até 2/3 médio, senão distal. null se esterno e acrômio coincidem.
 */
export function tercoDeAllman(esterno: Vec, acromio: Vec, traco: Vec): { fracao: number; terco: TercoAllman } | null {
  const l = sub(acromio, esterno)
  const n = norma(l)
  if (!(n > 0)) return null
  const fracao = ponto(sub(traco, esterno), { x: l.x / n, y: l.y / n }) / n
  return { fracao, terco: fracao < 1 / 3 ? 'medial' : fracao <= 2 / 3 ? 'medio' : 'distal' }
}
