/** Mesmo prazo da leitura de punho. A limpeza ocorre antes de liberar a próxima vista. */
export function esperarMotor<T>(
  sinal: AbortSignal | undefined,
  iniciar: (ok: (valor: T) => void, erro: (e: Error) => void) => void,
  limpar: (interrompido: boolean) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let encerrado = false
    const concluir = (fim: () => void, interrompido = false) => {
      if (encerrado) return
      encerrado = true
      clearTimeout(timer)
      sinal?.removeEventListener('abort', cancelar)
      try { limpar(interrompido) } finally { fim() }
    }
    const cancelar = () => concluir(() => reject(new DOMException('Leitura cancelada.', 'AbortError')), true)
    const timer = setTimeout(() => concluir(() => reject(new Error('A leitura demorou demais. Tente novamente ou marque manualmente.')), true), 30_000)
    if (sinal?.aborted) return cancelar()
    sinal?.addEventListener('abort', cancelar)
    const erro = (e: Error) => concluir(() => reject(e))
    try { iniciar(v => concluir(() => resolve(v)), erro) }
    catch (e) { erro(e instanceof Error ? e : new Error('Não consegui iniciar a leitura.')) }
  })
}

export const respostaInvalida = () => new Error('Resposta inválida do motor. Tente novamente ou marque manualmente.')
export const objeto = (r: unknown): r is Record<string, unknown> => !!r && typeof r === 'object' && !Array.isArray(r)
export const probabilidade = (v: unknown) => typeof v === 'number' && v >= 0 && v <= 1

/** Verifica o contrato de transporte sem substituir a validação anatômica do núcleo. */
export function marcosValidos(marcos: unknown, w: number, h: number, punho = false) {
  if (!Array.isArray(marcos)) return false
  const ids = new Set<string>()
  for (const m of marcos) {
    if (!objeto(m) || typeof m.id !== 'string' || !m.id || ids.has(m.id) || !probabilidade(m.confianca)) return false
    ids.add(m.id)
    if (m.motivo !== undefined && typeof m.motivo !== 'string') return false
    if (punho && (!probabilidade(m.prob) || typeof m.motivo !== 'string')) return false
    if (m.p === null) continue // abstenção explícita deste ponto
    if (!objeto(m.p)) return false
    const { x, y } = m.p
    if (typeof x !== 'number' || typeof y !== 'number' || !(x >= 0 && x < w && y >= 0 && y < h)) return false
  }
  return true
}
