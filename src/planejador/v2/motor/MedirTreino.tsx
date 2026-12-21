/**
 * "Medir sozinho" nos módulos que ainda não têm motor (joelho, osteotomia, planalto tibial...): o botão fica visível
 * no passo Marcar, na barra de marcos e no alto do painel, com o selo "em treino". Ao clicar, explica em uma frase que
 * o módulo ainda não mede sozinho e que dá para marcar à mão. Nunca esconde o botão (Tales, 15/12/2026).
 */
import { useEffect, useState, type ReactNode } from 'react'
import { Icone } from '../icones'
import type { Ferramenta } from '../Tela'

export const FRASE_EM_TREINO = 'Este módulo ainda não mede sozinho: está em treino. Dá para marcar à mão; o guia "Como marcar" mostra cada ponto.'
export const ITEM_MEDIR_TREINO: Ferramenta = { id: 'medir-sozinho', rot: 'Medir sozinho', icone: 'varinha', destaque: true, selo: 'em treino', dica: 'Este módulo ainda não mede sozinho (em treino). Dá para marcar à mão.' }

export function useMedirTreino(ligado: boolean): { item: Ferramenta; bloco: ReactNode; acionar: () => void; aoEscolher: (id: string) => void } {
  const [aberto, setAberto] = useState(false)
  useEffect(() => { if (!ligado) setAberto(false) }, [ligado])
  const acionar = () => setAberto(true)
  useEffect(() => {
    if (!ligado) return
    const t = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'm') return
      setAberto(true)
    }
    addEventListener('keydown', t); return () => removeEventListener('keydown', t)
  }, [ligado])
  const bloco = ligado ? <div className="v-auto v-medir" role="group" aria-label="Medir sozinho">
    <button type="button" className="v-btn primario largo" onClick={acionar}><Icone nome="varinha" tam={18} />Medir sozinho<span className="v-selo-treino">em treino</span></button>
    {aberto && <p className="v-nota" role="status">{FRASE_EM_TREINO}</p>}
  </div> : null
  return { item: ITEM_MEDIR_TREINO, bloco, acionar, aoEscolher: (id) => { if (id === 'medir-sozinho') acionar() } }
}
