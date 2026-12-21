import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Icone } from '../../componentes/Icone'
import { corDaArea } from '../../dados/coresAreas'
import { indicarResumos } from '../../dados/desempenho'
import type { Indice } from '../../dados/tipos'
import { usarContextoLocal } from '../../estado/usarContextoLocal'
import { href } from '../../util/rotas'
import { AREAS_BIBLIOTECA, nomeArea } from '../busca'
import { apelidoLivro, estadoLeitura, nomeCurtoLivro, numeroCapitulo, type FiltrosEstante } from '../estante'
import type { Leitura, ResumoCapitulo } from '../tipos'
import { corDaCapa, parouEm, pctLido, semMovimento } from './comum'

/**
 * O catálogo da Biblioteca (01/12/2026, pedido do Tales: "melhorar a página de resumos por completo; não se apegue a
 * coisas antigas, elas competem"). No lugar da mesa de madeira, da estante de lombadas (texto deitado, difícil de ler)
 * e das três barras de filtro, uma linguagem só, a mesma dos Vídeos: fileiras que deslizam para o lado, como num
 * aplicativo de leitura, e cartões em forma de capa de livro com o título na horizontal.
 * - "Continuar lendo": as leituras começadas, com a parte em que parou e o quanto falta;
 * - "Cobre seus erros recentes": os resumos que explicam as últimas questões que a pessoa errou (dados/desempenho);
 * - "Mais cobrados nas provas" e uma fileira por área, cada uma com "Ver tudo".
 * Uma área escolhida, uma busca ou um filtro mostram a grade só do que combina. A Lista continua para quem prefere.
 */

const MAX_FILEIRA = 18

export function Catalogo({ capitulos, filtros, mudar, limpar, filtrados, leituras, indice, aoLista }: {
  capitulos: ResumoCapitulo[]
  filtros: FiltrosEstante
  mudar: (m: Partial<FiltrosEstante>) => void
  limpar: () => void
  filtrados: ResumoCapitulo[]
  leituras: Record<string, Leitura | undefined>
  indice: Indice | null
  aoLista: () => void
}) {
  const { contexto } = usarContextoLocal('')
  const ativos = !!(filtros.q.trim() || filtros.area || filtros.livro || filtros.progresso)
  const continuar = useMemo(() => capitulos.map((c) => ({ c, l: leituras[c.id] })).filter(({ l }) => l && !l.concluidoEm && l.em)
    .sort((a, b) => b.l!.em - a.l!.em).slice(0, 12), [capitulos, leituras])
  const cobrados = useMemo(() => [...capitulos].sort((a, b) => b.questoes.length - a.questoes.length).slice(0, MAX_FILEIRA), [capitulos])
  // As últimas 40 questões erradas, da mais recente para a mais antiga.
  const erros = useMemo(() => {
    if (!indice) return []
    const erradas = Object.entries(contexto.respondidas ?? {}).filter(([, r]) => r?.c === false).sort((a, b) => (b[1]?.q ?? 0) - (a[1]?.q ?? 0)).slice(0, 40).map(([id]) => id)
    const porId = new Map(capitulos.map((c) => [c.id, c]))
    return indicarResumos(capitulos, erradas, indice, 10).map((r) => ({ c: porId.get(r.capitulo.id)!, cobre: r.cobre })).filter((r) => r.c)
  }, [indice, contexto.respondidas, capitulos])
  const areas = useMemo(() => AREAS_BIBLIOTECA.map((a) => ({ ...a, itens: capitulos.filter((c) => c.especialidade === a.slug).sort((x, y) => y.questoes.length - x.questoes.length) }))
    .filter((a) => a.itens.length), [capitulos])
  const cartao = (c: ResumoCapitulo, extra?: string) => <CartaoResumo key={c.id} c={c} l={leituras[c.id]} extra={extra} />

  return (
    <section className="bbc" id="bb-resultados" aria-label="Resumos">
      {continuar.length > 0 && !ativos && (
        <Fileira titulo="Continuar lendo" apoio="Do parágrafo em que você parou, em qualquer aparelho." guia="continuar" largo>
          {continuar.map(({ c, l }) => <CartaoContinuar key={c.id} c={c} l={l} />)}
        </Fileira>
      )}

      {/* Os filtros como nos Vídeos: cápsulas de texto numa fileira; a escolhida fica escura. */}
      <div className="bbc-filtros" role="group" aria-label="Filtrar por área" data-guia="filtros">
        <button type="button" className="bbc-filtro" aria-pressed={!filtros.area} onClick={() => mudar({ area: null })}>Tudo</button>
        {areas.map((a) => <button key={a.slug} type="button" className="bbc-filtro" aria-pressed={filtros.area === a.slug} onClick={() => mudar({ area: filtros.area === a.slug ? null : a.slug })}>{a.nome}</button>)}
        <button type="button" className="bbc-filtro bbc-filtro--lista" onClick={aoLista}><Icone nome="menu" tamanho={15} /> Lista e filtros</button>
      </div>

      {ativos ? (
        <>
          <div className="bbc-fileira__cabeca">
            <h2>{filtros.area && !filtros.q.trim() ? nomeArea(filtros.area) : filtros.q.trim() ? `Para “${filtros.q.trim()}”` : 'Resumos filtrados'}</h2>
            <small>{filtrados.length} {filtrados.length === 1 ? 'resumo' : 'resumos'}</small>
            <button type="button" className="bbc-fileira__tudo" onClick={limpar}>Ver tudo</button>
          </div>
          {filtrados.length > 0 && <div className="bbc-grade">{filtrados.map((c) => cartao(c))}</div>}
        </>
      ) : (
        <>
          {erros.length > 0 && (
            <Fileira titulo="Cobre seus erros recentes" apoio="Os resumos que explicam as últimas questões que você errou.">
              {erros.map(({ c, cobre }) => cartao(c, `cobre ${cobre} ${cobre === 1 ? 'erro seu' : 'erros seus'}`))}
            </Fileira>
          )}
          <Fileira titulo="Mais cobrados nas provas" apoio="Os capítulos com mais questões de prova, de todos os livros.">
            {cobrados.map((c) => cartao(c))}
          </Fileira>
          {areas.map((a) => (
            <Fileira key={a.slug} titulo={a.nome} apoio={`${a.itens.length} ${a.itens.length === 1 ? 'resumo' : 'resumos'}`} aoVerTudo={() => mudar({ area: a.slug })}>
              {a.itens.slice(0, MAX_FILEIRA).map((c) => cartao(c))}
            </Fileira>
          ))}
        </>
      )}
    </section>
  )
}

/** Uma fileira: o título, "Ver tudo" e os cartões deslizando para o lado; no computador, as setas nas pontas. */
function Fileira({ titulo, apoio, aoVerTudo, guia, largo = false, children }: { titulo: string; apoio?: string; aoVerTudo?: () => void; guia?: string; largo?: boolean; children: ReactNode }) {
  const trilho = useRef<HTMLDivElement>(null)
  const [pontas, definirPontas] = useState({ inicio: true, fim: false })
  const medir = () => {
    const t = trilho.current
    if (t) definirPontas({ inicio: t.scrollLeft < 8, fim: t.scrollLeft + t.clientWidth >= t.scrollWidth - 8 })
  }
  useEffect(() => {
    medir()
    const t = trilho.current
    const ro = typeof ResizeObserver !== 'undefined' && t ? new ResizeObserver(medir) : null
    if (ro && t) { ro.observe(t); if (t.firstElementChild) ro.observe(t.firstElementChild) }
    window.addEventListener('resize', medir)
    return () => { ro?.disconnect(); window.removeEventListener('resize', medir) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const rolar = (lado: number) => { const t = trilho.current; if (t) t.scrollBy({ left: lado * t.clientWidth * 0.85, behavior: semMovimento() ? 'auto' : 'smooth' }) }
  return (
    <section className={`bbc-fileira${largo ? ' bbc-fileira--larga' : ''}`} aria-label={titulo} data-guia={guia}>
      <div className="bbc-fileira__cabeca">
        <h2>{titulo}</h2>
        {apoio && <small>{apoio}</small>}
        {aoVerTudo && <button type="button" className="bbc-fileira__tudo" onClick={aoVerTudo}>Ver tudo</button>}
      </div>
      <div className="bbc-fileira__janela">
        {!pontas.inicio && <button type="button" className="bbc-seta bbc-seta--esq" aria-label="Ver os anteriores" onClick={() => rolar(-1)}><Icone nome="esquerda" tamanho={20} /></button>}
        <div ref={trilho} className="bbc-fileira__trilho" onScroll={medir}>{children}</div>
        {!pontas.fim && <button type="button" className="bbc-seta bbc-seta--dir" aria-label="Ver os próximos" onClick={() => rolar(1)}><Icone nome="direita" tamanho={20} /></button>}
      </div>
    </section>
  )
}

/** Um resumo como capa de livro: o couro na cor da obra, a lombada na cor da área, o número do capítulo e o título na horizontal. */
function CartaoResumo({ c, l, extra }: { c: ResumoCapitulo; l?: Leitura; extra?: string }) {
  const estado = estadoLeitura(l)
  const pct = pctLido(l)
  const n = numeroCapitulo(c)
  const estilo = { '--capa': corDaCapa(c.livro), '--area': corDaArea(c.especialidade) } as CSSProperties
  return (
    <a className={`bbc-cartao bbc-cartao--${estado}`} href={href(`/resumos/${c.id}`)} data-cap={c.id} style={estilo}
      aria-label={`${c.titulo}, ${nomeCurtoLivro(c.livro)}${n === Number.MAX_SAFE_INTEGER ? '' : `, capítulo ${n}`}, ${c.minutos} minutos${estado === 'concluido' ? ', lido' : estado === 'andamento' ? `, ${pct}% lido` : ''}`}>
      <span className="bbc-capa" aria-hidden="true">
        <span className="bbc-capa__livro">{apelidoLivro(c.livro)}</span>
        {n !== Number.MAX_SAFE_INTEGER && <span className="bbc-capa__num">{n}</span>}
        <span className="bbc-capa__titulo">{c.titulo}</span>
        <span className="bbc-capa__area">{nomeArea(c.especialidade)}</span>
        {estado === 'concluido' && <span className="bbc-capa__lido"><Icone nome="certo" tamanho={14} /></span>}
        {estado === 'andamento' && <span className="bbc-capa__prog"><i style={{ width: `${pct}%` }} /></span>}
      </span>
      <span className="bbc-info">
        <small>{c.minutos} min · {c.questoes.length} {c.questoes.length === 1 ? 'questão' : 'questões'}</small>
        {extra && <small className="bbc-info__extra">{extra}</small>}
      </span>
    </a>
  )
}

/** "Continuar lendo": a capa pequena, o título, a parte em que parou e o quanto já foi lido. */
function CartaoContinuar({ c, l }: { c: ResumoCapitulo; l?: Leitura }) {
  const pct = pctLido(l)
  const parou = parouEm(c, l)
  const estilo = { '--capa': corDaCapa(c.livro), '--area': corDaArea(c.especialidade) } as CSSProperties
  return (
    <a className="bbc-continuar" href={href(`/resumos/${c.id}`)} style={estilo} aria-label={`Continuar ${c.titulo}, ${pct}% lido${parou ? `, parou em ${parou}` : ''}`}>
      <span className="bbc-capa bbc-capa--mini" aria-hidden="true"><span className="bbc-capa__livro">{apelidoLivro(c.livro)}</span><span className="bbc-capa__titulo">{c.titulo}</span></span>
      <span className="bbc-continuar__texto">
        <small>{nomeCurtoLivro(c.livro)}</small>
        <b>{c.titulo}</b>
        <span>{parou ? `Parou em: ${parou}` : 'Continue de onde parou'}</span>
        <span className="bbc-continuar__pe"><span className="bbc-barra"><i style={{ width: `${pct}%` }} /></span><b className="numerico">{pct}%</b></span>
      </span>
    </a>
  )
}
