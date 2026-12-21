import { useEffect, useState, type CSSProperties } from 'react'
import { recurso } from '../config'
import { usarPremium } from '../conta/premium'
import { href } from '../util/rotas'
import { carregarIndice, citadasNaQuestao, corDe, type ItemIndice } from './dados'
import '../estilos/componentes/ClassificacaoCitada.css'

/**
 * Logo abaixo da explicação comentada da questão, antes do resumo (Tales, 08/12/2026): a classificação que a questão cobra ou cita, com a figura do livro e o atalho para a página.
 * A ligação sai de scripts/classificacoes/gerar.mjs (public/classificacoes/questoes/<área>.json).
 */
export function ClassificacaoCitada({ questao }: { questao: string }) {
  const [itens, definirItens] = useState<(ItemIndice & { central: boolean })[]>([])
  const { premium } = usarPremium()
  useEffect(() => {
    let vivo = true
    definirItens([])
    citadasNaQuestao(questao).then(async (citadas) => {
      if (!citadas.length) return
      const indice = await carregarIndice()
      const porId = new Map(indice.classificacoes.map((c) => [c.id, c]))
      const lista = citadas.flatMap((c) => { const i = porId.get(c.id); return i ? [{ ...i, central: c.central }] : [] })
      if (vivo) definirItens(lista.sort((a, b) => Number(b.central) - Number(a.central)).slice(0, 3))
    }).catch(() => undefined)
    return () => { vivo = false }
  }, [questao])
  if (!itens.length) return null
  return (
    <section className="clf-citada" aria-label="Classificação nesta questão">
      {itens.map((c) => {
        const travada = !c.gratis && !premium
        return (
          <a key={c.id} className="clf-citada__cartao" href={href(`/classificacoes/${c.id}`)}>
            <span className={`clf-citada__luz${travada ? ' clf-borrada' : ''}`}><img src={recurso(`classificacoes/${c.capa}`)} alt="" loading="lazy" draggable={false} /></span>
            <span className="clf-citada__texto">
              <span className="clf-citada__rotulo">{c.central ? 'A classificação desta questão' : 'Classificação citada'}</span>
              <strong>{c.nome}</strong>
              <small>{c.oQue} · {c.tipos} tipos lado a lado, do mais leve ao mais grave</small>
              <span className="clf-citada__tipos" aria-hidden="true">{c.gravidades.map((g, i) => <i key={i} style={{ '--cor': corDe(g) } as CSSProperties} />)}</span>
            </span>
            <span className={`clf-citada__ir${travada ? ' clf-citada__ir--trava' : ''}`}>{travada ? 'Para assinantes' : 'Ver os tipos'}</span>
          </a>
        )
      })}
    </section>
  )
}
