import { ler } from '../estado/armazenamento'

/**
 * A parte leve dos dados de vídeo sincronizados (sem o catálogo, para o aviso de vídeo novo não baixar as legendas).
 * Chave `videos` (o nome é o do tipo em conta/modeloSync.ts): `p.<slug>` → progresso; `avisos` → { lista, em }.
 */
export const CHAVE_VIDEOS = 'videos'
export type DadosVideos = Record<string, unknown>
interface Avisos { lista: string[]; em: number }
/** Pedidos de aviso antigos (antes de 01/12/2026, só no aparelho): valem até o primeiro pedido novo. */
const CHAVE_AVISOS_ANTIGA = 'videoaulas:avisos'

/** Lista de avisos da chave sincronizada; sem ela ainda, os pedidos antigos deste aparelho. */
export function listaDeAvisos(dados: DadosVideos | null | undefined): string[] {
  const a = dados?.avisos as Avisos | undefined
  if (a && Array.isArray(a.lista)) return a.lista.filter((x): x is string => typeof x === 'string')
  const antiga = ler<string[]>(CHAVE_AVISOS_ANTIGA, [])
  return Array.isArray(antiga) ? antiga : []
}
