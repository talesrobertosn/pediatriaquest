/**
 * Números dos emblemas dos Vídeos (01/12/2026). Os emblemas ficam em src/estado/conquistas.ts (famílias "vid…" e a
 * secreta da pipoca da madrugada). Aqui só se lê o progresso já guardado (deste aparelho e da conta): os capítulos
 * vistos (assistidos até 90%, nunca pulando) e os vídeos com todos os capítulos prontos vistos. O número de capítulos
 * de cada vídeo vem do mapa leve dados/ligacoes.json, para as conquistas não baixarem o catálogo com as legendas.
 */
import ligacoes from './dados/ligacoes.json'
import type { MapaProgresso } from './progressoLeve'

export interface MetricasVideos {
  /** Capítulos vistos, somando todos os vídeos. */
  vidCapitulos: number
  /** Vídeos vistos do começo ao fim (todos os capítulos prontos). */
  vidCompletos: number
  /** Secreta: assistiu a um vídeo entre meia-noite e 5 da manhã. */
  vidCoruja: number
}
export const METRICAS_VIDEOS_VAZIAS: MetricasVideos = { vidCapitulos: 0, vidCompletos: 0, vidCoruja: 0 }

const CAPITULOS = new Map((ligacoes.videos as Array<{ slug: string; capitulos?: number }>).map((v) => [v.slug, v.capitulos ?? 0]))

export function metricasVideos(mapa: MapaProgresso | null | undefined, capitulos: Map<string, number> = CAPITULOS): MetricasVideos {
  const m = { ...METRICAS_VIDEOS_VAZIAS }
  if (!mapa || typeof mapa !== 'object') return m
  for (const [slug, p] of Object.entries(mapa)) {
    if (!p || !Array.isArray(p.vistos)) continue
    m.vidCapitulos += p.vistos.length
    const total = capitulos.get(slug) ?? 0
    if (total > 0 && p.vistos.length >= total) m.vidCompletos++
    if (p.vistos.length && p.em && new Date(p.em).getHours() < 5) m.vidCoruja = 1
  }
  return m
}
