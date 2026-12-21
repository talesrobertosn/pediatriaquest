/**
 * Memória do Estúdio de implantes SÓ nesta página (variáveis do módulo): trocar de aba ou sair para
 * outra tela e voltar não perde o trabalho; recarregar a página zera tudo. Nada vai para localStorage,
 * sessionStorage ou servidor: nem o PDF, nem a tabela lida, nem o modelo 3D.
 */
import { useCallback, useState } from 'react'

const memoria = new Map<string, unknown>()

export function useMemoria<T>(chave: string, inicial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => (memoria.has(chave) ? (memoria.get(chave) as T) : inicial))
  const definir = useCallback((n: T) => { memoria.set(chave, n); setV(n) }, [chave])
  return [v, definir]
}

interface Pilha<T> { passado: T[]; atual: T; futuro: T[] }
const LIMITE = 60

/** Histórico com desfazer e refazer, guardado na memória da página. */
export function useHistorico<T>(chave: string, inicial: T) {
  const [h, setH] = useMemoria<Pilha<T>>(chave, { passado: [], atual: inicial, futuro: [] })
  /** `registrar` = vira um passo do Desfazer; falso = só atualiza (digitação, com `marcar` antes) */
  const definir = (atual: T, registrar = true) => setH(registrar ? { passado: [...h.passado, h.atual].slice(-LIMITE), atual, futuro: [] } : { ...h, atual })
  const marcar = () => setH({ passado: [...h.passado, h.atual].slice(-LIMITE), atual: h.atual, futuro: [] })
  const desfazer = () => { if (!h.passado.length) return; setH({ passado: h.passado.slice(0, -1), atual: h.passado[h.passado.length - 1], futuro: [h.atual, ...h.futuro] }) }
  const refazer = () => { if (!h.futuro.length) return; setH({ passado: [...h.passado, h.atual], atual: h.futuro[0], futuro: h.futuro.slice(1) }) }
  return { atual: h.atual, definir, marcar, desfazer, refazer, podeDesfazer: h.passado.length > 0, podeRefazer: h.futuro.length > 0 }
}

/** Ctrl/Cmd+Z e Ctrl/Cmd+Shift+Z (ou Ctrl+Y) fora de campos de texto. */
export function teclaDesfazer(e: KeyboardEvent, h: { desfazer: () => void; refazer: () => void }): void {
  const alvo = e.target as HTMLElement | null
  if (alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.tagName === 'SELECT' || alvo.isContentEditable)) return
  if (!(e.ctrlKey || e.metaKey)) return
  const k = e.key.toLowerCase()
  if (k === 'z' && !e.shiftKey) { e.preventDefault(); h.desfazer() }
  else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); h.refazer() }
}
