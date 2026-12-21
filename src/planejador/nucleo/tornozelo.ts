/**
 * Tornozelo (maléolos e sindesmose): funções puras de medida, definidas só pelos pontos marcados.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPorPx` em mm por px (deve ser > 0 e finito).
 * O plafond é marcado de lateral para medial; "direção do plafond" = unitário lateral -> medial.
 * Entrada degenerada (plafond de comprimento zero, escala inválida, ponto "proximal" sobre o plafond)
 * devolve NaN ou null, nunca lança.
 *
 * Especificação: coordenacao/ESPECIFICACOES/tornozelo.md, seção 5.
 * Nenhum valor clínico é decisão aqui: ver REFERENCIAS_TORNOZELO (todos "conferir com o Tales").
 */
import { anguloEntreRetas, cruz, dist, medio, norma, ponto, sub, type Vec } from './geometria'

/** Linha do plafond tibial, marcada de lateral para medial. */
export interface Plafond {
  lat: Vec
  med: Vec
}

/**
 * Valores de referência citados na especificação. NÃO são limites de decisão: o app só os mostra
 * ao lado da medida, com a fonte e o selo "conferir". `valor: null` = sem fonte confirmada.
 */
export const REFERENCIAS_TORNOZELO = {
  espacoClaroMedialMm: { valor: 4, faixa: null, fonte: 'van den Bekerom 2009, Arch Orthop Trauma Surg (normal até 4 mm e não maior que o superior); conferir', revisado: false },
  espacoClaroMedialEstresseMm: { valor: 5, faixa: null, fonte: 'Park et al. 2006, J Orthop Trauma 20(1):11-18 (cadáver, rotação externa); conferir', revisado: false },
  espacoClaroSuperiorMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (só usado como comparador do espaço medial)', revisado: false },
  espacoClaroTibiofibularMm: { valor: 6, faixa: null, fonte: 'Harper e Keller 1989, Foot Ankle 10(3):156-160 (12 peças, referência aproximada); conferir', revisado: false },
  alturaTibiofibularMm: { valor: 10, faixa: [7, 13], fonte: '1 cm acima do plafond (Rockwood e Green, 10ª ed., p. 3314 do PDF, conferir); tolerância 7 a 13 mm, regra do modelo, sem fonte', revisado: false },
  sobreposicaoApMm: { valor: 6, faixa: null, fonte: 'Harper e Keller 1989, p. 156 (AP: maior que 6 mm); conferir', revisado: false },
  sobreposicaoApPctFibula: { valor: 42, faixa: null, fonte: 'Harper e Keller 1989, p. 156 (AP: maior que 42% da largura da fíbula); conferir', revisado: false },
  sobreposicaoMortiseMm: { valor: 1, faixa: null, fonte: 'Harper e Keller 1989, p. 156 (mortise: maior que 1 mm); conferir', revisado: false },
  talocruralPerpendicularGraus: { valor: 78.5, faixa: [75, 86], fonte: 'Rolfe et al. 1989, Foot Ankle 10(2):104-109 (50 tornozelos, intervalo observado na mortise); conferir', revisado: false },
  talocruralParaleloGraus: { valor: null, faixa: null, fonte: 'Complemento geométrico da medida perpendicular, sem corte próprio. Conferir', revisado: false },
  diferencaTalocruralGraus: { valor: 1.3, faixa: [0, 4], fonte: 'Rolfe et al. 1989, p. 104, média e intervalo observados entre lados em 25 voluntários. Conferir', revisado: false },
  varianciaFibularMm: { valor: -2.57, faixa: null, fonte: 'Panchbhavi et al. 2018, p. 91, 66 mortises em carga, média observada. Conferir', revisado: false },
  inclinacaoTalarGraus: { valor: null, faixa: null, fonte: 'sem fonte confirmada (o corte de 10 graus é de estresse em inversão, não de fratura)', revisado: false },
  desvioLateralTaloAreaPct: { valor: 42, faixa: null, fonte: 'Ramsey e Hamilton 1976, JBJS Am 58(3):356-357 (1 mm de desvio reduz 42% da área de contato); conferir', revisado: false },
  fragmentoPosteriorPct: { valor: null, faixa: [25, 33], fonte: 'McDaniel e Wilson 1977; Macko 1991, JBJS Am 73:347 (corte histórico de 25 a 33%); Ferries 1994: a radiografia erra o tamanho; conferir', revisado: false },
  translacaoApTaloMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada', revisado: false },
} as const

const NAO_NUM = Number.NaN

/** Vetor unitário de a para b, ou null se coincidem ou há valor não finito. */
function dirSegura(a: Vec, b: Vec): Vec | null {
  const v = sub(b, a)
  const n = norma(v)
  if (!(n > 0) || !Number.isFinite(n)) return null
  return { x: v.x / n, y: v.y / n }
}

function escalaOk(mmPorPx: number): boolean {
  return Number.isFinite(mmPorPx) && mmPorPx > 0
}

/** Unitário lateral -> medial do plafond, ou null se degenerado. */
export function dirPlafond(p: Plafond): Vec | null {
  return dirSegura(p.lat, p.med)
}

/** Distância (mm) entre dois pontos, medida na direção do plafond (valor absoluto). */
export function distanciaParalelaMm(a: Vec, b: Vec, p: Plafond, mmPorPx: number): number {
  const u = dirPlafond(p)
  if (!u || !escalaOk(mmPorPx)) return NAO_NUM
  return Math.abs(ponto(sub(b, a), u)) * mmPorPx
}

/** Distância perpendicular com sinal (px) de q à reta do plafond, com o sinal que a seta lat -> med dá. */
function distPerpPx(q: Vec, p: Plafond): number {
  const u = dirPlafond(p)
  if (!u) return NAO_NUM
  return cruz(u, sub(q, p.lat))
}

/** Altura (mm) do ponto sobre o plafond; positivo = mesmo lado de `proximal` (tíbia). NaN se `proximal` está sobre a reta. */
export function alturaSobrePlafondMm(q: Vec, p: Plafond, mmPorPx: number, proximal: Vec): number {
  if (!escalaOk(mmPorPx)) return NAO_NUM
  const dq = distPerpPx(q, p)
  const dp = distPerpPx(proximal, p)
  if (!Number.isFinite(dq) || !Number.isFinite(dp) || dp === 0) return NAO_NUM
  return Math.sign(dp) * dq * mmPorPx
}

/** Espaço claro medial (mm): face articular do maléolo medial ao tálus, paralelo ao plafond (mortise). */
export function espacoClaroMedialMm(talusMedial: Vec, maleoloMedialInterno: Vec, p: Plafond, mmPorPx: number): number {
  return distanciaParalelaMm(talusMedial, maleoloMedialInterno, p, mmPorPx)
}

/** Espaço claro superior (mm): do ponto médio da cúpula do tálus à reta do plafond. */
export function espacoClaroSuperiorMm(p: Plafond, domoLat: Vec, domoMed: Vec, mmPorPx: number): number {
  if (!escalaOk(mmPorPx)) return NAO_NUM
  return Math.abs(distPerpPx(medio(domoLat, domoMed), p)) * mmPorPx
}

/**
 * Espaço claro tibiofibular (mm), paralelo ao plafond, mais a altura de controle do ponto médio sobre o
 * plafond (alvo ~10 mm). `alturaForaDaFaixa` = fora de 7 a 13 mm (tolerância sem fonte confirmada);
 * false quando a altura é NaN.
 */
export function espacoClaroTibiofibularMm(
  fibulaMedial: Vec,
  incisuraPosterior: Vec,
  p: Plafond,
  mmPorPx: number,
): { mm: number; alturaMm: number; alturaForaDaFaixa: boolean } {
  const mm = distanciaParalelaMm(fibulaMedial, incisuraPosterior, p, mmPorPx)
  const alturaMm = escalaOk(mmPorPx) ? Math.abs(distPerpPx(medio(fibulaMedial, incisuraPosterior), p)) * mmPorPx : NAO_NUM
  const [min, max] = REFERENCIAS_TORNOZELO.alturaTibiofibularMm.faixa
  return { mm, alturaMm, alturaForaDaFaixa: Number.isFinite(alturaMm) && !(alturaMm >= min && alturaMm <= max) }
}

/** Sobreposição tibiofibular (mm): positivo = sobreposição; negativo = afastamento. */
export function sobreposicaoTibiofibularMm(fibulaMedial: Vec, tuberculoAnteriorLateral: Vec, p: Plafond, mmPorPx: number): number {
  const u = dirPlafond(p)
  if (!u || !escalaOk(mmPorPx)) return NAO_NUM
  return ponto(sub(fibulaMedial, tuberculoAnteriorLateral), u) * mmPorPx
}

/** Sobreposição como % da largura da fíbula (mesma altura). NaN se a largura não é positiva. */
export function sobreposicaoPctFibula(sobreposicaoMm: number, larguraFibulaMm: number): number {
  if (!(larguraFibulaMm > 0) || !Number.isFinite(larguraFibulaMm)) return NAO_NUM
  return (sobreposicaoMm / larguraFibulaMm) * 100
}

/**
 * Ângulo talocrural: linha das pontas dos maléolos contra a do plafond. `paralelo` = ângulo agudo entre as
 * linhas; `perpendicular` = 90 - paralelo. O chamador deve informar qual convenção mostra.
 */
export function anguloTalocrural(p: Plafond, pontaLateral: Vec, pontaMedial: Vec): { paralelo: number; perpendicular: number } {
  const u = dirPlafond(p)
  const v = dirSegura(pontaLateral, pontaMedial)
  if (!u || !v) return { paralelo: NAO_NUM, perpendicular: NAO_NUM }
  const a = anguloEntreRetas(u, v)
  return { paralelo: a, perpendicular: 90 - a }
}

/**
 * Inclinação talar: ângulo entre o plafond e a linha dos ombros da cúpula (graus) e a diferença dos
 * espaços superiores em mm. Positivo = ombro medial mais afastado do plafond que o lateral.
 */
export function inclinacaoTalar(p: Plafond, domoLat: Vec, domoMed: Vec, mmPorPx: number): { graus: number; difMm: number } {
  const u = dirPlafond(p)
  if (!u || !escalaOk(mmPorPx) || !(dist(domoLat, domoMed) > 0)) return { graus: NAO_NUM, difMm: NAO_NUM }
  const dl = distPerpPx(domoLat, p)
  const dm = distPerpPx(domoMed, p)
  const dif = Math.abs(dm) - Math.abs(dl)
  const ao = ponto(sub(domoMed, domoLat), u)
  return { graus: (Math.atan2(dif, Math.abs(ao)) * 180) / Math.PI, difMm: dif * mmPorPx }
}

/**
 * Variância fibular (mm): altura do processo lateral do tálus menos a da ponta da fíbula, ambas sobre o
 * plafond. Positivo = fíbula mais distal que o processo; negativo = "fibula minus".
 */
export function varianciaFibularMm(pontaFibula: Vec, processoLateralTalus: Vec, p: Plafond, mmPorPx: number, proximal: Vec): number {
  return alturaSobrePlafondMm(processoLateralTalus, p, mmPorPx, proximal) - alturaSobrePlafondMm(pontaFibula, p, mmPorPx, proximal)
}

/** Fragmento maleolar posterior (perfil): % do comprimento AP da superfície articular, pela projeção. */
export function fragmentoPosteriorPct(labioAnterior: Vec, labioPosterior: Vec, saidaTraco: Vec): number {
  const u = dirSegura(labioAnterior, labioPosterior)
  if (!u) return NAO_NUM
  const total = dist(labioAnterior, labioPosterior)
  return (Math.abs(ponto(sub(labioPosterior, saidaTraco), u)) / total) * 100
}

/** Degrau articular (mm): distância perpendicular do ponto do fragmento à linha articular intacta. */
export function degrauArticularMm(intactoA: Vec, intactoB: Vec, fragmento: Vec, mmPorPx: number): number {
  const u = dirSegura(intactoA, intactoB)
  if (!u || !escalaOk(mmPorPx)) return NAO_NUM
  return Math.abs(cruz(u, sub(fragmento, intactoA))) * mmPorPx
}

/** Diferença contra o lado contralateral: fraturado - normal. */
export function diferencaContralateral(fraturado: number, normal: number): number {
  return fraturado - normal
}

/**
 * Parafuso de sindesmose no AP: altura da entrada sobre o plafond (mm), ângulo agudo com o plafond (graus)
 * e comprimento (mm). A altura é NaN se `proximal` está sobre a reta do plafond.
 */
export function parafusoSindesmose(
  entrada: Vec,
  saida: Vec,
  p: Plafond,
  mmPorPx: number,
  proximal: Vec,
): { alturaMm: number; anguloComPlafond: number; comprimentoMm: number } {
  const u = dirPlafond(p)
  const v = dirSegura(entrada, saida)
  const ok = escalaOk(mmPorPx)
  return {
    alturaMm: alturaSobrePlafondMm(entrada, p, mmPorPx, proximal),
    anguloComPlafond: u && v ? anguloEntreRetas(u, v) : NAO_NUM,
    comprimentoMm: ok ? dist(entrada, saida) * mmPorPx : NAO_NUM,
  }
}
