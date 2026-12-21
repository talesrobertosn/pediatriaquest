import { useEffect, useState } from 'react'
/**
 * Planejamentos guardados NESTE aparelho (localStorage): nada vai para servidor e nenhuma imagem é guardada.
 *
 * Os módulos já guardam o que a pessoa mexe na sessão do navegador (chaves "oq-sp-…": marcos, escala, planos A/B/C,
 * valores). Um planejamento salvo é uma cópia dessas chaves com o endereço da tela; reabrir devolve as chaves à
 * sessão e abre o endereço, e cada módulo lê o seu estado como sempre leu. A radiografia do próprio usuário nunca
 * é salva (a tela não oferece salvar quando ela está aberta).
 */
export const PREFIXO = 'oq-sp-'
const CHAVE_LISTA = 'oq-planejador-salvos'
const CHAVE_ULTIMO = 'oq-planejador-ultimo'
export const MAX_SALVOS = 8

export interface Salvo {
  id: string
  /** endereço da tela, sem o "#" (ex.: "/radio-distal?caso=x") */
  hash: string
  titulo: string
  area: string
  miniatura?: string
  /** milissegundos desde 1970 */
  em: number
  dados: Record<string, string>
}

/** Fotografia das chaves do planejador na sessão. */
export function fotografarSessao(s: Pick<Storage, 'length' | 'key' | 'getItem'> = sessionStorage): Record<string, string> {
  const r: Record<string, string> = {}
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i)
    if (k && k.startsWith(PREFIXO)) { const v = s.getItem(k); if (v !== null) r[k] = v }
  }
  return r
}

/** Devolve uma fotografia à sessão: as chaves do planejador que não estão nela saem (o estado fica igual ao salvo). */
export function restaurarSessao(dados: Record<string, string>, s: Storage = sessionStorage) {
  const sair: string[] = []
  for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k && k.startsWith(PREFIXO) && !(k in dados)) sair.push(k) }
  sair.forEach((k) => s.removeItem(k))
  for (const [k, v] of Object.entries(dados)) if (k.startsWith(PREFIXO)) s.setItem(k, v)
}

const ler = <T,>(chave: string, ok: (v: unknown) => v is T): T | null => {
  try { const v = JSON.parse(localStorage.getItem(chave) ?? 'null'); return ok(v) ? v : null } catch { return null }
}
const eSalvo = (v: unknown): v is Salvo => !!v && typeof v === 'object' && typeof (v as Salvo).hash === 'string' && typeof (v as Salvo).titulo === 'string' && typeof (v as Salvo).em === 'number' && !!(v as Salvo).dados && typeof (v as Salvo).dados === 'object'
const eLista = (v: unknown): v is Salvo[] => Array.isArray(v) && v.every(eSalvo)

export const listarSalvos = (): Salvo[] => ler(CHAVE_LISTA, eLista) ?? []
export const lerUltimo = (): Salvo | null => ler(CHAVE_ULTIMO, eSalvo)

/** Guarda (ou troca) o "último planejamento" automático. Devolve false se o aparelho não deixou guardar. */
export function guardarUltimo(s: Omit<Salvo, 'id'>): boolean {
  try { localStorage.setItem(CHAVE_ULTIMO, JSON.stringify({ ...s, id: 'ultimo' })); return true } catch { return false }
}

/** Salva um planejamento com nome; a lista guarda os MAX_SALVOS mais recentes. */
export function salvar(s: Omit<Salvo, 'id'>): Salvo | null {
  const novo: Salvo = { ...s, id: `${s.em.toString(36)}-${Math.random().toString(36).slice(2, 7)}` }
  try { localStorage.setItem(CHAVE_LISTA, JSON.stringify([novo, ...listarSalvos()].slice(0, MAX_SALVOS))); return novo } catch { return null }
}

export function apagarSalvo(id: string) {
  try {
    if (id === 'ultimo') localStorage.removeItem(CHAVE_ULTIMO)
    else localStorage.setItem(CHAVE_LISTA, JSON.stringify(listarSalvos().filter((s) => s.id !== id)))
  } catch { /* sem armazenamento */ }
}

/** Reabre: devolve o estado à sessão e vai para a tela. */
export function reabrir(s: Salvo): boolean {
  try {
    const antes = fotografarSessao()
    try { restaurarSessao(s.dados) } catch {
      restaurarSessao(antes)
      return false
    }
    location.hash = `#${s.hash}`
    return true
  } catch { return false }
}

/** "14/12 às 09:05" */
export const quando = (ms: number) => {
  const d = new Date(ms), p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} às ${p(d.getHours())}:${p(d.getMinutes())}`
}

/**
 * Estado guardado na sessão como os marcos (chave "oq-sp-…"), para entrar no planejamento salvo: escolhas do
 * implante, opções do passo. Sem chave (radiografia do usuário), fica só na memória.
 */
export function useEstadoSessao<T>(chave: string | undefined, inicial: T): [T, (n: T | ((v: T) => T)) => void] {
  const [v, setV] = useState<T>(() => {
    if (!chave) return inicial
    try { const s = sessionStorage.getItem(PREFIXO + chave); return s === null ? inicial : { ...inicial, ...JSON.parse(s) } as T } catch { return inicial }
  })
  useEffect(() => { if (chave) try { sessionStorage.setItem(PREFIXO + chave, JSON.stringify(v)) } catch { /* sem sessão */ } }, [chave, v])
  return [v, setV]
}
