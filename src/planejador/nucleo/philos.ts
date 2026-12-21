/** DePuy Synthes, conjunto L182.660S, TV-SPEC-04070 v4.0, 18/04/2024, p. 1.
 * As posições da lista são as do conjunto, e não tamanhos selecionados pelo índice do vetor. */
import { dist, esc, soma, sub, unit, type Vec } from './geometria'

export const PDF_PHILOS = 'https://www.jnjmedtech.com/system/files/pdf/L182.660S%20Philos%20Verbrauchsmaterial%20Steril.pdf'
export const FONTE_PHILOS = 'DePuy Synthes, L182.660S, versão 4.0, p. 1'
// L182.660S v4.0, pp. 1–3, itens 30–53 (10–56 mm) e 10–11 (58 e 60 mm).
// Lista do conjunto. A compatibilidade individual precisa de conferência.
export const STARDRIVE_35 = Array.from({ length: 26 }, (_, i) => 10 + i * 2)

const itens = [
  [901, 3, 90], [903, 5, 114],
  [919, 6, 160], [921, 8, 196], [923, 10, 232], [925, 12, 268],
] as const
export const PHILOS = itens.map(([id, furos, comprimento]) => ({
  id, furos, comprimento, fabricante: 'DePuy Synthes', codigo: '441.' + id + 'S',
  linha: id === 901 || id === 903 ? 'PHILOS 3,5' : 'PHILOS Long 3,5',
  tamanho: furos + ' furos · ' + comprimento + ' mm',
}))
export type PlacaPhilos = typeof PHILOS[number]
export const GENERICA = { id: 0, fabricante: 'Genérico', linha: 'Forma aproximada', tamanho: 'Simulação de parafusos' }
export const PLACAS_UMERO = [...PHILOS, GENERICA]
export const placaPhilos = (id: number) => PHILOS.find(p => p.id === id)

/** O segundo ponto só orienta o eixo. A largura aparente da linha não representa espessura. */
export function fimPhilos(a: Vec, b: Vec, mmPx: number, placa: PlacaPhilos): Vec | null {
  if (!Number.isFinite(mmPx) || mmPx <= 0 || !(dist(a, b) > 0)) return null
  return soma(a, esc(unit(sub(b, a)), placa.comprimento / mmPx))
}
