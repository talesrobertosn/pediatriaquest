/**
 * Ordem dos cartões do painel (Tales, 15/12/2026): primeiro o que decide a conduta e o implante, depois o secundário,
 * por último escala e informação. O módulo pode fixar `prioridade` (1, 2 ou 3) no cartão; sem ela, vale a regra abaixo.
 * A ordenação é estável: dentro da mesma prioridade, fica a ordem em que o módulo escreveu.
 */
export type Prioridade = 1 | 2 | 3
interface Minimo { rot: unknown; prioridade?: Prioridade; destaque?: boolean; tamanho?: unknown; atencao?: boolean; status?: string }

const INFORMACAO = /escala|calibra|ampliação|ampliacao|régua|regua|marcador|sem fonte/i

export function prioridadeDoCartao(m: Minimo): Prioridade {
  if (m.prioridade) return m.prioridade
  if (typeof m.rot === 'string' && INFORMACAO.test(m.rot)) return 3
  if (m.destaque || m.tamanho || m.atencao || m.status === 'alterado') return 1
  return 2
}

export function ordenarPorPrioridade<T extends Minimo>(itens: T[]): T[] {
  return itens.map((m, i) => ({ m, i, p: prioridadeDoCartao(m) })).sort((a, b) => a.p - b.p || a.i - b.i).map((x) => x.m)
}
