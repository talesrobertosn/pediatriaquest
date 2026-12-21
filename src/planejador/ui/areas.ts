/**
 * Uma área de trabalho por imagem (caso de exemplo, fantoma sintético ou radiografia aberta).
 * Trocar de imagem guarda a área atual e abre a da nova imagem (a guardada, se houver, ou uma nova):
 * planos, marcos, implantes e escala de uma imagem nunca passam para outra, e nada se perde ao voltar.
 * Só na memória da aba: nada vai para o servidor.
 */
export interface Area<T> { chave: string; nome: string; estado: T }

export class Areas<T> {
  private guardadas = new Map<string, Area<T>>()
  atual: { chave: string; nome: string } | null = null

  /**
   * Troca para `chave`. `estadoAtual` é o estado da área que está aberta (guardado antes da troca);
   * `criar` monta o estado de uma área nova. Devolve o estado a usar e se ele veio guardado.
   */
  trocar(chave: string, nome: string, estadoAtual: T | null, criar: () => T): { estado: T; restaurada: boolean } {
    if (this.atual && estadoAtual !== null) this.guardadas.set(this.atual.chave, { ...this.atual, estado: estadoAtual })
    const g = this.guardadas.get(chave)
    this.guardadas.delete(chave)
    this.atual = { chave, nome }
    return g ? { estado: g.estado, restaurada: true } : { estado: criar(), restaurada: false }
  }

  /** Nomes das outras áreas guardadas (para avisar que o trabalho nelas continua lá). */
  outras(): string[] { return [...this.guardadas.values()].map((a) => a.nome) }
}
