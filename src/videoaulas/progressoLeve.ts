/**
 * A parte leve do progresso nos vídeos (sem o catálogo com as legendas): os tipos, a chave deste aparelho e a junção
 * com o que veio da conta. Usada pelas conquistas e pela página de vídeos (videoaulas/progresso.ts reexporta tudo).
 */
export { CHAVE_VIDEOS, type DadosVideos } from './avisos'
import type { DadosVideos } from './avisos'

/** Gravada a cada 5 s com o vídeo tocando, só neste aparelho (a conta recebe em videoaulas/progresso.ts). */
export const CHAVE_PROGRESSO_LOCAL = 'videoaulas:progresso'

export interface ProgressoAula {
  /** Último ponto assistido, em segundos. */
  t: number
  /** Capítulos assistidos até o fim (números). */
  vistos: number[]
  /** Quando foi assistida pela última vez (ms). */
  em: number
}
export type MapaProgresso = Record<string, ProgressoAula>

export const PROGRESSO_VAZIO: ProgressoAula = { t: 0, vistos: [], em: 0 }

export const ehProgresso = (v: unknown): v is ProgressoAula =>
  !!v && typeof v === 'object' && typeof (v as ProgressoAula).t === 'number' && Array.isArray((v as ProgressoAula).vistos) && typeof (v as ProgressoAula).em === 'number'

/** O mais recente dos dois, com os capítulos vistos de ambos (um capítulo visto nunca "desvê"). */
export function juntarProgresso(a?: ProgressoAula, b?: ProgressoAula): ProgressoAula | undefined {
  if (!a) return b
  if (!b) return a
  const [novo, velho] = b.em > a.em ? [b, a] : [a, b]
  const vistos = [...new Set([...novo.vistos, ...velho.vistos])].sort((x, y) => x - y)
  return { ...novo, vistos }
}

/** Progresso da conta (`p.<slug>` da chave sincronizada) junto com o deste aparelho. */
export function mapaJunto(local: MapaProgresso, conta: DadosVideos): MapaProgresso {
  const saida: MapaProgresso = { ...local }
  for (const [item, valor] of Object.entries(conta)) {
    if (!item.startsWith('p.') || !ehProgresso(valor)) continue
    const slug = item.slice(2)
    saida[slug] = juntarProgresso(saida[slug], valor)!
  }
  return saida
}

