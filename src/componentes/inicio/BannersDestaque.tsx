import { useEffect, useState } from 'react'
import { supabase } from '../../conta/supabase'
import { usarConta } from '../../conta/ContextoConta'
import { usarAssinante } from '../../conta/plano'
import { href } from '../../util/rotas'
import { recurso } from '../../config'
import { Icone } from '../Icone'
import '../../estilos/componentes/BannersDestaque.css'

/**
 * Banners do Ranking e das Classificações (Tales, 09/12/2026: "ranking é mais importante"; "acesso e banner dos
 * dois na página inicial", e o Ranking à mão no fim do resumo das questões).
 */

interface LinhaPodio { posicao: number; apelido: string; total: number }

/** Os três primeiros da semana (função aberta, só iniciais) e, com conta, a posição da pessoa no geral. */
function usarPodio() {
  const { sessao } = usarConta()
  const [podio, definirPodio] = useState<LinhaPodio[] | null>(null)
  const [posicao, definirPosicao] = useState<number | null>(null)
  useEffect(() => {
    if (!supabase) return
    let vivo = true
    supabase.rpc('obter_ranking_visitante', { periodo: 'semana' }).then((r) => {
      if (vivo && !r.error) definirPodio(((r.data ?? []) as LinhaPodio[]).slice(0, 3))
    }, () => {})
    return () => { vivo = false }
  }, [])
  const id = sessao?.user.id
  useEffect(() => {
    if (!supabase || !id) { definirPosicao(null); return }
    let vivo = true
    supabase.rpc('minha_posicao_ranking', { periodo: 'geral' }).then((r) => {
      const linha = (r.data as Array<{ posicao: number | null }> | null)?.[0]
      if (vivo && !r.error && linha?.posicao) definirPosicao(Number(linha.posicao))
    }, () => {})
    return () => { vivo = false }
  }, [id])
  return { podio, posicao, conta: !!id }
}

/** Cenário pintado do banner (scripts/gerar_cena_banner_*.py): 1200 px no computador, 600 px no celular. */
function Arte({ nome }: { nome: string }) {
  return (
    <picture className="bd-banner__arte" aria-hidden="true">
      <source media="(max-width: 40rem)" srcSet={recurso(`pixel/inicio/banner-${nome}-600.webp`)} />
      <img src={recurso(`pixel/inicio/banner-${nome}.webp`)} alt="" width={1200} height={480} loading="lazy" decoding="async" />
    </picture>
  )
}

export function BannerRanking({ pontos, compacto }: { pontos?: number; compacto?: boolean }) {
  const { podio, posicao, conta } = usarPodio()
  const frase = pontos && pontos > 0
    ? <>Esta sessão somou <b>+{pontos.toLocaleString('pt-BR')} {pontos === 1 ? 'ponto' : 'pontos'}</b>.{posicao ? <> Você está em <b>{posicao}º lugar</b> no geral.</> : ' Veja onde você ficou.'}</>
    : posicao ? <>Você está em <b>{posicao}º lugar</b> no geral. Cada questão nova vale um ponto.</>
      : conta ? 'Cada questão nova vale um ponto. Veja onde você está.' : 'Cada questão nova vale um ponto. O pódio mostra quem mais estudou nos últimos 7 dias.'
  const id = compacto ? 'bd-ranking-t2' : 'bd-ranking-t'
  return (
    <section className={`bd-banner bd-ranking${compacto ? ' bd-banner--compacto' : ''}`} aria-labelledby={id}>
      <Arte nome="ranking" />
      <div className="bd-banner__texto">
        <p className="bd-banner__selo"><img src={recurso('pixel/menu/ranking.png')} width={20} height={20} alt="" loading="lazy" decoding="async" /> Ranking</p>
        <h2 id={id}>Quem mais estuda <em>sobe no pódio</em></h2>
        <p className="bd-banner__lide">{frase}</p>
        {podio && podio.length > 0 && (
          <ol className="bd-placas" aria-label="Os três primeiros dos últimos 7 dias">
            {podio.map((l) => (
              <li key={l.posicao} className={`bd-placa bd-placa--${l.posicao}`}>
                <b className="bd-placa__lugar">{l.posicao}<small>º</small></b>
                <span className="bd-placa__nome">{l.apelido}</span>
                <span className="bd-placa__total numerico">{Number(l.total).toLocaleString('pt-BR')}</span>
              </li>
            ))}
          </ol>
        )}
        <a className="bd-botao bd-botao--ouro" href={href('/ranking')}>Ver o ranking <Icone nome="direita" tamanho={17} /></a>
      </div>
    </section>
  )
}

/** Figuras de classificações abertas a todos (nunca uma trancada: Tales, 08/12/2026). */
const FIGURAS = [
  { capa: 'neer/limpo-campbell-3.jpeg', nome: 'Neer' },
  { capa: 'salter-harris/teste-campbell-t3.jpeg', nome: 'Salter-Harris' },
  { capa: 'weber/teste-campbell-tB.jpeg', nome: 'Weber' },
]

export function BannerClassificacoes() {
  const { sessao } = usarConta()
  const assinante = usarAssinante(sessao)
  const [total, definirTotal] = useState<number | null>(null)
  useEffect(() => {
    let vivo = true
    fetch(recurso('classificacoes/indice.json')).then((r) => r.ok ? r.json() : null).then((d) => {
      if (vivo && Array.isArray(d?.classificacoes)) definirTotal(d.classificacoes.length)
    }, () => {})
    return () => { vivo = false }
  }, [])
  return (
    <section className="bd-banner bd-classif" aria-labelledby="bd-classif-t">
      <Arte nome="classificacoes" />
      <div className="bd-banner__texto">
        <p className="bd-banner__selo"><img src={recurso('pixel/menu/classificacoes.png')} width={20} height={20} alt="" loading="lazy" decoding="async" /> Classificações</p>
        <h2 id="bd-classif-t">Os tipos lado a lado, <em>da imagem à conduta</em></h2>
        <p className="bd-banner__lide">
          {total ? <><b>{total} classificações</b> dos tratados, com figura, gravidade e as questões que caíram. </> : 'As classificações dos tratados, com figura, gravidade e as questões que caíram. '}
          {assinante ? 'Todas abertas para você.' : 'Dez abertas para todos.'}
        </p>
        <a className="bd-botao bd-botao--verde" href={href('/classificacoes')}>Ver as classificações <Icone nome="direita" tamanho={17} /></a>
      </div>
      <div className="bd-leque" aria-hidden="true">
        {FIGURAS.map((f, i) => (
          <figure key={f.capa} className={`bd-leque__carta bd-leque__carta--${i}`}>
            <img src={recurso(`classificacoes/${f.capa}`)} alt="" loading="lazy" decoding="async" />
            <figcaption>{f.nome}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}

/** Os dois lado a lado (um embaixo do outro no celular). */
export function BannersDestaque() {
  return <div className="bd-dupla"><BannerRanking /><BannerClassificacoes /></div>
}
