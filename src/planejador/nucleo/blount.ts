/**
 * Tíbia vara da criança (Blount) no AP dos joelhos: ângulo metafisodiafisário de Drennan. Função pura; pontos em px da
 * imagem; entrada degenerada devolve NaN.
 *
 * Fontes (ver docs/planejador/literatura/blount.md, nenhum valor define conduta):
 * - DR82: Levine AM, Drennan JC. Physiological bowing and tibia vara: the metaphyseal-diaphyseal angle in the
 *   measurement of bowleg deformities. J Bone Joint Surg Am 1982;64:1158-1163 (acima de 11° na série original).
 * - FE93: Feldman MD, Schoenecker PL. Use of the metaphyseal-diaphyseal angle in the evaluation of bowed legs. J Bone
 *   Joint Surg Am 1993;75:1602-1609 (até 9° na faixa inferior, 16° ou mais na superior, entre os dois, zona
 *   incerta).
 */
import { anguloEntre, norma, sub, type Vec } from './geometria'

const NAO_NUM = Number.NaN

export const REFERENCIAS_BLOUNT = {
  drennanGraus: { corte: 11, fonte: 'Levine e Drennan 1982 (acima de 11° na série original)', revisado: false },
  drennanZona: { fisiologico: 9, blount: 16, fonte: 'Feldman e Schoenecker 1993 (p. 1602, incerteza acima de 9° e abaixo de 16°)', revisado: false },
} as const

/**
 * Ângulo metafisodiafisário de Drennan: entre a reta pelos dois bicos da metáfise proximal da tíbia (medial e lateral)
 * e a perpendicular ao eixo da diáfise da tíbia. 0 a 90. NaN se uma das retas é nula.
 */
export function anguloDrennan(bicoMedial: Vec, bicoLateral: Vec, eixoA: Vec, eixoB: Vec): number {
  const m = sub(bicoLateral, bicoMedial)
  const e = sub(eixoB, eixoA)
  if (!(norma(m) > 0) || !(norma(e) > 0)) return NAO_NUM
  const perp = { x: -e.y, y: e.x }
  const g = anguloEntre(m, perp)
  return g > 90 ? 180 - g : g
}

/** Projeção medial no sentido distal. Um desvio oposto não deve receber a faixa de varo. */
export function drennanEmVaro(medial: Vec, lateral: Vec, proximal: Vec, distal: Vec): number {
  const m = sub(medial, lateral)
  const e = sub(distal, proximal)
  if (m.x * e.x + m.y * e.y < 0) return NAO_NUM
  return anguloDrennan(medial, lateral, proximal, distal)
}
