import type { Vec } from '../../nucleo/geometria'

export interface SugestaoRevisavel { id: string; p: Vec | null }

/** Confirmações são uma prévia: pular ou descartar nunca escreve no plano. */
export function confirmarMarco(confirmados: string[], id: string, aceitar: boolean): string[] {
  return aceitar ? [...confirmados.filter((x) => x !== id), id] : confirmados.filter((x) => x !== id)
}

/** Produz um único commit, limitado aos marcos explicitamente escolhidos. */
export function aplicarConfirmados(atual: Record<string, Vec>, sugestoes: SugestaoRevisavel[], confirmados: string[]): Record<string, Vec> {
  const novos = { ...atual }
  for (const m of sugestoes) {
    if (confirmados.includes(m.id) && m.p && Number.isFinite(m.p.x) && Number.isFinite(m.p.y)) novos[m.id] = { ...m.p }
  }
  return novos
}

/** Cada aplicação cria um objeto novo, mantido pelo histórico até a próxima edição. */
export const aplicacaoAtual = (aplicado: Record<string, Vec> | undefined, atual: Record<string, Vec>) => aplicado === atual
