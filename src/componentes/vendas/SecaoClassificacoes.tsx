import { useEffect, useRef, useState } from 'react'
import { carregarFicha, carregarIndice, corDe, figura, Rico, type Ficha } from '../../classificacoes/dados'
import { href } from '../../util/rotas'
import { Icone } from '../Icone'
import '../../estilos/componentes/SecaoClassificacoes.css'

/**
 * Classificações na página de vendas (Tales, 08/12/2026). Em vez de descrever, deixa a pessoa jogar uma rodada do
 * "qual é o tipo?" com o GARDEN (uma das 10 abertas); só carrega a ficha quando a seção chega perto da tela.
 */
export function SecaoClassificacoes() {
  const raiz = useRef<HTMLElement>(null)
  const [ficha, definirFicha] = useState<Ficha | null>(null)
  const [total, definirTotal] = useState<number | null>(null)
  const [rodada, definirRodada] = useState(0)
  const [escolha, definirEscolha] = useState<string | null>(null)

  useEffect(() => {
    const el = raiz.current
    if (!el) return
    let vivo = true
    const carregar = () => {
      carregarFicha('garden').then((f) => { if (vivo) definirFicha(f) }).catch(() => undefined)
      carregarIndice().then((i) => { if (vivo) definirTotal(i.classificacoes.length) }).catch(() => undefined)
    }
    if (typeof IntersectionObserver === 'undefined') { carregar(); return () => { vivo = false } }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); carregar() } }, { rootMargin: '400px 0px' })
    io.observe(el)
    return () => { vivo = false; io.disconnect() }
  }, [])

  const figuras = ficha ? ficha.livros.flatMap((l) => Object.entries(l.teste ?? {}).map(([rotulo, img]) => ({ rotulo, img, livro: l.nome }))) : []
  // Ordem fixa e variada (tipo e livro mudam a cada rodada).
  const ordem = [2, 4, 9, 7, 0, 11, 5, 3].filter((k) => k < figuras.length)
  const atual = figuras.length ? figuras[ordem[rodada % ordem.length]] : null
  const tipo = ficha?.tipos.find((t) => t.rotulo === atual?.rotulo)

  return (
    <section ref={raiz} className="vd-secao vd-clf" aria-labelledby="vd-titulo-clf">
      <header className="vd-cabeca" data-revelar>
        <p className="vd-sobre">Classificações · novo</p>
        <h2 id="vd-titulo-clf">Você decora a tabela. <em>A prova mostra a imagem.</em></h2>
        <p>Cada classificação que cai na prova numa tela só: os tipos em ordem de gravidade, o mesmo tipo visto em vários tratados, a conduta montada em duas ou três perguntas e as questões que já cobraram aquele tema. Faça uma rodada aqui.</p>
      </header>

      <div className="vd-clf__palco" data-revelar>
        <div className="vd-clf__luz">
          <div className="vd-clf__tela">{atual && <img key={atual.img} src={figura('garden', atual.img)} alt="Fratura do colo do fêmur para classificar" loading="lazy" />}</div>
          <span className="vd-clf__fonte">{atual ? `Figura do ${atual.livro}, sem a legenda` : 'Carregando a figura…'}</span>
        </div>
        <div className="vd-clf__lado" aria-live="polite">
          <p className="vd-clf__rotulo">Qual é o tipo de GARDEN?</p>
          <div className="vd-clf__resps">
            {(ficha?.tipos ?? []).map((t) => {
              const estado = escolha === null ? '' : t.rotulo === atual?.rotulo ? ' certa' : t.rotulo === escolha ? ' errada' : ''
              return <button key={t.rotulo} type="button" className={`vd-clf__resp${estado}`} style={{ '--cor': corDe(t.gravidade) } as React.CSSProperties} disabled={escolha !== null || !atual} onClick={() => definirEscolha(t.rotulo)}>{t.rotulo}</button>
            })}
          </div>
          <div className="vd-clf__explica">
            {escolha === null || !tipo
              ? <p>Olhe as trabéculas da cabeça e o contato entre os fragmentos.</p>
              : <>
                <p><b>{escolha === tipo.rotulo ? 'Isso!' : `Era o tipo ${tipo.rotulo}.`}</b> <Rico t={tipo.ve} /></p>
                <button type="button" className="vd-link vd-clf__outra" onClick={() => { definirEscolha(null); definirRodada((r) => r + 1) }}>Outra figura <Icone nome="direita" tamanho={14} /></button>
              </>}
          </div>
        </div>
      </div>

      <div className="vd-clf__base" data-revelar>
        <ol className="vd-atlas__passos">
          <li><span className="px-numero">1</span><div><h3>Os tipos lado a lado</h3><p>Do menos ao mais grave, com uma régua para passar de um ao outro e ver o que muda.</p></div></li>
          <li><span className="px-numero">2</span><div><h3>Um tratado contra o outro</h3><p>O mesmo tipo no Rockwood, no Campbell e no Greenspan, e onde eles discordam.</p></div></li>
          <li><span className="px-numero">3</span><div><h3>Da classificação à conduta</h3><p>Responda duas perguntas e chegue ao tratamento, com o porquê.</p></div></li>
        </ol>
        <div className="vd-clf__cta">
          <p className="vd-atlas__rotulo">{total ? `${total} classificações` : 'Classificações'} · 10 abertas para experimentar</p>
          <p>Quem assina abre todas, e cada questão que cita uma classificação ganha o atalho para ela, logo abaixo da explicação comentada.</p>
          <a className="vd-link" href={href('/classificacoes')}>Ver as classificações <Icone nome="direita" tamanho={14} /></a>
        </div>
      </div>
    </section>
  )
}
