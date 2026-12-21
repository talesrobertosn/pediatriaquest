import type { ComentarioIA, Questao } from './tipos'

/**
 * Cofre de conteúdo (Tales, 11/12/2026). Com CONTEUDO_PROTEGIDO, questões, comentários, resumos e flashcards
 * vêm das funções entregar_* do Supabase (SQL 20261211120000_cofre_conteudo.sql), que contam quanto cada conta
 * (ou cada IP, sem conta) recebeu e param quem tenta baixar o acervo inteiro. Repetir o mesmo item não conta.
 *
 * Quando o servidor recusa, este módulo avisa a tela (evento EVENTO_RECUSA, mostrado por AvisoCofre) e lança
 * ErroCofre, para cada tela seguir com o que já tem.
 */

export type MotivoRecusa = 'limite_conteudo' | 'conta_necessaria' | 'conteudo_bloqueado' | 'lote_grande' | 'tipo_invalido' | 'nao_encontrado'
export interface Recusa { motivo: MotivoRecusa; liberaEm: string | null }

export const EVENTO_RECUSA = 'pq:cofre-recusa'

export class ErroCofre extends Error {
  constructor(readonly motivo: MotivoRecusa, readonly liberaEm: string | null) { super(`Conteúdo indisponível: ${motivo}`) }
}

export function esperaDoCofre(liberaEm: string | null | undefined): number | null {
  const espera = liberaEm ? Date.parse(liberaEm) - Date.now() : NaN
  return Number.isFinite(espera) && espera > 0 && espera < 2_147_483_000 ? espera : null
}

type Resposta<T> = T & { erro?: MotivoRecusa; libera_em?: string | null }

/** Lotes de até 100 (o servidor aceita 120 por pedido). */
export const LOTE_COFRE = 100

async function pedir<T>(funcao: string, corpo: Record<string, unknown>): Promise<T> {
  // Import sob demanda: quem só lê arquivos (cofre desligado, testes no Node) não carrega o cliente do Supabase.
  const { chamarRpcConteudo } = await import('../servicos/supabase')
  const r = await chamarRpcConteudo<Resposta<T>>(funcao, corpo)
  if (r && r.erro) {
    const recusa: Recusa = { motivo: r.erro, liberaEm: r.libera_em ?? null }
    if (recusa.motivo !== 'nao_encontrado' && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<Recusa>(EVENTO_RECUSA, { detail: recusa }))
    throw new ErroCofre(recusa.motivo, recusa.liberaEm)
  }
  return r
}

function emLotes(ids: string[]): string[][] {
  const lotes: string[][] = []
  for (let i = 0; i < ids.length; i += LOTE_COFRE) lotes.push(ids.slice(i, i + LOTE_COFRE))
  return lotes
}

/** Questões completas (com gabarito), na ordem que vierem; ids sem questão ficam de fora. */
export async function pedirQuestoes(ids: string[]): Promise<Questao[]> {
  const unicos = [...new Set(ids)]
  const lotes = await Promise.all(emLotes(unicos).map((lote) => pedir<{ itens: Questao[] }>('entregar_questoes', { p_ids: lote })))
  return lotes.flatMap((l) => l.itens ?? [])
}

export async function pedirComentarios(ids: string[]): Promise<Record<string, ComentarioIA>> {
  const unicos = [...new Set(ids)]
  const lotes = await Promise.all(emLotes(unicos).map((lote) => pedir<{ itens: Record<string, ComentarioIA> }>('entregar_comentarios', { p_ids: lote })))
  return Object.assign({}, ...lotes.map((l) => l.itens ?? {}))
}

/** Um resumo da Biblioteca: inteiro para quem assina; para os demais, a prévia já cortada no servidor (`previa`). */
export async function pedirCapitulo<C>(id: string): Promise<C | null> {
  try {
    return (await pedir<{ capitulo: C }>('entregar_capitulo', { p_id: id })).capitulo
  } catch (erro) {
    if (erro instanceof ErroCofre && erro.motivo === 'nao_encontrado') return null
    throw erro
  }
}

export async function pedirBaralho<B>(area: string): Promise<B | null> {
  try {
    return (await pedir<{ baralho: B }>('entregar_baralho', { p_area: area })).baralho
  } catch (erro) {
    if (erro instanceof ErroCofre && erro.motivo === 'nao_encontrado') return null
    throw erro
  }
}

export async function pedirResumao<R>(): Promise<R | null> {
  try {
    return (await pedir<{ resumao: R }>('entregar_resumao', {})).resumao
  } catch (erro) {
    if (erro instanceof ErroCofre && erro.motivo === 'nao_encontrado') return null
    throw erro
  }
}

/**
 * Junta pedidos de um item só que chegam quase juntos (vários comentários pré-carregados numa sessão) num
 * pedido único ao servidor.
 */
export function agrupador<T>(buscar: (ids: string[]) => Promise<Record<string, T>>, esperaMs = 25) {
  const cache = new Map<string, Promise<T | null>>()
  let fila = new Map<string, { ok: (v: T | null) => void; falha: (e: unknown) => void }[]>()
  let agendado: ReturnType<typeof setTimeout> | null = null
  const disparar = () => {
    agendado = null
    const atual = fila
    fila = new Map()
    const ids = [...atual.keys()]
    buscar(ids).then((achados) => {
      for (const [id, esperas] of atual) for (const e of esperas) e.ok(achados[id] ?? null)
    }, (erro) => {
      for (const [id, esperas] of atual) { cache.delete(id); for (const e of esperas) e.falha(erro) }
    })
  }
  const obter = (id: string): Promise<T | null> => {
    const pronto = cache.get(id)
    if (pronto) return pronto
    const p = new Promise<T | null>((ok, falha) => {
      fila.set(id, [...(fila.get(id) ?? []), { ok, falha }])
      if (fila.size >= LOTE_COFRE) { if (agendado) clearTimeout(agendado); disparar() }
      else agendado ??= setTimeout(disparar, esperaMs)
    })
    cache.set(id, p)
    return p
  }
  return { obter, esquecer: () => cache.clear() }
}
