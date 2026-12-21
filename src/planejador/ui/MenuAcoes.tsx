import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

export interface ItemMenu { rotulo: string; acao: () => void; dica?: string }

/**
 * Menu de ações (padrão "menu button" do WAI-ARIA): Enter, Espaço ou seta para baixo abrem e
 * focam o primeiro item; setas e Home/End navegam; Esc fecha e devolve o foco ao botão;
 * clicar fora também fecha. Usado no celular, onde as ações do plano não cabem na barra.
 */
export function MenuAcoes({ rotulo, rotuloCurto, rotuloAcessivel, itens, className, children }: { rotulo: string; rotuloCurto?: string; rotuloAcessivel?: string; itens: ItemMenu[]; className?: string; children?: ReactNode }) {
  const [aberto, setAberto] = useState(false)
  const id = useId()
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  const focar = (i: number) => refs.current[(i + itens.length) % itens.length]?.focus()
  const fechar = (devolver = true) => { setAberto(false); if (devolver) botao.current?.focus() }

  useEffect(() => {
    if (!aberto) return
    focar(0)
    const fora = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) fechar(false) }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto])

  const teclaItem = (e: React.KeyboardEvent, i: number) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); focar(i + 1) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focar(i - 1) }
    else if (e.key === 'Home') { e.preventDefault(); focar(0) }
    else if (e.key === 'End') { e.preventDefault(); focar(itens.length - 1) }
    else if (e.key === 'Escape' || e.key === 'Tab') { if (e.key === 'Escape') e.preventDefault(); fechar(e.key === 'Escape') }
  }

  return (
    <div className={`menu-acoes ${className ?? ''}`} ref={raiz}>
      <button ref={botao} aria-label={rotuloAcessivel} aria-haspopup="menu" aria-expanded={aberto} aria-controls={id}
        onClick={() => setAberto((a) => !a)}
        onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setAberto(true) } }}>
        <span className="rotulo-menu">{rotuloCurto ? <><span className="rm-longo">{rotulo}</span><span className="rm-curto">{rotuloCurto}</span></> : rotulo}</span> <span aria-hidden>▾</span>
      </button>
      {aberto && (
        <div className="menu-lista" role="menu" id={id} aria-label={rotulo}>
          {itens.map((it, i) => (
            <button key={it.rotulo} role="menuitem" tabIndex={-1} ref={(el) => { refs.current[i] = el }} title={it.dica}
              onKeyDown={(e) => teclaItem(e, i)}
              onClick={() => { fechar(); it.acao() }}>
              {it.rotulo}
            </button>
          ))}
          {children}
        </div>
      )}
    </div>
  )
}
