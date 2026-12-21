/**
 * Acromioclavicular (luxação, "separação"): funções puras de medida na AP dos dois ombros (ou na Zanca), definidas
 * só pelos pontos marcados. A distância coracoclavicular e o aumento percentual vêm de nucleo/clavicula (reaproveitados,
 * sem recalcular); aqui ficam o desvio vertical em larguras da clavícula e a largura da articulação.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN sem calibração). Entrada degenerada
 * devolve NaN, nunca lança. "Para cima" não vem da tela: vem da própria clavícula (borda superior → inferior).
 *
 * Fontes (todas a conferir; nenhum valor é conduta):
 * - RG: Rockwood and Green's Fractures in Adults, cap. das lesões da acromioclavicular (distância coracoclavicular
 *   de 11 a 13 mm; aumento de 25 a 100% no tipo III e de 100 a 300% no tipo V; a classificação de Rockwood).
 * - BE73: Bearden JM, Hughston JC, Whatley GS. Acromioclavicular dislocation: method of treatment. J Sports Med
 *   1973;1:5-17 (aumento de 40 a 50% sobre o outro lado na ruptura completa dos coracoclaviculares).
 * - PE83: Petersson CJ, Redlund-Johnell I. Radiographic joint space in normal acromioclavicular joints. Acta Orthop
 *   Scand 1983;54:431-433 (espaço articular diminui com a idade; acima de 7 mm no homem e 6 mm na mulher, patológico).
 */
import { norma, ponto, sub, dist, type Vec } from './geometria'
import { aumentoPercentual, type PxMm } from './clavicula'

export { aumentoPercentual, distanciaCC } from './clavicula'
export type { PxMm }

const NAO_NUM = Number.NaN

/** Referências citadas (a conferir com o Tales). */
export const REFERENCIAS_AC = {
  distanciaCCMm: { faixa: [11, 13] as [number, number], fonte: 'Rockwood e Green (11 a 13 mm)', revisado: false },
  aumentoCompletoPct: { valor: 50, fonte: 'Bearden 1973 (40 a 50% sobre o outro lado: coracoclaviculares rotos)', revisado: false },
  aumentoTipo3Pct: { faixa: [25, 100] as [number, number], fonte: 'Rockwood e Green (tipo III: 25 a 100%)', revisado: false },
  aumentoTipo5Pct: { faixa: [100, 300] as [number, number], fonte: 'Rockwood e Green (tipo V: 100 a 300%)', revisado: false },
  larguraArticularMaxMm: { homem: 7, mulher: 6, fonte: 'Petersson e Redlund-Johnell 1983 (acima de 7 mm no homem, 6 mm na mulher)', revisado: false },
} as const

/**
 * Desvio vertical da clavícula na AC, medido na direção da própria largura da clavícula (da borda superior para a
 * inferior, marcadas perto da articulação): `larguras` = desvio ÷ largura (1 = uma largura inteira, o "100%" do
 * desvio). Positivo: a clavícula está acima do acrômio. Compara a borda superior da clavícula com a do acrômio (no
 * ombro normal ficam quase na mesma altura).
 */
export function desvioVerticalAC(
  claviculaSup: Vec,
  claviculaInf: Vec,
  acromioSup: Vec,
  mmPx: number,
): { px: number; mm: number; larguras: number } {
  const w = sub(claviculaInf, claviculaSup)
  const n = norma(w)
  if (!(n > 0) || !Number.isFinite(n)) return { px: NAO_NUM, mm: NAO_NUM, larguras: NAO_NUM }
  const u = { x: w.x / n, y: w.y / n }
  // u aponta para baixo (da borda superior para a inferior); a clavícula acima = acrômio mais "para baixo" que ela
  const px = ponto(sub(acromioSup, claviculaSup), u)
  return { px, mm: px * mmPx, larguras: px / n }
}

/** Largura (espaço) da articulação acromioclavicular: da ponta da clavícula à borda medial do acrômio. */
export function larguraArticularAC(pontaClavicula: Vec, bordaAcromio: Vec, mmPx: number): PxMm {
  const px = dist(pontaClavicula, bordaAcromio)
  return { px, mm: px * mmPx }
}

/** Faixa do aumento percentual da distância coracoclavicular, só para a ajuda visual (Rockwood; o app não classifica). */
export function faixaAumentoCC(aumentoPct: number): 'normal' | 'ate25' | '25a100' | '100a300' | 'acima300' | null {
  if (!Number.isFinite(aumentoPct)) return null
  if (aumentoPct < 0) return 'normal'
  if (aumentoPct < 25) return 'ate25'
  if (aumentoPct <= 100) return '25a100'
  if (aumentoPct <= 300) return '100a300'
  return 'acima300'
}

/** AP bilateral nivelada, conforme Velasquez Garcia et al., fig. 2.
 * Não some deslocamento horizontal à medida vertical. Pontos invertidos não dão uma medida válida. */
export function ccVertical(clav: Vec, coracoide: Vec, mmPx: number): PxMm {
  const altura = coracoide.y - clav.y
  const px = Number.isFinite(altura) && altura > 0 ? altura : NAO_NUM
  return { px, mm: Number.isFinite(mmPx) && mmPx > 0 ? px * mmPx : NAO_NUM }
}


export function comparacaoCC(
  lesClav: Vec, lesCoracoide: Vec, sadClav: Vec, sadCoracoide: Vec, mmPx: number,
): { lesado: PxMm; sadio: PxMm; aumentoPct: number; razao: number } {
  const lesado = ccVertical(lesClav, lesCoracoide, mmPx)
  const sadio = ccVertical(sadClav, sadCoracoide, mmPx)
  return { lesado, sadio, aumentoPct: aumentoPercentual(lesado.px, sadio.px), razao: sadio.px > 0 ? lesado.px / sadio.px : NAO_NUM }
}
