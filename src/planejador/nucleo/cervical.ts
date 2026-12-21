/**
 * Coluna cervical no perfil: índice de Torg-Pavlov e intervalo atlantodental. Funções puras; pontos em px da imagem;
 * `mmPx` em mm por px (NaN sem calibração). Entrada degenerada devolve NaN.
 *
 * Fontes (todas a conferir; nenhum valor é conduta):
 * - PA87: Pavlov H, Torg JS, Robie B, Jahre C. Cervical spinal stenosis: determination with vertebral body ratio
 *   method. Radiology 1987;164:771-775 (canal ÷ corpo; abaixo de 0,80 sugere canal estreito). A razão não depende da
 *   ampliação.
 * - RW: Rockwood and Green's Fractures in Adults, 9ª ed., cap. coluna cervical alta (intervalo atlantodental até 3 mm
 *   no adulto; até 5 mm na criança).
 */
import { dist, norma, ponto, sub, type Vec } from './geometria'

const NAO_NUM = Number.NaN

export const REFERENCIAS_CERVICAL = {
  torgPavlov: { min: 0.8, fonte: 'Pavlov et al. 1987, p. 771 (método). Meyer et al. 1994, p. 158 (triagem em atletas, abaixo de 0,80)', revisado: false },
  intervaloAtlantodentalMm: { adulto: 3, adultoAlteradoAcima: 5, crianca: 5, fonte: 'Campbell, 15ª ed., p. 1880. No adulto, abaixo de 3 mm é habitual. De 3 a 5 mm, conferir. Acima de 5 mm é alterado', revisado: false },
} as const

/**
 * Índice de Torg-Pavlov no nível medido: largura sagital do canal (da face posterior do corpo à linha espinolaminar)
 * ÷ largura sagital do corpo (da face anterior à posterior), as duas no meio do corpo. As larguras são tomadas ao
 * longo da direção do corpo (anterior → posterior), então a linha espinolaminar pode estar um pouco acima ou abaixo.
 * NaN se o corpo tem largura nula.
 */
export function torgPavlov(corpoAnterior: Vec, corpoPosterior: Vec, espinolaminar: Vec): { razao: number; canalPx: number; corpoPx: number } {
  const c = sub(corpoPosterior, corpoAnterior)
  const corpo = norma(c)
  if (!(corpo > 0) || !Number.isFinite(corpo)) return { razao: NAO_NUM, canalPx: NAO_NUM, corpoPx: NAO_NUM }
  const canal = ponto(sub(espinolaminar, corpoPosterior), c) / corpo
  return { razao: canal / corpo, canalPx: canal, corpoPx: corpo }
}

/** Intervalo atlantodental: da face posterior do arco anterior do atlas à face anterior do dente. */
export function intervaloAtlantodental(arcoAnteriorPosterior: Vec, denteAnterior: Vec, mmPx: number): { px: number; mm: number } {
  const px = dist(arcoAnteriorPosterior, denteAnterior)
  return { px, mm: px * mmPx }
}
