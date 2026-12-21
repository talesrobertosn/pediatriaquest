/**
 * Trauma do tornozelo e do pé (pilão tibial, colo do tálus, Lisfranc, base do 5º metatarso): funções puras de medida
 * na radiografia simples, definidas só pelos pontos marcados. Reaproveita o que já existe sem recalcular: degrau
 * articular do tornozelo (`degrauArticularMm`), degrau e afastamento (`degrauEGap`, rádio distal), ângulo entre
 * fragmentos (`anguloEntreFragmentos`, mão) e LDTA e ADTA (deformidade).
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN sem calibração). Entrada degenerada
 * devolve NaN (ou null), nunca lança. Lados (medial, distal) vêm de pontos marcados, não da tela.
 *
 * Fontes (todas a conferir; nenhum valor é conduta):
 * - RG: Rockwood and Green's Fractures in Adults, caps. do pilão tibial (degrau articular de 2 mm), do tálus e do
 *   mediopé (Lisfranc) e do antepé (base do 5º metatarso).
 * - LDTA e ADTA: as referências de nucleo/deformidade (JN2017; TC20), sem número novo aqui.
 * - SA92: Sangeorzan BJ, Wagner UA, Harrington RM, Tencer AF. Contact characteristics of the subtalar joint: the
 *   effect of talar neck misalignment. J Orthop Res 1992;10:544-551 (desvio de 2 mm já muda o contato subtalar).
 * - FA90: Faciszewski T, Burks RT, Manaster BJ. Subtle injuries of the Lisfranc joint. J Bone Joint Surg Am
 *   1990;72:1519-1522 (diástase entre a base do 1º e do 2º metatarso de 2 mm ou mais).
 * - FO76: Foster SC, Foster RR. Lisfranc's tarsometatarsal fracture-dislocation. Radiology 1976;120:79-83 (a borda
 *   medial da base do 2º metatarso alinhada à borda medial do cuneiforme intermédio na AP).
 * - DA84: Dameron TB. Fractures and anatomical variations of the proximal portion of the fifth metatarsal. J Bone
 *   Joint Surg Am 1975;57:788-792; Lawrence SJ, Botte MJ. Jones' fractures and related fractures of the proximal
 *   fifth metatarsal. Foot Ankle 1993;14:358-365 (zonas 1, 2 e 3 pela articulação entre o 4º e o 5º).
 */
import { cruz, norma, ponto, sub, type Vec } from './geometria'
import { degrauEGap, type Eixo, type PxMm } from './radioDistal'
import { degrauArticularMm } from './tornozelo'
import { anguloEntreFragmentos } from './maoFraturas'
import { ADTA, LDTA, REFERENCIAS_DEFORMIDADE } from './deformidade'

export { degrauEGap, degrauArticularMm, anguloEntreFragmentos, LDTA, ADTA }
export type { Eixo, PxMm }

const NAO_NUM = Number.NaN

/** Referências citadas (a conferir com o Tales). */
export const REFERENCIAS_PE_TRAUMA = {
  degrauPilaoMm: { valor: null, fonte: 'Rockwood e Green, cap. 64, arquivo p. 3269. Evitar qualquer degrau, sobretudo na periferia.', revisado: false },
  LDTA: REFERENCIAS_DEFORMIDADE.LDTA,
  ADTA: REFERENCIAS_DEFORMIDADE.ADTA,
  desvioColoTalusMm: { valor: 2, fonte: 'Sangeorzan et al., 1992. Ensaio em cadáveres com 2 mm de desvio. O efeito depende da direção e não define conduta.', revisado: false },
  diastaseLisfrancMm: { valor: 2, fonte: 'Seow et al., 2023, tabela 3 e conclusão. Compare os dois pés. O valor isolado não define instabilidade.', revisado: false },
  alinhamentoSegundoMm: { valor: 0, fonte: 'Foster e Foster 1976 (borda medial da base do 2º alinhada à do cuneiforme intermédio)', revisado: false },
  desvioQuintoMm: { valor: 2, fonte: 'Rockwood e Green (base do 5º: desvio acima de 2 mm, ou degrau na articulação com o cuboide)', revisado: false },
} as const

/**
 * Diástase de Lisfranc: distância entre a borda lateral da base do 1º metatarso (ou do cuneiforme medial) e a borda
 * medial da base do 2º, medida perpendicular ao eixo do 2º metatarso (fica na mesma altura mesmo com o ponto mais
 * distal num dos dois). Sem eixo válido, a distância direta.
 */
export function diastaseLisfranc(bordaLateralPrimeiro: Vec, bordaMedialSegundo: Vec, eixoSegundo: Eixo, mmPx: number): PxMm {
  const d = sub(bordaMedialSegundo, bordaLateralPrimeiro)
  const e = sub(eixoSegundo.dist, eixoSegundo.prox)
  const n = norma(e)
  const px = n > 0 ? Math.abs(cruz({ x: e.x / n, y: e.y / n }, d)) : norma(d)
  return { px, mm: px * mmPx }
}

/**
 * Alinhamento da borda medial do 2º metatarso com a do cuneiforme intermédio (Foster e Foster): distância com sinal
 * perpendicular ao eixo do 2º. Positivo: a base do 2º está para o lado de `lateral` (desvio lateral, o da lesão).
 */
export function alinhamentoSegundoMetatarso(bordaMedialSegundo: Vec, bordaMedialCuneiforme: Vec, eixoSegundo: Eixo, lateral: Vec, mmPx: number): PxMm {
  const e = sub(eixoSegundo.dist, eixoSegundo.prox)
  const n = norma(e)
  if (!(n > 0)) return { px: NAO_NUM, mm: NAO_NUM }
  const u = { x: e.x / n, y: e.y / n }
  const perp = { x: -u.y, y: u.x }
  const s = Math.sign(ponto(sub(lateral, bordaMedialCuneiforme), perp)) || 1
  const px = s * ponto(sub(bordaMedialSegundo, bordaMedialCuneiforme), perp)
  return { px, mm: px * mmPx }
}

/**
 * Base do 5º metatarso: onde cai o traço ao longo do eixo do 5º, contado a partir da articulação entre o 4º e o 5º
 * (positivo: distal a ela). Ajuda das zonas (Lawrence e Botte): proximal à articulação = zona 1; na altura dela =
 * zona 2; distal = zona 3. A pessoa escolhe a zona; aqui só a distância.
 */
export function tracoQuintoMetatarso(eixoQuinto: Eixo, articulacao45: Vec, traco: Vec, mmPx: number): PxMm {
  const e = sub(eixoQuinto.dist, eixoQuinto.prox)
  const n = norma(e)
  if (!(n > 0)) return { px: NAO_NUM, mm: NAO_NUM }
  const px = ponto(sub(traco, articulacao45), { x: e.x / n, y: e.y / n })
  return { px, mm: px * mmPx }
}

/**
 * Encurtamento pela referência íntegra: diferença, ao longo de um eixo, entre a distância de um marco fixo
 * (ex.: ponta da fíbula íntegra) ao osso fraturado e a mesma distância no outro lado (ou antes da fratura). Aqui, a
 * distância com sinal de `alvo` a `referencia` ao longo do eixo (positivo: alvo mais distal).
 */
export function distanciaAoLongo(eixo: Eixo, referencia: Vec, alvo: Vec, mmPx: number): PxMm {
  const e = sub(eixo.dist, eixo.prox)
  const n = norma(e)
  if (!(n > 0)) return { px: NAO_NUM, mm: NAO_NUM }
  const px = ponto(sub(alvo, referencia), { x: e.x / n, y: e.y / n })
  return { px, mm: px * mmPx }
}
