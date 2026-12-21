/**
 * Os vídeos que vêm, na ordem da fila de produção, num arquivo leve: o Início, a questão, o Treinar e o Cronograma
 * usam sem baixar os dados completos dos vídeos. Sem datas nem promessa de ritmo (Tales, 30/11/2026: "não promete um
 * vídeo novo toda segunda"; o 01 entra no YouTube como teste e os próximos vêm "em breve").
 */
import type { IdArea } from './catalogo'
import { FILA } from './fila'

/** A fila inteira, na ordem em que os vídeos devem sair (sem número: o número de cada vídeo vem do video.py dele). */
export const AGENDA: { fila: number; titulo: string; slug?: string; area: IdArea }[] = FILA.map((f) => ({
  fila: f.fila, titulo: f.titulo, slug: f.slug, area: f.area,
}))
