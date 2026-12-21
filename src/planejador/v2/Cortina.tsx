import { useEffect, useRef } from 'react'

/**
 * Cortina deslizante sobre o visor: a mesma peça em todos os módulos (antes × depois, plano × pós-operatório real,
 * plano A × B). Só a alça e os nomes: cada visor recorta o próprio desenho em `pos` (0 a 1 da largura do visor),
 * o lado A à esquerda e o B à direita. Arrastar a alça, tocar em qualquer ponto da faixa ou usar as setas move a cortina.
 */
export function Cortina({ pos, aoMudar, rotA, rotB, fechar }: { pos: number; aoMudar: (p: number) => void; rotA: string; rotB: string; fechar?: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const arrasto = useRef(false)
  const mover = (x: number) => { const r = ref.current?.getBoundingClientRect(); if (r) aoMudar(Math.max(0.03, Math.min(0.97, (x - r.left) / r.width))) }
  useEffect(() => {
    if (!fechar) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar() }
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc)
  }, [fechar])
  const pct = `${(pos * 100).toFixed(2)}%`
  return (
    <div ref={ref} className="v-cortina" aria-hidden="false">
      <span className="v-cortina-rot a" style={{ right: `calc(100% - ${pct} + 28px)` }}>{rotA}</span>
      <span className="v-cortina-rot b" style={{ left: `calc(${pct} + 28px)` }}>{rotB}</span>
      <div className="v-cortina-faixa" style={{ left: pct }}
        onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); arrasto.current = true; e.currentTarget.setPointerCapture(e.pointerId); mover(e.clientX) }}
        onPointerMove={(e) => { if (arrasto.current) mover(e.clientX) }}
        onPointerUp={() => { arrasto.current = false }} onPointerCancel={() => { arrasto.current = false }}>
        <i />
        <button type="button" className="v-cortina-alca" role="slider" aria-label={`Cortina: ${rotA} à esquerda, ${rotB} à direita`}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pos * 100)}
          onKeyDown={(e) => {
            const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
            if (d) { e.preventDefault(); e.stopPropagation(); aoMudar(Math.max(0.03, Math.min(0.97, pos + d * (e.shiftKey ? 0.1 : 0.02)))) }
          }}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
    </div>
  )
}
