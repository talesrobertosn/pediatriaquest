/**
 * Painel e aviso do alvo na sugestão (alvoSugestao.ts): na radiografia própria, um ponto de cada vez.
 * Com sugestão: "Aceitar este ponto" (Enter), "Aceitar a etapa" e "Aceitar todas as altas"; sem sugestão: o aviso
 * de onde tocar, no painel e flutuando no alto do visor.
 */
import { useEffect, useRef } from 'react'
import { Icone } from '../icones'
import { COR_NIVEL } from '../motor/MedirSozinho'
import type { NivelSugestao } from './alvoSugestao'

export const SELO_NIVEL: Record<NivelSugestao, string> = { alta: 'sugestão alta', moderada: 'sugestão moderada' }
export const seloDoNivel = (n: NivelSugestao) => ({ texto: SELO_NIVEL[n], cor: COR_NIVEL[n] })

export interface PontoAlvo { n?: number; nome: string }

export function enterDisponivel(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || e.repeat || e.isComposing || e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false
  // A revisão de punho oferece o próprio atalho Enter. Só os outros diálogos o suspendem.
  if (document.querySelector('dialog[open], [role="dialog"]:not(.v-pop-punho):not([aria-hidden="true"]), [aria-modal="true"]')) return false
  const el = e.target as HTMLElement | null
  return !el || (!/^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY)$/.test(el.tagName) && !el.isContentEditable)
}

/** Enter aceita o ponto sugerido (fora de campos e botões, que já usam o Enter). */
export function useEnterAceita(aceitar: (() => void) | null) {
  const ref = useRef(aceitar); ref.current = aceitar
  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if (!ref.current || !enterDisponivel(e)) return
      e.preventDefault(); ref.current()
    }
    addEventListener('keydown', t); return () => removeEventListener('keydown', t)
  }, [])
}

export function PainelAlvo({ cor, sugerido, toque, dicaToque = 'Toque no lugar certo da radiografia. Depois, arraste para ajustar.', aceitarPonto, aceitarEtapa, nEtapa = 0, aceitarAltas, nAltas = 0 }: {
  cor: string
  /** o ponto da etapa com sugestão, ainda não aceito */
  sugerido?: PontoAlvo & { nivel: NivelSugestao }
  /** o ponto da etapa sem sugestão: o toque na imagem põe este */
  toque?: PontoAlvo
  /** o que fazer com o ponto sem sugestão */
  dicaToque?: string
  aceitarPonto?: () => void
  aceitarEtapa?: () => void
  /** pontos sugeridos ainda não aceitos nesta etapa */
  nEtapa?: number
  aceitarAltas?: () => void
  nAltas?: number
}) {
  if (!sugerido && !toque && !(nAltas && aceitarAltas)) return null
  const num = (x: PontoAlvo) => x.n !== undefined && <b className="v-alvo-n" style={{ ['--cor-etapa' as string]: cor }}>{x.n}</b>
  return <div className="v-alvo-painel" role="group" aria-label="Ponto atual">
    {sugerido && aceitarPonto && <>
      <p className="v-alvo-linha">{num(sugerido)}<span><b>{sugerido.nome}</b><br /><i className="v-alvo-selo" style={{ color: COR_NIVEL[sugerido.nivel], borderColor: COR_NIVEL[sugerido.nivel] }}>{SELO_NIVEL[sugerido.nivel]}</i> O alvo está na sugestão. Confira; arraste o alvo para ajustar.</span></p>
      <button type="button" className="v-btn primario largo" onClick={aceitarPonto}><Icone nome="check" tam={18} />Aceitar este ponto<kbd>Enter</kbd></button>
      {nEtapa > 1 && aceitarEtapa && <button type="button" className="v-btn borda largo" onClick={aceitarEtapa}>Aceitar a etapa ({nEtapa} pontos)</button>}
    </>}
    {toque && <p className="v-alvo-linha">{num(toque)}<span><b>Marque você: {toque.nome}</b><br />{dicaToque}</span></p>}
    {nAltas > 0 && aceitarAltas && <button type="button" className="v-btn borda largo" onClick={aceitarAltas}>Aceitar todas as altas ({nAltas})</button>}
  </div>
}

/** Aviso discreto no alto do visor: onde tocar para pôr o ponto sem sugestão. */
export function AvisoToque({ ponto, cor, destino = 'na radiografia', erro }: { ponto?: PontoAlvo; cor: string; destino?: string; erro?: boolean }) {
  if (!ponto) return null
  return <div className={erro ? 'v-aviso-toque v-destino-errado' : 'v-aviso-toque'} role="status" style={{ ['--cor-etapa' as string]: cor }}>
    {ponto.n !== undefined && <b>{ponto.n}</b>}<span>{erro ? 'Vista incorreta. ' : ''}Toque {destino}: {ponto.nome}</span>
  </div>
}
