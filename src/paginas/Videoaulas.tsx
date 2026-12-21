import { lazy, Suspense, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { recurso } from '../config'
import { usarPeriodo, type Periodo } from '../estado/aparencia'
import { href, navegar } from '../util/rotas'
import { CorujaPixel, type EstadoCoruja } from '../biblioteca/sala/CorujaPixel'
import { EsperaPixel } from '../componentes/EsperaPixel'
import {
  AREAS, AULAS, CENA_TOPO, areaDe, buscar, liberado, caminhoCena, capituloEm, destacar, duracaoTotal, minutos, normalizar, relogio, videosNoAr,
  type Area, type Aula, type ItemPrateleira, type Resultado,
} from '../videoaulas/catalogo'
import { AvisoIA, SeloIA } from '../videoaulas/AvisoIA'
import { fracaoVista, usarAvisos, usarProgressoVideoaulas, type ProgressoAula } from '../videoaulas/progresso'
import { questoesDoVideo, usarTreinarQuestoes } from '../videoaulas/EstudeOTema'
import { FRASES_TOPO, usarSorteio, usarSugestoes } from '../videoaulas/sorteio'
import { resumosDosSubtemas, usarIndiceBiblioteca } from '../biblioteca/recomendar'
import '../estilos/paginas/Videoaulas.css'

const AulaVideo = lazy(() => import('../videoaulas/AulaVideo'))

// Um toque explícito no play vale só para a próxima navegação nesta aba.
// Acesso por link, busca ou página recarregada continua sem solicitar o YouTube.
let reproducao: { slug: string; ate: number } | undefined
function consumirPlay(slug: string) {
  const pedido = reproducao
  reproducao = undefined
  return pedido?.slug === slug && Date.now() < pedido.ate
}

// O retorno pertence a esta navegação. Entrar por um link externo não recupera buscas de outra visita.
type Origem = { url: string; cartao?: string; busca?: string; resultado?: number; novo: boolean; y: number }

/** Videoteca interativa. O capítulo em foco define a imagem de prévia e o início da reprodução. */
export function Videoaulas({ segmentos, consulta }: { segmentos: string[]; consulta: URLSearchParams }) {
  const [origem, lembrar] = useState<Origem>()
  const slug = segmentos[1]
  if (slug) {
    const aula = AULAS[slug]
    if (!aula) return <AulaNaoEncontrada />
    const t = Number(consulta.get('t'))
    return <Suspense fallback={<EsperaPixel rotulo="Abrindo o vídeo" />}><AulaVideo key={slug} aula={aula} voltar={origem?.url} consumirPlay={consumirPlay} inicioPedido={Number.isFinite(t) && consulta.has('t') ? t : null} /></Suspense>
  }
  return <Videoteca consulta={consulta} origem={origem} lembrar={lembrar} />
}

function AulaNaoEncontrada() {
  return (
    <section className="va va-vazio-pagina">
      <h1>Este vídeo não está aqui.</h1>
      <p>O endereço pode ter mudado. Os vídeos publicados estão na página de vídeos.</p>
      <a className="va-botao va-botao--verde" href={href('/videos')}>Ver os vídeos</a>
    </section>
  )
}

const imagem = (caminho: string) => recurso(caminho)
/** A imagem do cartão: a capa do YouTube (Tales, 09/12/2026); continuando de onde parou, o quadro do capítulo. */
const capaDoCartao = (aula: Aula, cap: { miniatura?: string }, continuando: boolean) =>
  aula.capa && !continuando ? imagem(`videoaulas/${aula.slug}/${aula.capa}`) : cap.miniatura ? imagem(`videoaulas/${aula.slug}/${cap.miniatura}`) : undefined
/** Ordem de saída dos que ainda vêm (1 = o próximo a sair), pela posição na fila. */
const ORDEM_EM_BREVE = new Map(AREAS.flatMap((a) => a.aulas).filter((x) => !liberado(x)).sort((a, b) => a.fila - b.fila).map((x, i) => [x.fila, i + 1]))

/**
 * Tales (01/12/2026): a seção mostra só os vídeos que já saíram no YouTube; os que ainda vêm ficam escondidos (sem
 * cartão "Em breve" nem fileira "Próximos a sair"). O catálogo (e o painel) continua com a fila inteira.
 */
const publicado = (x: ItemPrateleira) => !!x.slug && liberado(x) && !!AULAS[x.slug].youtubeId
const AREAS_NO_AR: Area[] = AREAS.map((a) => ({ ...a, aulas: a.aulas.filter(publicado) })).filter((a) => a.aulas.length > 0)
const areaNoAr = (id: string) => AREAS_NO_AR.find((a) => a.id === id)
/** Os vídeos no YouTube, do último postado para o primeiro (catalogo.ts, pela data em que entraram no ar). */
const NO_AR = videosNoAr()

function Videoteca({ consulta, origem, lembrar }: { consulta: URLSearchParams; origem?: Origem; lembrar: (o: Origem) => void }) {
  const filtro = consulta.get('area') ?? ''
  const ordem = consulta.get('ordem') ?? 'novos'
  const estado = consulta.get('estado') ?? ''
  const termo = consulta.get('q') ?? ''
  const [retorno] = useState(origem)
  const [preferirNovo, definirNovo] = useState(retorno?.novo ?? false)
  const periodo = usarPeriodo()
  const [mapa] = usarProgressoVideoaulas()
  const [avisos, definirAvisos] = usarAvisos()
  const area = filtro ? areaNoAr(filtro) : undefined
  const catalogo = useRef<HTMLElement>(null)

  const explorar = () => catalogo.current?.scrollIntoView({ behavior: movimentoReduzido() ? 'auto' : 'smooth', block: 'start' })
  function atualizar(campos: Record<string, string>) {
    const q = new URLSearchParams(consulta)
    for (const [chave, valor] of Object.entries(campos)) {
      if (valor) q.set(chave, valor)
      else q.delete(chave)
    }
    navegar(q.size ? '/videos?' + q : '/videos', true)
  }
  const escolherArea = (id: string) => {
    atualizar({ area: id !== filtro ? id : '' })
    explorar()
  }
  function registrar(e: MouseEvent<HTMLDivElement>) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
    const alvo = (e.target as Element).closest<HTMLElement>('a[href^="#/videos/"], .va-resultado')
    if (!alvo) return
    const resultado = alvo.classList.contains('va-resultado')
    lembrar({
      url: location.hash.slice(1), novo: preferirNovo, y: window.scrollY,
      cartao: alvo.dataset.cartao,
      busca: resultado ? document.querySelector<HTMLInputElement>('.va-busca input')?.value : undefined,
      resultado: resultado ? Number(alvo.dataset.resultado) : undefined,
    })
  }
  useEffect(() => {
    if (!retorno && !location.hash.includes('?')) return
    const quadro = requestAnimationFrame(() => {
      if (!retorno) { catalogo.current?.scrollIntoView(); return }
      const alvo = retorno.cartao
        ? document.querySelector<HTMLElement>(`[data-cartao="${CSS.escape(retorno.cartao)}"]`)
        : retorno.resultado !== undefined ? document.querySelector<HTMLElement>(`[data-resultado="${retorno.resultado}"]`) : null
      if (alvo) {
        // Os resultados ficam ocultos enquanto a busca não tem foco.
        if (retorno.resultado !== undefined) document.querySelector<HTMLInputElement>('.va-busca input')?.focus({ preventScroll: true })
        alvo.focus({ preventScroll: true })
        alvo.scrollIntoView({ block: 'center', inline: 'nearest' })
      } else if (retorno.cartao) catalogo.current?.scrollIntoView()
      else window.scrollTo(0, retorno.y)
    })
    return () => cancelAnimationFrame(quadro)
  }, [retorno])
  const alternarAviso = (chave: string) => definirAvisos((l) => l.includes(chave) ? l.filter((k) => k !== chave) : [...l, chave])

  const noAr = NO_AR
  const ultimo = noAr[0]
  // Continuar assistindo (como na Netflix): os vídeos começados e não terminados, o mais recente primeiro.
  const continuar = useMemo(() => noAr.filter((v) => { const p = mapa[v.slug]; return p && p.t > 5 && fracaoVista(v, p) < 0.97 })
    .sort((a, b) => (mapa[b.slug]?.em ?? 0) - (mapa[a.slug]?.em ?? 0)), [noAr, mapa])
  const cartao = (a: Area, x: ItemPrateleira, largo = false) => (
    <CartaoVideo key={x.slug ?? x.fila} area={a} item={x} periodo={periodo} progresso={x.slug ? mapa[x.slug] : undefined}
      avisando={avisos.includes(`fila-${x.fila}`)} aoAvisar={() => alternarAviso(`fila-${x.fila}`)} largo={largo} />
  )

  const areas = useMemo(() => {
    const palavras = normalizar(termo.trim()).split(/\s+/)
    return AREAS_NO_AR.map(a => ({ ...a, aulas: a.aulas.filter(item => {
      const v = AULAS[item.slug!]
      const p = mapa[v.slug]
      const situacao = fracaoVista(v, p) >= .97 ? 'vistos' : p && p.t > 5 ? 'iniciados' : 'novos'
      if (estado && estado !== situacao) return false
      const texto = normalizar([v.titulo, 'vídeo', v.numero, a.nome, ...v.provas].join(' '))
      return palavras.every(t => texto.includes(t))
    }) }))
  }, [termo, estado, mapa])
  const lista = useMemo(() => {
    const itens = areas.filter(a => !area || area.id === a.id).flatMap(a => a.aulas.map(item => ({ a, item, video: AULAS[item.slug!] })))
    if (ordem === 'curtos') itens.sort((x,y) => duracaoTotal(x.video) - duracaoTotal(y.video))
    else if (ordem !== 'areas') itens.sort((x,y) => NO_AR.indexOf(x.video) - NO_AR.indexOf(y.video))
    return itens
  }, [areas, area, ordem])
  const quantidade = areas.reduce((n,a) => n + a.aulas.length, 0)
  const limpar = () => atualizar({ area:'', estado:'', q:'' })
  const retomar = continuar[0]
  const alternar = retomar && retomar !== ultimo
  const frase = usarSorteio('frase', FRASES_TOPO)
  return (
    <div className="va va-videoteca" onClickCapture={registrar}>
      <header className="va-mast">
        <h1>Vídeos</h1>
        <button type="button" onClick={() => { limpar(); explorar() }}>Ver os {noAr.length} vídeos ↓</button>
        <Busca inicial={retorno?.busca} />
      </header>
      {alternar && (
        <div className="va-modo">
          <button type="button" aria-pressed={!preferirNovo} onClick={() => definirNovo(false)}>Continuar assistindo</button>
          <button type="button" aria-pressed={preferirNovo} onClick={() => definirNovo(true)}>Mais recente</button>
        </div>
      )}
      {alternar && !preferirNovo
        ? <Estreia aula={retomar} key={retomar.slug} progresso={mapa[retomar.slug]} />
        : ultimo && <Estreia aula={ultimo} key={ultimo.slug} progresso={mapa[ultimo.slug]} />}

      {continuar.length > 0 && (
        <Fileira titulo="Continuar assistindo" apoio="Do ponto em que você parou, em qualquer aparelho.">
          {continuar.map((v) => cartao(areaDe(v.area)!, { fila: v.fila ?? 0, titulo: v.titulo, slug: v.slug, numero: v.numero }, true))}
        </Fileira>
      )}

      <section ref={catalogo} className="va-secao va-catalogo" aria-labelledby="va-catalogo">
        <div className="va-organizar">
          <h2 id="va-catalogo">Explorar vídeos</h2>
          <input type="search" aria-label="Filtrar vídeos por título, prova ou número" placeholder="Título, prova ou número" value={termo}
            onChange={e => atualizar({ q: e.target.value })} />
          <select aria-label="Filtrar por área" className="va-area-compacta" value={area?.id ?? ''} onChange={e=>escolherArea(e.target.value)}>
            <option value="">Todas as áreas ({quantidade})</option>
            {areas.map(a=><option key={a.id} disabled={!a.aulas.length} value={a.id}>{a.nome} ({a.aulas.length})</option>)}
          </select>
          <select aria-label="Filtrar por progresso" value={estado} onChange={e=>atualizar({ estado:e.target.value })}>
            <option value="">Progresso</option>
            <option value="novos">Não iniciados</option>
            <option value="iniciados">Em andamento</option>
            <option value="vistos">Concluídos</option>
          </select>
          <select aria-label="Organizar vídeos" value={ordem} onChange={e=>atualizar({ ordem:e.target.value === 'novos' ? '' : e.target.value })}>
            <option value="novos">Mais recentes</option>
            <option value="curtos">Mais curtos</option>
            <option value="areas">Por área</option>
          </select>
        </div>
        <div className="va-filtros" role="group" aria-label="Filtrar por área">
          <button type="button" className="va-filtro" aria-pressed={!area} onClick={() => escolherArea('')}>Tudo <small>{quantidade}</small></button>
          {areas.map(a => <button key={a.id} type="button" className="va-filtro" disabled={!a.aulas.length && area?.id !== a.id} aria-pressed={area?.id === a.id} onClick={() => escolherArea(a.id)}>{a.nome} <small>{a.aulas.length}</small></button>)}
        </div>
        <div className="va-contagem">
          <span role="status">{!lista.length ? 'Nenhum vídeo com esses filtros.' : <>
            {lista.length} {lista.length === 1 ? 'vídeo' : 'vídeos'}{area && ' de ' + area.nome} · {minutos(lista.reduce((s,x) => s + duracaoTotal(x.video),0))}
          </>}</span>
          {(area || estado || termo) && <button type="button" onClick={limpar}>Limpar filtros</button>}
        </div>
        {area || ordem !== 'areas' ? (
          <>
            <div className="va-grade">{lista.map(({a,item}) => cartao(a,item))}</div>
          </>
        ) : (
          <>
            {areas.filter(a => a.aulas.length).map((a) => (
              <Fileira key={a.id} titulo={a.nome} apoio={`${a.aulas.length} ${a.aulas.length === 1 ? 'vídeo' : 'vídeos'}`} aoVerTudo={() => escolherArea(a.id)}>
                {a.aulas.map((x) => cartao(a, x))}
              </Fileira>
            ))}
          </>
        )}
        {lista.length > 4 && <button type="button" className="va-refiltrar" onClick={explorar}>Voltar aos filtros ↑</button>}
      </section>
      <ComoFunciona aulas={noAr} frase={frase} />
    </div>
  )
}

function movimentoReduzido() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/**
 * Uma fileira como na Netflix: o título, "Ver tudo" e os cartões deslizando para o lado; no computador, as setas
 * aparecem nas pontas quando há mais para ver.
 */
function Fileira({ titulo, apoio, aoVerTudo, children }: { titulo: string; apoio?: string; aoVerTudo?: () => void; children: ReactNode }) {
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
  const rolar = (lado: number) => {
    const t = trilho.current
    if (t) t.scrollBy({ left: lado * t.clientWidth * 0.85, behavior: movimentoReduzido() ? 'auto' : 'smooth' })
  }
  return (
    <section className="va-fileira" aria-label={titulo}>
      <div className="va-fileira__cabeca">
        <h3>{titulo}</h3>
        {apoio && <small>{apoio}</small>}
        {aoVerTudo && <button type="button" className="va-fileira__tudo" onClick={aoVerTudo}>Ver tudo</button>}
      </div>
      <div className="va-fileira__janela">
        {!pontas.inicio && <button type="button" className="va-fileira__seta va-fileira__seta--esq" aria-label="Ver os anteriores" onClick={() => rolar(-1)}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg></button>}
        <div ref={trilho} className="va-fileira__trilho" onScroll={medir}>{children}</div>
        {!pontas.fim && <button type="button" className="va-fileira__seta va-fileira__seta--dir" aria-label="Ver os próximos" onClick={() => rolar(1)}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5.5 16 12l-6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg></button>}
      </div>
    </section>
  )
}

const ENQUADRES = ['50% 60%', '20% 55%', '80% 50%', '35% 40%', '65% 70%', '10% 65%', '90% 40%']

/**
 * O cartão de um vídeo, como no YouTube: a capa 16:9 com a duração no canto e, embaixo, o título e uma linha de
 * informação. O que está no ar abre o vídeo (com a barra do quanto já foi visto); o que vem por aí mostra a capa do
 * cenário da área, o selo "Em breve" com a ordem de saída e o sininho do "Avise-me".
 */
function CartaoVideo({ area, item, periodo, progresso, avisando, aoAvisar, largo = false }: {
  area: Area; item: ItemPrateleira; periodo: Periodo; progresso?: ProgressoAula; avisando: boolean; aoAvisar: () => void; largo?: boolean
}) {
  if (item.slug && liberado(item)) {
    const aula = AULAS[item.slug]
    const fracao = fracaoVista(aula, progresso)
    const concluido = fracao >= .97
    const t = concluido ? 0 : progresso?.t ?? 0
    const cap = t > 5 ? capituloEm(aula, t) : aula.capitulos.find((c) => c.miniatura && c.n > 1) ?? aula.capitulos[0]
    const pct = Math.round(fracao * 100)
    const destino = `/videos/${aula.slug}${concluido ? '?t=0' : t > 5 ? `?t=${Math.floor(t)}` : ''}`
    return (
      <a className={`va-cartao${largo ? ' va-cartao--largo' : ''}`} data-cartao={`${largo ? 'retomar' : 'acervo'}-${aula.slug}`} href={href(destino)}>
        <span className="va-cartao__capa">
          {capaDoCartao(aula, cap, t > 5) && <img src={capaDoCartao(aula, cap, t > 5)} alt="" width={320} height={180} loading="lazy" decoding="async" />}
          <span className="va-cartao__play" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 14 14"><path d="M3 1l10 6-10 6z" fill="currentColor" /></svg></span>
          {pct > 0 && <span className="va-cartao__prog"><i style={{ width: `${pct}%` }} /></span>}
        </span>
        <span className="va-cartao__info">
          <span className="va-dados-video">Vídeo {aula.numero}<span>{concluido ? `Concluído · ${relogio(duracaoTotal(aula))}` : t > 5 ? `${relogio(t)} de ${relogio(duracaoTotal(aula))}` : relogio(duracaoTotal(aula))}</span></span>
          <b>{aula.titulo}</b>
          <small>{largo && t > 5 ? `Capítulo ${cap.n}: ${cap.titulo}` : `${area.nome} · ${aula.capitulos.length} capítulos · ${aula.provas.join(' e ')}`}</small>
        </span>
      </a>
    )
  }
  const ordem = ORDEM_EM_BREVE.get(item.fila) ?? 0
  const enquadre = ENQUADRES[item.fila % ENQUADRES.length]
  return (
    <div className="va-cartao va-cartao--breve">
      <span className="va-cartao__capa">
        <img src={imagem(caminhoCena(area.cena, periodo))} alt="" width={320} height={180} loading="lazy" decoding="async" style={{ objectPosition: enquadre }} />
        <span className="va-cartao__tema" aria-hidden="true">{item.titulo}</span>
        <span className="va-cartao__selo">{ordem === 1 ? 'Próximo a sair' : 'Em breve'}</span>
        {ordem > 0 && <span className="va-cartao__ordem" aria-label={`${ordem}º na fila`}>#{ordem}</span>}
      </span>
      <span className="va-cartao__info">
        <b>{item.titulo}</b>
        <small>{area.nome} · {ordem ? `${ordem}º na fila de gravação` : 'em breve'}</small>
        <button type="button" className="va-cartao__avise" aria-pressed={avisando} onClick={aoAvisar}
          aria-label={`${avisando ? 'Cancelar o aviso de' : 'Avise-me quando sair'} ${item.titulo}`} title={avisando ? 'Vamos avisar quando sair' : 'Avise-me quando sair'}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zM10 19a2 2 0 0 0 4 0" fill={avisando ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          </svg>
        </button>
      </span>
    </div>
  )
}

/**
 * O vídeo no ar em destaque, como uma estreia: a capa grande, o que a pessoa já viu, os três caminhos (assistir,
 * questões, resumo) e a fita dos capítulos, cada um com a miniatura, o tempo e o "visto".
 */
function Estreia({ aula, progresso }: { aula: Aula; progresso?: ProgressoAula }) {
  const area = areaDe(aula.area)
  const fracao = fracaoVista(aula, progresso)
  const pct = Math.round(fracao * 100)
  const concluido = fracao >= .97
  const t = concluido ? 0 : progresso?.t ?? 0
  const caps = aula.capitulos.filter(c => !c.emProducao)
  const [escolha, marcar] = useState<number | undefined>()
  const cap = caps.find(c => c.n === escolha) ?? capituloEm(aula,t)
  const inicio = escolha === undefined && t > 5 ? t : cap.inicio
  const total = duracaoTotal(aula)
  const questoes = useMemo(() => questoesDoVideo(aula), [aula])
  const { treinar, portaoConta } = usarTreinarQuestoes()
  const biblioteca = usarIndiceBiblioteca()
  const resumo = useMemo(() => resumosDosSubtemas(biblioteca, aula.subtemas ?? [])[0], [biblioteca, aula.subtemas])
  const destino = href(`/videos/${aula.slug}?t=${inicio.toFixed(2)}`)
  const vistos = progresso?.vistos ?? []
  const fita = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const lista = fita.current
    const item = lista?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (lista && item) lista.scrollTo({ left:item.offsetLeft - (lista.clientWidth-item.clientWidth)/2, behavior: movimentoReduzido() ? 'instant' : 'smooth' })
  }, [cap.n])
  const indice = caps.indexOf(cap)
  const retomar = t > 5 && escolha === undefined
  const quadro = capaDoCartao(aula,cap,retomar || escolha !== undefined)
  function prepararPlay(e: MouseEvent<HTMLAnchorElement>) {
    if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
      reproducao = { slug: aula.slug, ate: Date.now() + 10000 }
    }
  }
  return (
    <article className="va-cinema">
      <div className="va-cena">
        <a className="va-poster" href={destino} onClick={prepararPlay} aria-label={`Tocar ${aula.titulo} em ${relogio(inicio)}`}>
          {quadro && <img src={quadro} width={640} height={360} alt="" />}
          <span className="va-poster__play" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 20 20"><path d="M4 2L18 10L4 18Z" fill="currentColor" /></svg>
          </span>
          {pct>0 && <span className="va-poster__progresso" style={{width:pct+'%'}} />}
        </a>
        <div className="va-ficha">
          <span className="va-chamada">{concluido ? 'Concluído' : t > 5 ? 'Em andamento' : 'Mais recente'} · Vídeo {aula.numero}</span>
          <h2>{aula.titulo}</h2>
          <p>{area?.nome} · {aula.provas.join(' e ')} · {minutos(total)}</p>
          <div className="va-ponto" aria-live="polite">
            <span>Capítulo {cap.n} de {caps.length} · {relogio(cap.duracao)}</span>
            <strong>{cap.titulo}</strong>
            {t > 5 && <button type="button" onClick={()=>marcar(undefined)}>{pct}% visto · Retomar em {relogio(t)}</button>}
          </div>
          <a className="va-play" href={destino} onClick={prepararPlay}>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1l10 6-10 6z" fill="currentColor" /></svg>
            {retomar ? 'Continuar' : inicio > 0 ? 'Assistir capítulo' : concluido ? 'Assistir de novo' : 'Assistir agora'} <span>{relogio(inicio > 0 ? inicio : total)}</span>
          </a>
          <div className="va-acoes">
            {questoes.length > 0 && <button type="button" onClick={() => void treinar(questoes)}>{questoes.length === 1 ? 'Fazer 1 questão' : `Fazer ${questoes.length} questões`}</button>}
            {resumo && <a href={href(`/resumos/${resumo.id}`)}>Ler resumo <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16"><path d="M3 13 13 3 M4 3h9v9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></a>}
          </div>
          <SeloDoVideo />
        </div>
      </div>
      <div className="va-trilha">
        <strong>{caps.length} capítulos</strong>
        <span>{inicio > 0 ? relogio(total-inicio)+' restantes' : relogio(total)+' no total'}</span>
        <button type="button" disabled={indice<=0} aria-label="Capítulo anterior" onClick={() => marcar(caps[indice-1].n)}>‹</button>
        <button type="button" disabled={indice>=caps.length-1} aria-label="Próximo capítulo" onClick={() => marcar(caps[indice+1].n)}>›</button>
      </div>
      <div className="va-tempos">
        {caps.map(c=><button key={c.n} type="button" style={{flexGrow:c.duracao}} aria-label={`Ir a ${relogio(c.inicio)} · ${c.titulo}`} title={c.titulo} aria-pressed={c===cap} onClick={()=>marcar(c.n)}>
          {c===cap && <i style={{left:100*(inicio-cap.inicio)/cap.duracao+'%'}}/>}
        </button>)}
      </div>
      <div ref={fita} className="va-fotogramas" role="group" aria-label="Escolher capítulo">
        {caps.map(c=>(
          <button type="button" key={c.n} aria-pressed={c===cap} onClick={()=>marcar(c.n)}>
            <span>{c.miniatura && <img src={imagem(`videoaulas/${aula.slug}/${c.miniatura}`)} alt="" width={160} height={90} decoding="async" />}
            <i>{String(c.n).padStart(2,'0')}</i>
            <small>{vistos.includes(c.n) ? '✓ ' : ''}{relogio(c.duracao)}</small></span>
            <b>{c.titulo}</b>
            {c.questoes.length>0 && <em>{c.questoes.length} {c.questoes.length===1?'questão':'questões'}</em>}
          </button>
        ))}
      </div>
      {portaoConta}
    </article>
  )
}

/** Conjunto "**negrito**" → <b>. */
function comNegrito(texto: string) {
  return texto.split(/\*\*(.+?)\*\*/g).map((parte, i) => (i % 2 ? <b key={i}>{parte}</b> : parte))
}

/**
 * "Como funciona" (Tales, 07/12/2026: "vender melhor os vídeos na página inicial dos vídeos, como funciona"). Os quatro
 * passos do que o vídeo faz de diferente, cada um com a coruja numa pose, os números do que já está no ar e o aviso de
 * que os vídeos são feitos com inteligência artificial, por extenso e em destaque.
 */
const PASSOS: { estado: EstadoCoruja; titulo: string; texto: ReactNode }[] = [
  { estado: 'claquete', titulo: 'O tema inteiro, em capítulos', texto: <>Cada vídeo segue a ordem do que <b>mais cai na prova</b>, capítulo por capítulo. Pule direto para o que você precisa.</> },
  { estado: 'anotando', titulo: 'Pausa e responde', texto: <>Na hora da questão, o vídeo <b>pausa sozinho</b> e abre a questão real da prova, com o gabarito. Depois, volta de onde parou.</> },
  { estado: 'livro', titulo: 'Treine e leia em seguida', texto: <>No fim, as <b>questões do vídeo</b> numa sessão do Treinar e o <b>trecho do resumo</b> que ensina cada uma.</> },
  { estado: 'fones', titulo: 'Continue em qualquer aparelho', texto: <>O ponto em que você parou fica <b>salvo na conta</b>: comece no celular do plantão e termine no computador.</> },
]

function ComoFunciona({ aulas, frase }: { aulas: Aula[]; frase: typeof FRASES_TOPO[number] }) {
  if (!aulas.length) return null
  const segundos = aulas.reduce((n, a) => n + duracaoTotal(a), 0)
  const capitulos = aulas.reduce((n, a) => n + a.capitulos.length, 0)
  const horas = Math.max(1, Math.round(segundos / 3600))
  return (
    <section className="va-secao va-como" aria-labelledby="va-como">
      <div className="va-secao__topo">
        <div>
          <span className="va-rotulo">Como funciona</span>
          <h2 id="va-como">{frase.titulo}</h2>
          <p className="va-como__apoio">{comNegrito(frase.apoio)}</p>
        </div>
        <ul className="va-como__numeros" aria-label="O que já está no ar">
          <li><b>{aulas.length}</b> {aulas.length === 1 ? 'vídeo' : 'vídeos'}</li>
          <li><b>{capitulos}</b> capítulos</li>
          <li><b>{horas} h</b> de vídeo</li>
        </ul>
      </div>
      <ol className="va-como__passos">
        {PASSOS.map((p, i) => (
          <li key={p.titulo} className="va-como__passo">
            <span className="va-como__cena" aria-hidden="true"><CorujaPixel estado={p.estado} natal={false} /></span>
            <span className="va-como__n" aria-hidden="true">{i + 1}</span>
            <h3>{p.titulo}</h3>
            <p>{p.texto}</p>
          </li>
        ))}
      </ol>
      <AvisoIA plural classe="va-aviso-ia--como" />
    </section>
  )
}

function SeloDoVideo() {
  return <SeloIA classe="va-selo-ia--topo" detalhe="roteiro e narração" />
}

function Busca({ inicial = '' }: { inicial?: string }) {
  const [q, definirQ] = useState(inicial)
  const campo = useRef<HTMLInputElement>(null)
  const resultados = useMemo(() => buscar(q, 12, true), [q])
  const periodo = usarPeriodo()
  const sugestoes = usarSugestoes(NO_AR)
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable))) { e.preventDefault(); campo.current?.focus() }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])
  const abrir = (r: Resultado) => {
    if (r.slug) navegar(`/videos/${r.slug}${r.tipo !== 'aula' && r.t !== undefined ? `?t=${(r.t + 0.05).toFixed(2)}` : ''}`)
  }
  return (
    <div className="va-busca" onKeyDown={e => {
      if (e.key === 'Escape') { e.preventDefault(); (e.target as HTMLElement).blur(); return }
      if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) return
      const itens = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('.va-resultado'))
      if (!itens.length) return
      if (e.key === 'Enter') {
        if (e.target === campo.current) { e.preventDefault(); itens[0].click() }
        return
      }
      e.preventDefault()
      const i = itens.indexOf(e.target as HTMLButtonElement)
      const proximo = e.key === 'ArrowDown' ? i+1 : i === -1 ? itens.length-1 : i-1
      ;(itens[proximo] ?? campo.current)?.focus()
    }}>
      <label className="va-busca__campo">
        <span className="so-leitor">Buscar nos vídeos</span>
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M13 13l5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        <input ref={campo} type="search" value={q} onChange={(e) => definirQ(e.target.value)} autoComplete="off" enterKeyHint="search"
          placeholder="Buscar tema ou frase" />
        <kbd aria-hidden="true">/</kbd>
      </label>
      {!q && (
        <div className="va-busca__sugestoes"><span>Experimente:</span>
          {sugestoes.map((s) => <button key={s} type="button" onClick={() => { definirQ(s); campo.current?.focus() }}>{s}</button>)}
        </div>
      )}
      <div className="va-busca__resultados" aria-live="polite">
        {q.trim().length >= 2 && !resultados.length && <p className="va-busca__vazio">Nada com “{q.trim()}” ainda. Tente outra palavra.</p>}
        {resultados.map((r, i) => {
          const [antes, trecho, depois] = r.tipo === 'fala' ? destacar(r.titulo, r.marca) : [r.titulo, '', '']
          const aula = r.slug && AULAS[r.slug]
          const mini = r.miniatura ?? (aula && aula.capa ? `videoaulas/${aula.slug}/${aula.capa}` : undefined)
          const capa = mini ? imagem(mini) : imagem(caminhoCena(areaDe(r.area)?.cena ?? CENA_TOPO, periodo))
          return (
            <button key={i} data-resultado={i} type="button" className="va-resultado" disabled={!r.slug} onClick={() => abrir(r)}>
              <img src={capa} alt="" width={96} height={54} loading="lazy" decoding="async" />
              <span>
                <b>{r.tipo === 'fala' ? '“' : ''}{antes}{trecho && <mark>{trecho}</mark>}{depois}{r.tipo === 'fala' ? '”' : ''}</b>
                <small>{r.apoio}</small>
              </span>
              {r.slug && <span className="va-resultado__ir" aria-hidden="true">{r.t ? relogio(r.t) : 'Abrir'}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
