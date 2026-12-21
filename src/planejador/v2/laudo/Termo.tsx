/**
 * Termo do glossário (docs/planejador/conteudo/termos/termos.json): sublinhado pontilhado discreto; passar o mouse,
 * focar ou tocar abre a explicação curta. `ComTermos` liga sozinho, num texto, as siglas e os epônimos conhecidos
 * (a primeira vez de cada um), sem poluir: siglas sempre; nomes comuns só os da lista da ferramenta.
 */
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { TERMOS } from './glossario'

export function TermoG({ id, children }: { id: string; children?: ReactNode }) {
  const t = TERMOS[id]
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const [fixo, setFixo] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  const abrir = () => { const r = ref.current?.getBoundingClientRect(); if (r) setPos({ x: Math.max(8, Math.min(window.innerWidth - 290, r.left - 8)), y: r.bottom + 6 }) }
  const fechar = () => { setPos(null); setFixo(false) }
  useEffect(() => {
    if (!pos) return
    const fora = (e: Event) => { if (!ref.current?.contains(e.target as Node)) fechar() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar() }
    addEventListener('pointerdown', fora); addEventListener('scroll', fechar, true); addEventListener('keydown', esc)
    return () => { removeEventListener('pointerdown', fora); removeEventListener('scroll', fechar, true); removeEventListener('keydown', esc) }
  }, [pos])
  if (!t) return <>{children}</>
  const alto = pos && pos.y > window.innerHeight - 200
  return <>
    <button ref={ref} type="button" className="v-termo l-termo" aria-expanded={!!pos} aria-label={`${children ? String(children) : t.nome}: o que é`}
      onMouseEnter={() => { if (!fixo) abrir() }} onMouseLeave={() => { if (!fixo) setPos(null) }} onFocus={() => { if (!fixo) abrir() }} onBlur={() => { if (!fixo) setPos(null) }}
      onClick={(e) => { e.stopPropagation(); if (pos && fixo) fechar(); else { abrir(); setFixo(true) } }}>{children ?? t.nome}</button>
    {pos && <span className="v-balao l-balao" role="tooltip" style={alto ? { left: pos.x, bottom: window.innerHeight - pos.y + 30 } : { left: pos.x, top: pos.y }}>
      <b>{t.nome}</b>{t.explicacao}{t.comoMedir && <em>Como medir: {t.comoMedir}</em>}</span>}
  </>
}

/** formas de escrever cada termo: o nome antes do parêntese e a sigla entre parênteses ("HVA (ângulo do hálux valgo)") */
interface Forma { forma: string; id: string; sigla: boolean }
const FORMAS: Forma[] = Object.entries(TERMOS).flatMap(([id, t]) => {
  const fora = t.nome.replace(/\s*\(.*\)\s*$/, '').trim(), dentro = t.nome.match(/\(([^)]+)\)/)?.[1]?.trim()
  return [fora, dentro].filter((x): x is string => !!x && x.length >= 2 && x.length <= 34)
    .map((forma) => ({ forma, id, sigla: /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9-]{2,7}$/.test(forma) }))
}).sort((a, b) => b.forma.length - a.forma.length)
const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function partirEmTermos(texto: string, ids: string[] = [], ja = new Set<string>()): (string | { t: string; id: string })[] {
  const lista = FORMAS.filter((f) => f.sigla || ids.includes(f.id))
  if (!lista.length || !texto) return [texto]
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(${lista.map((f) => escapar(f.forma)).join('|')})(?![\\p{L}\\p{N}])`, 'giu')
  const out: (string | { t: string; id: string })[] = []
  let i = 0
  for (const m of texto.matchAll(re)) {
    const f = lista.find((x) => (x.sigla ? x.forma === m[0] : x.forma.toLowerCase() === m[0].toLowerCase()))
    if (!f || ja.has(f.id)) continue
    ja.add(f.id)
    out.push(texto.slice(i, m.index), { t: m[0], id: f.id })
    i = m.index! + m[0].length
  }
  out.push(texto.slice(i))
  return out.filter((x) => x !== '')
}

/** texto com os termos ligados; `ja` (opcional) faz só a primeira aparição de cada termo virar link num bloco */
export function ComTermos({ texto, ids, ja }: { texto: string; ids?: string[]; ja?: Set<string> }) {
  const partes = partirEmTermos(texto, ids, ja ?? new Set())
  return <>{partes.map((p, i) => (typeof p === 'string' ? <Fragment key={i}>{p}</Fragment> : <TermoG key={i} id={p.id}>{p.t}</TermoG>))}</>
}
