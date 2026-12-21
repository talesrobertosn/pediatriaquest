/**
 * Valores de um módulo sem marcos (hexápode, 3D): números e opções guardados na sessão para não perder
 * o trabalho ao trocar de rota. Só aceita o que o módulo espera: mesmas chaves, números finitos dentro
 * dos limites e opções da lista; qualquer outra coisa volta ao exemplo. Nada de dado pessoal: só números
 * do modelo sintético e escolhas de lista. Testado em planejador/testes/valoresSessao.test.ts.
 */
export interface ValoresModulo { numeros: Record<string, number>; opcoes: Record<string, string> }
export interface LimitesValores { numeros: Record<string, [number, number]>; opcoes: Record<string, readonly string[]> }

const objeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const mesmas = (o: Record<string, unknown>, chaves: string[]) => { const k = Object.keys(o).sort(); const e = [...chaves].sort(); return k.length === e.length && k.every((x, i) => x === e[i]) }

/** o valor obedece aos limites (mesmas chaves, números finitos no intervalo, opções da lista) */
export function valoresValidos(v: unknown, l: LimitesValores): v is ValoresModulo {
  if (!objeto(v) || !mesmas(v, ['numeros', 'opcoes']) || !objeto(v.numeros) || !objeto(v.opcoes)) return false
  if (!mesmas(v.numeros, Object.keys(l.numeros)) || !mesmas(v.opcoes, Object.keys(l.opcoes))) return false
  for (const [k, [a, b]] of Object.entries(l.numeros)) { const n = v.numeros[k]; if (typeof n !== 'number' || !Number.isFinite(n) || n < a || n > b) return false }
  for (const [k, lista] of Object.entries(l.opcoes)) { const o = v.opcoes[k]; if (typeof o !== 'string' || !lista.includes(o)) return false }
  return true
}

/** lê da sessão; texto ausente, ilegível ou fora dos limites → exemplo */
export function lerValoresSessao(texto: string | null, inicial: ValoresModulo, l: LimitesValores): ValoresModulo {
  if (texto === null) return inicial
  try { const v = JSON.parse(texto) as unknown; return valoresValidos(v, l) ? v : inicial } catch { return inicial }
}

/** dois valores iguais (para não empilhar passos vazios no histórico) */
export const mesmosValores = (a: ValoresModulo, b: ValoresModulo) => JSON.stringify(a) === JSON.stringify(b)
