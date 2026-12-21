import { useState } from 'react'
import type { Vec } from '../../nucleo/geometria'

const deslocamento: Record<string, [number, number]> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
}

export function moverMira(p: Vec, tecla: string, salto: boolean, largura: number, altura: number): Vec {
  const [dx, dy] = deslocamento[tecla] ?? [0, 0]
  const passo = salto ? Math.max(10, Math.round(Math.max(largura, altura) / 40)) : 1
  return { x: Math.max(0, Math.min(largura - 1, p.x + dx * passo)), y: Math.max(0, Math.min(altura - 1, p.y + dy * passo)) }
}

/** A mira só existe por ação explícita e começa no centro da imagem, sem importar o ponto do exemplo. */
export function useMiraManual(id: string | undefined, largura: number, altura: number, colocar: (p: Vec) => void, inicio?: Vec) {
  const [mira, setMira] = useState<{ id: string; p: Vec } | null>(null)
  const p = mira && mira.id === id ? mira.p : null
  const botao = id && <button type="button" className="v-btn borda largo v-mira-manual"
    aria-pressed={!!p} onBlur={() => setMira(null)}
    onClick={() => {
      if (p) { colocar(p); setMira(null) }
      else setMira({ id, p: inicio ?? { x: Math.floor(largura / 2), y: Math.floor(altura / 2) } })
    }}
    onKeyDown={ev => {
      if (ev.repeat && (ev.key === 'Enter' || ev.key === ' ')) ev.preventDefault()
      if (!p || ev.altKey || ev.ctrlKey || ev.metaKey) return
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); setMira(null) }
      if (ev.key in deslocamento) {
        ev.preventDefault()
        ev.stopPropagation()
        setMira({ id, p: moverMira(p, ev.key, ev.shiftKey, largura, altura) })
      }
    }}>
    {p ? <span aria-live="polite">Setas para mover · Shift acelera · Esc cancela<br />Enter confirma em {p.x}, {p.y} px</span> : 'Posicionar com o teclado'}
  </button>
  const desenhar = (k: number) => p && <g transform={`translate(${p.x} ${p.y}) scale(${k})`} pointerEvents="none" aria-hidden="true">
    {[['#102329', 4], ['#fff', 2]].map(([cor, esp]) =>
      <path key={cor} d="M-18 0H-3 M3 0H18 M0 -18V-3 M0 3V18 M12 0A12 12 0 1 1-12 0A12 12 0 1 1 12 0" fill="none" stroke={String(cor)} strokeWidth={esp} />)}
  </g>
  return { botao, desenhar, ponto: p }
}
