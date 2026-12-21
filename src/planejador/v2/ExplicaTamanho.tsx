/**
 * A frase pequena sob o número de um tamanho calculado: o que é, como foi calculado e quanto confiar
 * (textos em v2/ensino/explicaTamanhos.ts). TAD, istmo, offset e ampliação explicam-se ao passar o mouse (glossário).
 * A escala vem do contexto: a tela que sabe se a radiografia está calibrada diz `EscalaTamanhoCtx.Provider`.
 */
import { createContext, Fragment, useContext } from 'react'
import { ESCALA_DESCONHECIDA, explicaTamanho, type CtxEscala, type IdTamanho } from './ensino/explicaTamanhos'
import { TermoG } from './laudo/Termo'

export const EscalaTamanhoCtx = createContext<CtxEscala>(ESCALA_DESCONHECIDA)

/** os termos que o Tales pediu para explicar ao passar o mouse, e o verbete de cada um */
const TERMOS_TAMANHO: { re: string; id: string }[] = [
  { re: 'TAD', id: 'tad' }, { re: 'istmo', id: 'istmo' }, { re: 'offset', id: 'offset' }, { re: 'ampliação', id: 'ampliacao' },
]
const RE = new RegExp(`(?<![\\p{L}\\p{N}])(${TERMOS_TAMANHO.map((t) => t.re).join('|')})(?![\\p{L}\\p{N}])`, 'iu')

function ComTermosTamanho({ texto }: { texto: string }) {
  const visto = new Set<string>()
  return <>{texto.split(new RegExp(RE.source, 'giu')).map((parte, i) => {
    const t = TERMOS_TAMANHO.find((x) => x.re.toLowerCase() === parte.toLowerCase())
    if (!t || visto.has(t.id)) return <Fragment key={i}>{parte}</Fragment>
    visto.add(t.id)
    return <TermoG key={i} id={t.id}>{parte}</TermoG>
  })}</>
}

export function ExplicaTamanho({ id, val, ctx, unidade }: { id: IdTamanho; val?: string; unidade?: string; ctx?: CtxEscala }) {
  const doContexto = useContext(EscalaTamanhoCtx)
  return <p className="v-med-expl" data-tamanho={id}><ComTermosTamanho texto={explicaTamanho(id, ctx ?? doContexto, val, unidade)} /></p>
}
