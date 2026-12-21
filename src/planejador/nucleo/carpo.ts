/**
 * Carpo no PA do punho: intervalo escafossemilunar e altura do carpo (Youm e a variante de Nattrass). Os ângulos do
 * perfil (escafossemilunar, radiossemilunar, capitatossemilunar) NÃO estão aqui: vêm de `escafoide.angulosCarpais`.
 * Funções puras; pontos em px da imagem; `mmPx` em mm por px (NaN sem calibração). Entrada degenerada devolve NaN.
 *
 * Fontes (todas a conferir; nenhum valor é conduta):
 * - RW: Rockwood and Green's Fractures in Adults, 9ª ed., cap. carpo (intervalo escafossemilunar acima de 3 mm
 *   suspeito; comparar com o outro lado).
 * - YO78: Youm Y, McMurtry RY, Flatt AE, Gillespie TE. Kinematics of the wrist. J Bone Joint Surg Am 1978;60:423-431
 *   (altura do carpo ÷ comprimento do 3º metacarpo = 0,54 ± 0,03).
 * - NA94: Nattrass GR, King GJ, McMurtry RY, Brant RF. An alternative method for determination of the carpal height
 *   ratio. J Bone Joint Surg Am 1994;76:88-94 (altura do carpo ÷ comprimento do capitato = 1,57 ± 0,05).
 */
import { dist, norma, ponto, sub, type Vec } from './geometria'

const NAO_NUM = Number.NaN

export const REFERENCIAS_CARPO = {
  intervaloSlMm: { max: 3, fonte: 'RW (acima de 3 mm suspeito; comparar com o outro lado)', revisado: false },
  youm: { media: 0.54, dp: 0.03, fonte: 'Youm 1978 (0,54 ± 0,03)', revisado: false },
  nattrass: { media: 1.57, dp: 0.05, fonte: 'Nattrass 1994 (1,57 ± 0,05)', revisado: false },
} as const

/** Intervalo escafossemilunar: distância entre as bordas do escafoide e do semilunar, no meio da articulação. */
export function intervaloEscafossemilunar(bordaEscafoide: Vec, bordaSemilunar: Vec, mmPx: number): { px: number; mm: number } {
  const px = dist(bordaEscafoide, bordaSemilunar)
  return { px, mm: px * mmPx }
}

/**
 * Altura do carpo (Youm): distância da base do 3º metacarpo à superfície articular distal do rádio, medida ao longo do
 * eixo do 3º metacarpo. Na PA, marque o capitato separadamente para a razão de Nattrass. `eixoA`→`eixoB` dá a direção. NaN se o eixo é nulo.
 */
export function alturaCarpo(baseTerceiroMetacarpo: Vec, superficieRadio: Vec, eixoA: Vec, eixoB: Vec): number {
  const e = sub(eixoB, eixoA)
  const n = norma(e)
  if (!(n > 0) || !Number.isFinite(n)) return NAO_NUM
  return Math.abs(ponto(sub(baseTerceiroMetacarpo, superficieRadio), e)) / n
}

/** Razão de altura do carpo: altura ÷ comprimento de referência (3º metacarpo: Youm; capitato: Nattrass). */
export function razaoAlturaCarpo(altura: number, comprimentoReferencia: number): number {
  if (!(comprimentoReferencia > 0) || !Number.isFinite(altura)) return NAO_NUM
  return altura / comprimentoReferencia
}
