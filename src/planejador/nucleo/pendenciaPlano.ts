/**
 * Pendência de conferência dos pontos de um plano reaberto sem verificar a imagem. Fica guardada na
 * sessão com a mesma chave dos marcos (useArraste), então trocar de imagem e voltar, recolher o painel
 * ou remontar o módulo não a apaga. Testado em planejador/testes/pendenciaPlano.test.ts.
 */
export const TEXTO_PENDENCIA = 'PONTOS PENDENTES DE CONFERÊNCIA: o plano foi reaberto sem verificar se a radiografia é a mesma. Os marcos podem não corresponder a esta imagem e as medidas não foram conferidas.'

type Armazem = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const chave = (c: string) => `oq-sp:pendente:${c}`

export function lerPendencia(s: Armazem | null, c: string): boolean {
  try { return s?.getItem(chave(c)) === '1' } catch { return false }
}
export function gravarPendencia(s: Armazem | null, c: string, pendente: boolean): void {
  try { if (pendente) s?.setItem(chave(c), '1'); else s?.removeItem(chave(c)) } catch { /* sem armazenamento: fica só na memória */ }
}

/** Dados de exportação com a pendência explícita: no rodapé do PNG, no topo do relatório e nos alertas. */
export function comPendencia<D extends { avisos: string[]; pendencia?: string }>(d: D, pendente: boolean): D {
  if (!pendente) return d
  return { ...d, pendencia: TEXTO_PENDENCIA, avisos: [TEXTO_PENDENCIA, ...d.avisos.filter((a) => a !== TEXTO_PENDENCIA)] }
}
