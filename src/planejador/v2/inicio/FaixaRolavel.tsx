import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Icone } from '../icones'

/** Mantém o deslize nativo e torna as opções fora da tela acessíveis por botões. */
export function FaixaRolavel({ children, nome }: { children: ReactNode; nome: string }) {
  const faixa = useRef<HTMLDivElement>(null)
  const id = useId()
  const [limites, setLimites] = useState({ antes: false, depois: false, sobra: false })
  useLayoutEffect(() => {
    const el = faixa.current
    if (!el) return
    const medir = () => {
      const max = el.scrollWidth - el.clientWidth
      setLimites({ antes: el.scrollLeft > 1, depois: el.scrollLeft < max - 1, sobra: max > 1 })
    }
    medir(); el.addEventListener('scroll', medir, { passive: true })
    const ro = new ResizeObserver(medir); ro.observe(el)
    for (const filho of el.children) ro.observe(filho)
    return () => { el.removeEventListener('scroll', medir); ro.disconnect() }
  }, [children])
  const mover = (sinal: number) => {
    const el = faixa.current
    if (el) el.scrollBy({ left: sinal * Math.max(160, el.clientWidth * 0.75), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  return <div className={`v-faixa${limites.sobra ? ' rolavel' : ''}`}>
    {limites.sobra && <button type="button" className="v-faixa-seta" aria-label={`${nome}: opções anteriores`} aria-controls={id} disabled={!limites.antes} onClick={() => mover(-1)}><Icone nome="voltar" tam={18} /></button>}
    <div ref={faixa} id={id} className="v-chips" role="group" aria-label={nome}
      onFocusCapture={(e) => { if (e.target instanceof HTMLElement) e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }}>{children}</div>
    {limites.sobra && <button type="button" className="v-faixa-seta" aria-label={`${nome}: próximas opções`} aria-controls={id} disabled={!limites.depois} onClick={() => mover(1)}><Icone nome="dir" tam={18} /></button>}
  </div>
}
