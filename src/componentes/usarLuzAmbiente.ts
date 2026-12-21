import { useEffect, useRef } from 'react'

/** A cena controla o efeito, inclusive quando a rota troca enquanto o módulo carrega. */
export function usarLuzAmbiente(ativa: boolean) {
  const alvo = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = alvo.current
    const conexao = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (!ativa || !el || conexao?.saveData || typeof IntersectionObserver === 'undefined'
      || typeof ResizeObserver === 'undefined' || typeof matchMedia !== 'function') return
    const reduzir = matchMedia('(prefers-reduced-motion: reduce)')
    let geracao = 0
    let limpar: (() => void) | undefined
    function desligar() {
      geracao++
      limpar?.()
      limpar = undefined
    }
    function atualizar() {
      desligar()
      if (reduzir.matches) return
      const pedido = geracao
      void import('./LuzAmbiente').then(({ iluminar }) => {
        if (el?.isConnected && geracao === pedido) limpar = iluminar(el)
      }).catch(() => { /* Sem WebGL, a arte e os controles continuam disponíveis. */ })
    }
    reduzir.addEventListener?.('change', atualizar)
    atualizar()
    return () => {
      reduzir.removeEventListener?.('change', atualizar)
      desligar()
    }
  }, [ativa])
  return alvo
}
