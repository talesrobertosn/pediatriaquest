/**
 * Prévia do "Planejar sozinho" com prazo de validade: guarda a assinatura dos dados que a geraram (pontos, escala e
 * opções). Se a pessoa volta a Marcar e move um ponto, recalibra ou muda uma opção, a prévia vence e não pode mais
 * ser aplicada; desfazer ou refazer depois disso não a traz de volta (precisa planejar de novo).
 */
import type { Vec } from '../nucleo/geometria'

export interface DadosPlano {
  p: Record<string, Vec>
  /** mm por px usado no plano */
  mmPx: number
  medido: boolean
  opcoes: Record<string, number>
  /** o resto do contexto que entra no plano (escolhas, outro lado) */
  extra?: unknown
}

const num = (v: number) => (Number.isFinite(v) ? v : String(v))

export function assinaturaPlano(d: DadosPlano): string {
  const pts = Object.keys(d.p).sort().map((k) => [k, num(d.p[k].x), num(d.p[k].y)])
  const opc = Object.keys(d.opcoes).sort().map((k) => [k, num(d.opcoes[k])])
  return JSON.stringify([pts, num(d.mmPx), d.medido ? 1 : 0, opc, d.extra ?? null])
}

/** A prévia guardada ainda vale para os dados de agora? */
export const previaVale = (guardada: string | null, atual: string) => guardada !== null && guardada === atual

/**
 * Próxima assinatura guardada: some ao vencer e não volta sozinha. `null` = sem prévia.
 * (O estado da tela segue esta regra: vencida, a prévia é descartada na hora.)
 */
export const seguirPrevia = (guardada: string | null, atual: string): string | null => (previaVale(guardada, atual) ? guardada : null)
