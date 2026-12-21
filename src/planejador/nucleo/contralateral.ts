/**
 * Contralateral como SEGUNDA imagem (Tales, 15/12/2026): "dá para pedir raio X contralateral; planeja no lado quebrado?
 * acho que não". O osso são é medido numa radiografia própria, com calibração própria; os milímetros voltam ao plano.
 * Espelhar a imagem é só de exibição (comprimentos e larguras não mudam no espelho). Funções puras, sem tela.
 * Os limites abaixo só pegam valor impossível (erro de marcação ou de escala); não são referência clínica.
 */
import { dist, type Vec } from './geometria'
import { parafusoBicortical } from './autoFraturas'

export interface MarcosLadoSao {
  /** régua ou esfera da própria imagem: dois pontos e a distância real entre eles (mm) */
  calA: Vec; calB: Vec; calMm: number
  entrada: Vec; alvo: Vec
  /** as duas bordas internas da cortical no istmo (a largura do canal) */
  istmoA: Vec; istmoB: Vec
  /** opcional: as duas corticais externas no nível de cada furo de bloqueio (1º = junto à entrada, 2º = junto à ponta, na ordem do plano) */
  furo1A?: Vec; furo1B?: Vec; furo2A?: Vec; furo2B?: Vec
}

export interface MedidasLadoSao {
  mmPorPx: number
  /** comprimento entrada-alvo do lado são (mm) */
  entradaAlvoMm: number
  /** canal no istmo do lado são (mm) */
  istmoMm: number
  /** largura do osso em cada furo marcado (mm), na ordem 1º e 2º; vazio sem esses pontos */
  largurasMm: number[]
  /** comprimento do parafuso de bloqueio pela largura do lado são (a mesma regra do plano: largura + 2 mm, de 2 em 2) */
  bloqueiosMm: number[]
  avisos: string[]
}

/** Faixas só para acusar valor impossível (não é referência). */
export const LIMITES_LADO_SAO = { escalaMmPorPx: [0.05, 2.5], entradaAlvoMm: [100, 650], istmoMm: [3, 40] } as const

export function medirLadoSao(m: MarcosLadoSao): MedidasLadoSao | { erro: string } {
  const dCal = dist(m.calA, m.calB)
  if (!(m.calMm > 0) || !(dCal > 1)) return { erro: 'Calibre a segunda imagem: marque os dois extremos da régua ou da esfera e informe a medida real.' }
  const mmPorPx = m.calMm / dCal
  const [eMin, eMax] = LIMITES_LADO_SAO.escalaMmPorPx
  if (mmPorPx < eMin || mmPorPx > eMax) return { erro: `A escala dá ${mmPorPx.toFixed(3).replace('.', ',')} mm por pixel, fora do possível: confira os extremos da régua e a medida informada.` }
  const entradaAlvoMm = dist(m.entrada, m.alvo) * mmPorPx, istmoMm = dist(m.istmoA, m.istmoB) * mmPorPx
  const [cMin, cMax] = LIMITES_LADO_SAO.entradaAlvoMm, [iMin, iMax] = LIMITES_LADO_SAO.istmoMm
  if (entradaAlvoMm < cMin || entradaAlvoMm > cMax) return { erro: `Entrada-alvo de ${Math.round(entradaAlvoMm)} mm é impossível para um osso longo: confira a calibração e os dois pontos.` }
  if (istmoMm < iMin || istmoMm > iMax) return { erro: `Canal no istmo de ${istmoMm.toFixed(1).replace('.', ',')} mm é impossível: confira as duas bordas e a calibração.` }
  const largurasMm: number[] = []
  for (const [a, b] of [[m.furo1A, m.furo1B], [m.furo2A, m.furo2B]] as const) if (a && b) largurasMm.push(dist(a, b) * mmPorPx)
  if (largurasMm.some((w) => w < 5 || w > 80)) return { erro: 'Largura do osso no furo de bloqueio impossível: confira as duas corticais e a calibração.' }
  const avisos: string[] = []
  if (istmoMm >= entradaAlvoMm / 6) avisos.push('O canal parece largo demais para o comprimento: confira os pontos do istmo.')
  return { mmPorPx, entradaAlvoMm, istmoMm, largurasMm, bloqueiosMm: largurasMm.map((w) => parafusoBicortical(w)), avisos }
}

export interface MarcosLarguras {
  calA: Vec; calB: Vec; calMm: number
  /** em cada nível (furo da placa): as duas corticais externas do osso são */
  niveis: [Vec, Vec][]
}

/** Outro lado para placas (úmero, antebraço): a largura do osso são em cada furo dá o comprimento do parafuso bicortical. */
export function medirLargurasSao(m: MarcosLarguras): { mmPorPx: number; largurasMm: number[]; parafusosMm: number[] } | { erro: string } {
  const dCal = dist(m.calA, m.calB)
  if (!(m.calMm > 0) || !(dCal > 1)) return { erro: 'Calibre a segunda imagem: marque os dois extremos da régua ou da esfera e informe a medida real.' }
  const mmPorPx = m.calMm / dCal
  const [eMin, eMax] = LIMITES_LADO_SAO.escalaMmPorPx
  if (mmPorPx < eMin || mmPorPx > eMax) return { erro: `A escala dá ${mmPorPx.toFixed(3).replace('.', ',')} mm por pixel, fora do possível: confira os extremos da régua e a medida informada.` }
  const largurasMm = m.niveis.map(([a, b]) => dist(a, b) * mmPorPx)
  if (largurasMm.some((w) => w < 5 || w > 80)) return { erro: 'Largura do osso impossível num dos níveis: confira as duas corticais e a calibração.' }
  return { mmPorPx, largurasMm, parafusosMm: largurasMm.map((w) => parafusoBicortical(w)) }
}
