import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icone } from './icones'
import { precisaConferir, referenciaAjuda, type ItemAjuda } from './textosAjuda'
import { referenciaMedida, type Referencia } from './laudo/referencias'
import './ajuda.css'

export { aj, type ItemAjuda } from './textosAjuda'

/** Ajuda só para leitura. A tela nunca usa o conteúdo do cartão como entrada de cálculo. */
export function RotAjuda({ item, children, referencia }: {
  item: ItemAjuda; children: ReactNode
  referencia?: Referencia
}) {
  const id = useId()
  const faixa = referencia ?? referenciaMedida('', { id: item.id, rot: typeof children === 'string' ? children : item.nome })
  const ref = useRef<HTMLButtonElement>(null)
  const balao = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; maxHeight: number }>()
  const [fixo, setFixo] = useState(false)
  const abrir = () => {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    const left = Math.max(8, Math.min(innerWidth - 336, r.left))
    const acima = r.top - 14, abaixo = innerHeight - r.bottom - 14
    setPos(abaixo >= acima
      ? { left, top: r.bottom + 6, maxHeight: abaixo }
      : { left, bottom: innerHeight - r.top + 6, maxHeight: acima })
  }
  function fechar() { setPos(undefined); setFixo(false) }
  const aberto = !!pos
  useEffect(() => {
    if (!aberto) return
    const fora = (e: Event) => {
      if (!ref.current?.contains(e.target as Node) && !balao.current?.contains(e.target as Node)) fechar()
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (balao.current?.contains(document.activeElement)) ref.current?.focus()
      fechar()
    }
    const rolar = (e: Event) => { if (!balao.current?.contains(e.target as Node)) fechar() }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('focusin', fora)
    document.addEventListener('keydown', esc)
    document.addEventListener('scroll', rolar, true)
    window.addEventListener('resize', fechar)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('focusin', fora)
      document.removeEventListener('keydown', esc)
      document.removeEventListener('scroll', rolar, true)
      window.removeEventListener('resize', fechar)
    }
  }, [aberto])
  return <>
    <button ref={ref} type="button" className="v-termo v-ajuda-rot" aria-expanded={aberto} aria-haspopup="dialog"
      aria-controls={aberto ? id : undefined} aria-label={`${typeof children === 'string' ? children : item.nome}: o que é`}
      onFocus={abrir} onMouseEnter={() => { if (!fixo) abrir() }} onMouseLeave={() => { if (!fixo) fechar() }}
      onClick={() => {
        if (fixo) return fechar()
        setFixo(true)
        abrir()
        requestAnimationFrame(() => balao.current?.focus({ preventScroll: true }))
      }}>
      {children}<Icone nome="info" tam={15} />
    </button>
    {pos && createPortal(
      <div id={id} ref={balao} className="v-balao v-ajuda" role="dialog" tabIndex={-1} aria-label={item.nome} style={pos}>
        <button type="button" className="ajuda-fechar" aria-label="Fechar ajuda" onClick={() => { ref.current?.focus(); fechar() }}><Icone nome="fechar" tam={16} /></button>
        <b>{item.nome}{item.sigla ? ` (${item.sigla})` : ''}{precisaConferir(item) && <span className="v-conferir">conferir</span>}</b>
        <p>{item.oQueE}</p>
        {item.comoMarcar && <p className="ajuda-pontos"><strong>Como marcar</strong><br />{item.comoMarcar}</p>}
        <p className="ref">{referenciaAjuda(faixa)} {faixa.aviso}</p>
        {item.armadilha && <details><summary>Cuidados</summary><p className="arm">{item.armadilha}</p></details>}
      </div>, document.body)}
  </>
}
