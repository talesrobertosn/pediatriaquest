import { useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { Atlas } from './ui/Atlas'
import { lerEndereco } from './ped'

interface NavegacaoDoNavegador { canGoBack?: boolean; currentEntry?: { index: number } | null; entries?: () => { url: string | null }[] }

/** Volta à página de onde a pessoa veio; quem abriu o atlas direto pelo link vai para o início. */
function fechar() {
  const nav = (window as unknown as { navigation?: NavegacaoDoNavegador }).navigation
  const anterior = nav?.canGoBack && nav.currentEntry ? nav.entries?.()[nav.currentEntry.index - 1]?.url : null
  const base = location.href.split('#')[0]
  if (anterior && anterior.split('#')[0] === base && !/#\/?atlas/.test(anterior)) history.back()
  else location.hash = '#/'
}

/**
 * A tela do Atlas 3D no Ped. Tudo o que é do atlas (three.js, motor, dados e estilos) mora neste pacote, que o
 * site só baixa quando alguém abre #/atlas. O atlas é pendurado direto no <body>: cobre a tela inteira e não
 * herda a animação de entrada das páginas.
 */
export function PaginaAtlas() {
  const { segmentos, consulta } = useMemo(lerEndereco, [])
  useEffect(() => {
    const titulo = document.title
    document.title = 'Atlas 3D de anatomia | Ped Questões'
    return () => { document.title = titulo }
  }, [])
  return createPortal(<Atlas segmentos={segmentos} consulta={consulta} aoFechar={fechar} />, document.body)
}
