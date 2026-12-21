import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { recurso } from '../config'
import { usarConta } from '../conta/ContextoConta'
import { usarPremium } from '../conta/premium'
import { Carregando } from '../componentes/Estados'
import { AREAS_TREINO, FILTROS_VAZIOS } from '../dados/tipos'
import { usarPeriodo } from '../estado/aparencia'
import { usarSessao } from '../estado/sessao'
import { href, navegar } from '../util/rotas'
import {
  anotarVista, carregarFicha, carregarIndice, corDe, COR_GRAVIDADE, figura, Rico, semMarcas, usarCarga,
  type Extra, type Ficha, type ItemIndice, type Livro, type Tipo,
} from '../classificacoes/dados'
import '../estilos/paginas/Classificacoes.css'

/**
 * Classificações (Tales, 08/12/2026): o índice (#/classificacoes) e a página de cada classificação
 * (#/classificacoes/<id>), com as figuras recortadas dos livros. 10 abertas a todos; as outras, para assinantes.
 * Protótipo aprovado: ~/OrtoQuestoes-Biblioteca/prototipos/classificacoes (v2). Conteúdo: docs/classificacoes/ROTEIRO.md.
 */
export function Classificacoes({ segmentos }: { segmentos: string[] }) {
  const id = segmentos[1]
  return id ? <PaginaClassificacao key={id} id={id} /> : <IndiceClassificacoes />
}

/** Livros com recorte por tipo, primeiro o que desenha mais tipos (a mesa abre num livro que tem todos). */
const comRecortes = (c: Ficha) => c.livros.filter((l) => l.tipos && Object.keys(l.tipos).length)
  .sort((a, b) => Object.keys(b.tipos!).length - Object.keys(a.tipos!).length)
const rolarPara = (alvo: string) => document.getElementById(alvo)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** Tirinha de cores dos tipos (verde → vermelho). */
function Tiposmini({ gravidades }: { gravidades: number[] }) {
  return <span className="clf-tiposmini" aria-hidden="true">{gravidades.map((g, i) => <i key={i} style={{ background: corDe(g) }} />)}</span>
}

/* ===================================================== índice ===================================================== */

const PONTOS: { r: string; nome: string; left: string; top: string }[] = [
  { r: 'ombro', nome: 'Ombro', left: '72%', top: '18%' },
  { r: 'coluna', nome: 'Coluna', left: '50%', top: '31%' },
  { r: 'cotovelo', nome: 'Cotovelo', left: '80%', top: '37%' },
  { r: 'pelve', nome: 'Pelve', left: '50%', top: '43%' },
  { r: 'quadril', nome: 'Quadril', left: '68%', top: '51%' },
  { r: 'mao', nome: 'Mão e punho', left: '16%', top: '58%' },
  { r: 'joelho', nome: 'Joelho', left: '62%', top: '72%' },
  { r: 'pe', nome: 'Pé e tornozelo', left: '40%', top: '94%' },
]
const FILTROS = [
  { id: 'todas', nome: 'Todas' }, { id: 'adulto', nome: 'Adulto' },
  { id: 'crianca', nome: 'Criança' }, { id: 'cobradas', nome: 'Mais cobradas' },
] as const
type Filtro = typeof FILTROS[number]['id']

function IndiceClassificacoes() {
  const { dados, erro } = usarCarga(carregarIndice, 'indice')
  const periodo = usarPeriodo()
  const { premium } = usarPremium()
  const [termo, definirTermo] = useState('')
  const [filtro, definirFiltro] = useState<Filtro>('todas')
  const [regiaoAtiva, definirRegiaoAtiva] = useState<string | null>(null)
  const [previa, definirPrevia] = useState<{ item: ItemIndice; x: number; y: number } | null>(null)
  const busca = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey) return
      const alvo = e.target as HTMLElement | null
      if (alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.isContentEditable)) return
      e.preventDefault(); busca.current?.focus()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])

  const lista = dados?.classificacoes ?? []
  const corte = useMemo(() => {
    const qs = lista.map((c) => c.questoes).sort((a, b) => b - a)
    return qs[Math.floor(qs.length / 3)] ?? 0
  }, [lista])
  const visiveis = lista.filter((c) =>
    (filtro === 'todas' || (filtro === 'adulto' && c.publico === 'adulto')
      || (filtro === 'crianca' && c.publico === 'crianca') || (filtro === 'cobradas' && c.questoes >= Math.max(corte, 1)))
    && (!termo.trim() || normalizar(c.busca).includes(normalizar(termo.trim()))))
  const regioes = dados ? Object.keys(dados.regioes).filter((r) => visiveis.some((c) => c.regiao === r)) : []
  const questoes = lista.reduce((s, c) => s + c.questoes, 0)
  const livros = new Set(lista.flatMap((c) => c.livros)).size

  function irRegiao(r: string) {
    definirRegiaoAtiva(r)
    const sec = document.getElementById(`clf-regiao-${r}`)
    if (!sec) return
    sec.scrollIntoView({ behavior: 'smooth', block: 'start' })
    sec.classList.remove('clf-pisca'); void sec.offsetWidth; sec.classList.add('clf-pisca')
  }

  return (
    <div className="clf">
      <section className="clf-topo">
        <div className="clf-topo__arte">
          <img src={recurso(`pixel/paginas/atlas-${periodo}.webp`)} alt="" />
          <div className="clf-topo__texto">
            <span className="clf-rotulo">Classificações</span>
            <h1>Nunca mais confunda uma classificação</h1>
            <p>Cada classificação que cai na prova em <b>uma tela só</b>: os tipos lado a lado, como os grandes tratados desenham cada um, o que muda na conduta e um treino de <b>“qual é o tipo?”</b> para fixar.</p>
            {dados && <div className="clf-fatos">
              <div><strong>{lista.length}</strong>{lista.length === 1 ? 'classificação' : 'classificações'}</div>
              <div><strong>{livros}</strong>tratados comparados</div>
              <div><strong>{questoes}</strong>questões ligadas</div>
            </div>}
          </div>
        </div>
      </section>

      <div className="clf-busca">
        <label className="clf-busca__caixa">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input ref={busca} type="search" value={termo} onChange={(e) => definirTermo(e.target.value)}
            placeholder="Busque por autor, osso ou fratura: GARDEN, tálus, colo do fêmur..." aria-label="Buscar classificação" />
          <kbd>/</kbd>
        </label>
        <div className="clf-filtros" role="group" aria-label="Filtrar">
          {FILTROS.map((f) => <button key={f.id} type="button" className="clf-chip" aria-pressed={filtro === f.id} onClick={() => definirFiltro(f.id)}>{f.nome}</button>)}
        </div>
        {dados && <div className="clf-contagem"><b>{visiveis.length}</b> de {plural(lista.length, 'classificação', 'classificações')}</div>}
      </div>

      <div className="clf-indice">
        <aside className="clf-mapa" aria-label="Escolher região do corpo">
          <span className="clf-rotulo">Toque na região</span>
          <div className="clf-mapa__corpo">
            <img src={recurso('atlas3d/capa-esqueleto.webp')} alt="Esqueleto humano" />
            {PONTOS.map((p) => (
              <button key={p.r} type="button" className="clf-ponto" style={{ left: p.left, top: p.top }} aria-pressed={regiaoAtiva === p.r}
                disabled={!regioes.includes(p.r)} onClick={() => irRegiao(p.r)}>{p.nome}</button>
            ))}
          </div>
          <div className="clf-mapa__outras">
            {['crianca', 'geral', 'patologias'].filter((r) => regioes.includes(r)).map((r) => (
              <button key={r} type="button" className="clf-chip" aria-pressed={regiaoAtiva === r} onClick={() => irRegiao(r)}>{dados?.regioes[r]}</button>
            ))}
          </div>
        </aside>

        <div className="clf-indice__lista">
          {erro && <p className="clf-vazio">As classificações não carregaram. Confira a internet e tente de novo.</p>}
          {!dados && !erro && <Carregando linhas={6} />}
          {regioes.map((r) => {
            const itens = visiveis.filter((c) => c.regiao === r)
            return (
              <section key={r} className="clf-regiao" id={`clf-regiao-${r}`}>
                <div className="clf-regiao__cab"><h2>{dados?.regioes[r]}</h2><span>{plural(itens.length, 'classificação', 'classificações')}</span></div>
                {itens.map((c) => {
                  const travada = !c.gratis && !premium
                  return (
                    <a key={c.id} className={`clf-linha${travada ? ' clf-linha--travada' : ''}`} href={href(`/classificacoes/${c.id}`)}
                      onMouseEnter={(e) => definirPrevia({ item: c, x: e.clientX, y: e.clientY })}
                      onMouseMove={(e) => definirPrevia({ item: c, x: e.clientX, y: e.clientY })}
                      onMouseLeave={() => definirPrevia(null)}>
                      <div><div className="clf-linha__nome">{c.nome}</div><div className="clf-linha__oque">{c.oQue}</div></div>
                      <div className="clf-linha__meta"><Tiposmini gravidades={c.gravidades} /><span>{plural(c.tipos, 'tipo', 'tipos')}</span><span>{plural(c.questoes, 'questão', 'questões')}</span></div>
                      {travada && <span className="clf-selo-lock" role="img" aria-label="Para assinantes" title="Para assinantes" />}
                    </a>
                  )
                })}
              </section>
            )
          })}
          {dados && !visiveis.length && <p className="clf-vazio">Nenhuma classificação com esse nome. Tente o osso ou a fratura.</p>}
        </div>
      </div>

      {previa && (
        <div className="clf-previa" style={{ left: Math.min(previa.x + 18, window.innerWidth - 300), top: Math.min(previa.y + 18, window.innerHeight - 270) }} aria-hidden="true">
          {!previa.item.gratis && !premium
            ? <span className="clf-borrada"><img src={recurso(`classificacoes/${previa.item.capa}`)} alt="" draggable={false} /><span className="clf-borrada__selo">Só para assinantes</span></span>
            : <img src={recurso(`classificacoes/${previa.item.capa}`)} alt="" />}
          <b>{previa.item.nome}</b>
          <small>{plural(previa.item.tipos, 'tipo', 'tipos')} · {plural(previa.item.questoes, 'questão caiu', 'questões caíram')}</small>
        </div>
      )}
    </div>
  )
}

/* ============================================= página da classificação ============================================= */

interface Secao { id: string; nome: string; curto: string }

function PaginaClassificacao({ id }: { id: string }) {
  const { dados: c, erro } = usarCarga(() => carregarFicha(id), id)
  const { premium, carregado, logado } = usarPremium()
  const { sessao } = usarConta()
  const aberta = !!c && (c.gratis || premium)
  const usuario = sessao?.user.id
  const aberturaRegistrada = useRef<string | null>(null)

  useEffect(() => {
    if (!c) return
    document.title = `${c.nome}: ${c.oQue} | Classificações | Orto Questões`
  }, [c])
  useEffect(() => {
    const abertura = aberta && usuario ? `${usuario}/${id}` : null
    if (aberturaRegistrada.current === abertura) return
    aberturaRegistrada.current = abertura
    if (abertura) void anotarVista(id).catch(() => {
      if (aberturaRegistrada.current === abertura) aberturaRegistrada.current = null
    })
  }, [aberta, id, usuario])

  if (erro) return <div className="clf"><div className="clf-corpo clf-corpo--simples"><p className="clf-vazio">Classificação não encontrada. <a href={href('/classificacoes')}>Ver todas</a></p></div></div>
  if (!c) return <div className="clf"><div className="clf-corpo clf-corpo--simples"><Carregando linhas={8} /></div></div>
  if (!aberta) return <Trancada c={c} carregado={carregado} logado={logado} />
  return <Aberta c={c} />
}

/** O que quem não assina vê numa classificação paga: o topo, os tipos em texto e o convite. */
function Trancada({ c, carregado, logado }: { c: Ficha; carregado: boolean; logado: boolean }) {
  return (
    <div className="clf">
      <Heroi c={c} etapas={null} irPara={rolarPara} trancada />
      <div className="clf-corpo clf-corpo--simples">
        <section className="clf-trava">
          <span className="clf-rotulo">Para assinantes</span>
          <h2>{c.nome} está entre as classificações completas</h2>
          <p>Quem assina abre os {c.tipos.length} tipos vistos em {c.livros.map((l) => l.nome).join(', ').replace(/, ([^,]*)$/, ' e $1')}, a mesa de luz, o teste “qual é o tipo?” e as {c.questoes.length} questões que já cobraram {c.nome}.</p>
          <ol className="clf-trava__tipos">
            {c.tipos.map((t) => <li key={t.rotulo} style={{ '--cor': corDe(t.gravidade) } as CSSProperties}><b>{t.rotulo}</b> {t.curto}</li>)}
          </ol>
          <div className="clf-botoes">
            {carregado && <a className="clf-botao clf-botao--dourado" href={href('/assinatura')}>Assinar e abrir todas</a>}
            {!logado && <a className="clf-botao clf-botao--contorno" href={href('/conta?modo=entrar')}>Já assino: entrar</a>}
            <a className="clf-botao clf-botao--contorno" href={href('/classificacoes')}>Ver todas as classificações</a>
          </div>
        </section>
      </div>
    </div>
  )
}

/** Topo escuro com o negatoscópio que passa os tipos sozinho. */
/** trancada: quem não assina vê só a primeira figura, borrada e parada, sem os botões dos tipos (Tales, 09/12/2026). */
function Heroi({ c, etapas, irPara, trancada = false }: { c: Ficha; etapas: { feitas: number; total: number } | null; irPara: (alvo: string) => void; trancada?: boolean }) {
  const periodo = usarPeriodo()
  const livro = comRecortes(c)[0] ?? null
  const comFigura = livro ? c.tipos.filter((t) => livro.tipos?.[t.rotulo]) : []
  const [n, definirN] = useState(0)
  const [auto, definirAuto] = useState(true)
  useEffect(() => {
    if (trancada || !auto || comFigura.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setInterval(() => definirN((x) => (x + 1) % comFigura.length), 2800)
    return () => window.clearInterval(t)
  }, [trancada, auto, comFigura.length])
  const tipo = comFigura[n]
  const trilha = c.trilha.split('›').map((s) => s.trim())
  return (
    <section className="clf-heroi">
      <div className="clf-heroi__in">
        <div className="clf-heroi__arte"><img src={recurso(`pixel/paginas/atlas-${periodo}.webp`)} alt="" /></div>
        <div className="clf-heroi__texto">
          <nav className="clf-rotulo clf-trilha" aria-label="Caminho"><a href={href('/classificacoes')}>Classificações</a>{trilha.map((p) => <span key={p}> › {p}</span>)}</nav>
          <h1>{c.nome}</h1>
          <p><Rico t={c.chamada} /></p>
          <div className="clf-fatos">
            <div><strong>{c.tipos.length}</strong>tipos</div>
            <div><strong>{c.livros.length}</strong>{c.livros.length === 1 ? 'tratado' : 'tratados'}</div>
            <div><strong>{c.questoes.length}</strong>{c.questoes.length === 1 ? 'questão caiu' : 'questões caíram'}</div>
          </div>
          {etapas && <>
            <div className="clf-botoes">
              {c.livros.some((l) => l.teste) && <button type="button" className="clf-botao clf-botao--principal" onClick={() => irPara('clf-teste')}>Testar agora</button>}
              <button type="button" className="clf-botao clf-botao--vidro" onClick={() => irPara('clf-resumo')}>Ver o resumo</button>
            </div>
            <div className="clf-progresso"><span>Seu estudo: {etapas.feitas} de {etapas.total} etapas</span><div className="clf-progresso__trilho"><span style={{ width: `${(etapas.feitas / etapas.total) * 100}%` }} /></div></div>
          </>}
        </div>
        {livro && tipo && (
          <div className="clf-heroi__luz">
            <div className="clf-caixa-luz">
              {trancada ? (
                <div className="clf-caixa-luz__tela clf-borrada" onContextMenu={(e) => e.preventDefault()}>
                  <img src={figura(c.id, livro.tipos![comFigura[0].rotulo])} alt="" className="ativa" draggable={false} />
                  <span className="clf-borrada__selo">Figuras só para assinantes</span>
                </div>
              ) : <div className="clf-caixa-luz__tela">
                {comFigura.map((t, i) => <img key={t.rotulo} src={figura(c.id, livro.tipos![t.rotulo])} alt={i === n ? `${c.nome} ${t.rotulo} no ${livro.nome}` : ''} className={i === n ? 'ativa' : ''} loading={i ? 'lazy' : 'eager'} />)}
              </div>}
              {trancada ? <div className="clf-caixa-luz__pe"><span>{comFigura.length} figuras dos tratados, abertas a quem assina</span></div> : <div className="clf-caixa-luz__pe">
                <span>Tipo {tipo.rotulo} · {tipo.curto}</span>
                <div className="clf-bolinhas" role="group" aria-label="Tipos">
                  {comFigura.map((t, i) => <button key={t.rotulo} type="button" aria-pressed={i === n} onClick={() => { definirAuto(false); definirN(i) }}>{t.rotulo}</button>)}
                </div>
              </div>}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

function Aberta({ c }: { c: Ficha }) {
  const livrosComTipos = comRecortes(c)
  const mostrarLivros = c.livros.length > 1 || !!c.comparacao?.length || (livrosComTipos.length === 0 && c.livros.some((l) => l.inteira))
  const temTeste = c.livros.some((l) => l.teste && Object.keys(l.teste).length)
  const secoes: Secao[] = [
    { id: 'clf-resumo', nome: 'Resumo em uma tela', curto: 'Resumo' },
    ...(livrosComTipos.length ? [{ id: 'clf-mesa', nome: 'Mesa de luz', curto: 'Mesa de luz' }] : []),
    ...(mostrarLivros ? [{ id: 'clf-livros', nome: 'Entre os livros', curto: 'Livros' }] : []),
    ...(c.conduta ? [{ id: 'clf-conduta', nome: 'Monte a conduta', curto: 'Conduta' }] : []),
    ...(temTeste ? [{ id: 'clf-teste', nome: 'Qual é o tipo?', curto: 'Teste' }] : []),
    ...(c.pegadinhas?.length ? [{ id: 'clf-prova', nome: 'Como a prova cobra', curto: 'Pegadinhas' }] : []),
    ...(c.extras ?? []).map((e, i) => ({ id: `clf-extra-${i}`, nome: `${e.rotulo}: ${e.angulo?.nome ?? semMarcas(e.titulo).split('.')[0]}`, curto: e.angulo?.nome ?? e.rotulo })),
    { id: 'clf-questoes', nome: 'Questões e resumo', curto: 'Questões' },
  ]
  const etapasPossiveis = ['resumo', ...(livrosComTipos.length ? ['mesa'] : []), ...(c.conduta ? ['conduta'] : []), ...(temTeste ? ['teste'] : [])]
  const [feitas, definirFeitas] = useState<Set<string>>(new Set())
  const etapa = (e: string) => definirFeitas((s) => (s.has(e) ? s : new Set(s).add(e)))
  const [atual, definirAtual] = useState(secoes[0].id)
  const [mesaPedido, definirMesaPedido] = useState<{ livro: string; tipo: number; vez: number } | null>(null)
  const [lupa, definirLupa] = useState<string | null>(null)

  useEffect(() => {
    const els = secoes.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[]
    const obs = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return
      definirAtual(e.target.id)
      if (e.target.id === 'clf-resumo') etapa('resumo')
    }), { rootMargin: '-30% 0px -60% 0px' })
    const surge = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) e.target.classList.add('clf-visto') }), { threshold: 0.06 })
    els.forEach((el) => { obs.observe(el); surge.observe(el) })
    return () => { obs.disconnect(); surge.disconnect() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.id])

  useEffect(() => {
    if (!lupa) return
    const fechar = (e: KeyboardEvent) => { if (e.key === 'Escape') definirLupa(null) }
    window.addEventListener('keydown', fechar)
    return () => window.removeEventListener('keydown', fechar)
  }, [lupa])

  return (
    <div className="clf">
      <Heroi c={c} etapas={{ feitas: etapasPossiveis.filter((e) => feitas.has(e)).length, total: etapasPossiveis.length }} irPara={rolarPara} />
      <nav className="clf-atalhos" aria-label="Seções">
        {secoes.map((s) => <button key={s.id} type="button" aria-current={atual === s.id} onClick={() => rolarPara(s.id)}>{s.curto}</button>)}
      </nav>
      <div className="clf-corpo">
        <nav className="clf-menu" aria-label="Nesta página">
          <span className="clf-rotulo">Nesta página</span>
          {secoes.map((s) => <button key={s.id} type="button" aria-current={atual === s.id} onClick={() => rolarPara(s.id)}>{s.nome}</button>)}
          <a className="clf-menu__voltar" href={href('/classificacoes')}>Todas as classificações</a>
        </nav>
        <div className="clf-conteudo">
          <ResumoTela c={c} livros={livrosComTipos} aoAbrir={(livro, tipo) => { definirMesaPedido((p) => ({ livro, tipo, vez: (p?.vez ?? 0) + 1 })); rolarPara('clf-mesa') }} />
          {livrosComTipos.length > 0 && <Mesa c={c} livros={livrosComTipos} pedido={mesaPedido} aoUsar={() => etapa('mesa')} />}
          {mostrarLivros && <EntreLivros c={c} aoAmpliar={definirLupa} />}
          {c.conduta && <MontarConduta c={c} aoUsar={() => etapa('conduta')} />}
          {temTeste && <Teste c={c} aoTerminar={() => etapa('teste')} />}
          {!!c.pegadinhas?.length && <Pegadinhas c={c} />}
          {(c.extras ?? []).map((e, i) => <ExtraSecao key={i} id={`clf-extra-${i}`} c={c} e={e} aoAmpliar={definirLupa} />)}
          <Questoes c={c} />
        </div>
      </div>
      {lupa && <button type="button" className="clf-lupa" onClick={() => definirLupa(null)} aria-label="Fechar figura ampliada"><img src={lupa} alt="" /></button>}
    </div>
  )
}

function Cabecalho({ rotulo, titulo, texto }: { rotulo: string; titulo: ReactNode; texto?: ReactNode }) {
  return <div className="clf-secao__cab"><span className="clf-rotulo">{rotulo}</span><h2>{titulo}</h2>{texto && <p>{texto}</p>}</div>
}

function Segmentos({ opcoes, valor, aoEscolher, escuro }: { opcoes: { valor: string; nome: string }[]; valor: string; aoEscolher: (v: string) => void; escuro?: boolean }) {
  if (opcoes.length < 2) return null
  return <div className={`clf-segmentos${escuro ? ' clf-segmentos--escuro' : ''}`} role="group">
    {opcoes.map((o) => <button key={o.valor} type="button" aria-pressed={valor === o.valor} onClick={() => aoEscolher(o.valor)}>{o.nome}</button>)}
  </div>
}

const primeiraFrase = (t: string) => { const s = semMarcas(t).split(/(?<=\.)\s/)[0]; return s.endsWith('.') ? s : `${s}.` }

function ResumoTela({ c, livros, aoAbrir }: { c: Ficha; livros: Livro[]; aoAbrir: (livro: string, tipo: number) => void }) {
  const [chave, definirChave] = useState(livros[0]?.chave ?? '')
  const livro = livros.find((l) => l.chave === chave)
  const n = c.tipos.length
  const colunas = n <= 4 ? n : n <= 6 ? 3 : 4
  // Chaves embaixo dos cartões quando os grupos são tipos seguidos e cabem numa linha.
  const grupos = (c.grupos ?? []).map((g) => {
    const idx = g.tipos.map((r) => c.tipos.findIndex((t) => t.rotulo === r)).sort((a, b) => a - b)
    const seguidos = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1)
    return { ...g, inicio: idx[0], tamanho: idx.length, seguidos }
  })
  const chaves = n <= 4 && grupos.length > 0 && grupos.every((g) => g.seguidos && g.inicio >= 0)
  return (
    <section className="clf-secao clf-surge" id="clf-resumo">
      <Cabecalho rotulo="Resumo em uma tela" titulo={`Os ${n} tipos, do menos ao mais grave`}
        texto={livros.length > 1 ? 'Troque o tratado e veja o mesmo tipo desenhado de outro jeito. Toque num tipo para abrir na mesa de luz.' : livros.length ? 'Toque num tipo para abrir na mesa de luz.' : undefined} />
      <div className="clf-resumo">
        {livro && <div className="clf-resumo__topo">
          <Segmentos opcoes={livros.map((l) => ({ valor: l.chave, nome: l.nome }))} valor={chave} aoEscolher={definirChave} />
          <span className="clf-fonte">Fonte: {livro.fonte}</span>
        </div>}
        <div className="clf-cartoes" style={{ '--colunas': colunas } as CSSProperties}>
          {c.tipos.map((t, i) => {
            const img = livro?.tipos?.[t.rotulo]
            const conteudo = <>
              <div className="clf-tcard__faixa" />
              {img && <div className="clf-tcard__img"><img src={figura(c.id, img)} alt={`${c.nome} ${t.rotulo} no ${livro!.nome}`} loading="lazy" /></div>}
              <div className="clf-tcard__corpo">
                <span className="clf-tcard__num">{t.rotulo}</span>
                <span className="clf-tcard__nome">{t.curto}</span>
                <span className="clf-tcard__desc">{primeiraFrase(t.ve)}</span>
                {img && <span className="clf-tcard__ver">Abrir na mesa de luz →</span>}
              </div>
            </>
            return img
              ? <button key={t.rotulo} type="button" className="clf-tcard" style={{ '--cor': corDe(t.gravidade) } as CSSProperties} onClick={() => aoAbrir(chave, i)}>{conteudo}</button>
              : <div key={t.rotulo} className="clf-tcard clf-tcard--sem" style={{ '--cor': corDe(t.gravidade) } as CSSProperties}>{conteudo}</div>
          })}
        </div>
        {chaves && <div className="clf-chaves" style={{ '--colunas': colunas } as CSSProperties}>
          {grupos.map((g) => <div key={g.nome} className="clf-chave" style={{ gridColumn: `${g.inicio + 1} / span ${g.tamanho}`, color: corDe(g.gravidade ?? 1) }}>{g.nome}{g.texto && <small>{g.texto}</small>}</div>)}
        </div>}
        {grupos.length > 0 && <div className={`clf-grupos${chaves ? ' clf-grupos--so-celular' : ''}`}>
          {grupos.map((g) => <div key={g.nome} className="clf-grupo" style={{ '--cor': corDe(g.gravidade ?? 1) } as CSSProperties}><b>{g.nome}</b> <span>{g.tipos.join(', ')}</span>{g.texto && <small>{g.texto}</small>}</div>)}
        </div>}
      </div>
    </section>
  )
}

function Mesa({ c, livros, pedido, aoUsar }: { c: Ficha; livros: Livro[]; pedido: { livro: string; tipo: number; vez: number } | null; aoUsar: () => void }) {
  const [chave, definirChave] = useState(livros[0].chave)
  const [i, definirI] = useState(0)
  useEffect(() => { if (pedido) { definirChave(pedido.livro); definirI(pedido.tipo) } }, [pedido])
  const t = c.tipos[i]
  const todos = chave === '*'
  const livro = livros.find((l) => l.chave === chave)
  const escolher = (n: number) => { definirI(n); aoUsar() }
  const dica = todos
    ? `Repare como ${livros.map((l) => l.nome).join(', ').replace(/, ([^,]*)$/, ' e $1')} desenham o mesmo tipo.`
    : livro?.dicas?.[t.rotulo]
  const opcoes = [...livros.map((l) => ({ valor: l.chave, nome: l.nome })), ...(livros.length > 1 ? [{ valor: '*', nome: livros.length === 2 ? 'Os dois' : `Os ${livros.length}` }] : [])]
  return (
    <section className="clf-secao clf-surge" id="clf-mesa">
      <Cabecalho rotulo="Mesa de luz" titulo={`Arraste a régua e passe do tipo ${c.tipos[0].rotulo} ao ${c.tipos[c.tipos.length - 1].rotulo}`}
        texto={livros.length > 1 ? 'No tratado que você escolher, ou em todos ao mesmo tempo.' : undefined} />
      <div className="clf-mesa">
        <div className="clf-mesa__luz">
          <div className="clf-mesa__controles"><Segmentos escuro opcoes={opcoes} valor={chave} aoEscolher={(v) => { definirChave(v); aoUsar() }} /></div>
          {todos
            ? <div className="clf-tela clf-tela--varias" style={{ '--n': livros.length } as CSSProperties}>
              {livros.map((l) => <figure key={l.chave}>{l.tipos?.[t.rotulo] ? <img src={figura(c.id, l.tipos[t.rotulo])} alt={`${c.nome} ${t.rotulo} no ${l.nome}`} /> : <span className="clf-tela__falta">Sem este tipo</span>}<figcaption>{l.nome}</figcaption></figure>)}
            </div>
            : <div className="clf-tela">
              {livro?.tipos?.[t.rotulo] ? <img key={`${chave}-${i}`} src={figura(c.id, livro.tipos[t.rotulo])} alt={`${c.nome} ${t.rotulo} no ${livro.nome}`} /> : <span className="clf-tela__falta">O {livro?.nome} não desenha este tipo à parte.</span>}
            </div>}
          <div className="clf-regua">
            <input type="range" min={0} max={c.tipos.length - 1} step={1} value={i} onChange={(e) => escolher(Number(e.target.value))} aria-label={`Tipo de ${c.nome}`}
              style={{ background: `linear-gradient(90deg, ${c.tipos.map((x) => corDe(x.gravidade)).join(', ')})` }} />
            <div className="clf-regua__marcas" style={{ '--n': c.tipos.length } as CSSProperties}>
              {c.tipos.map((x, n) => <button key={x.rotulo} type="button" aria-pressed={n === i} onClick={() => escolher(n)}>{x.rotulo}</button>)}
            </div>
          </div>
          <div className="clf-fonte clf-fonte--escura">{todos ? livros.map((l) => l.fonte).join(' · ') : `Fonte: ${livro?.fonte}.`}</div>
        </div>
        <FichaTipo c={c} t={t} dica={dica} />
      </div>
    </section>
  )
}

function FichaTipo({ c, t, dica }: { c: Ficha; t: Tipo; dica?: string }) {
  return (
    <div className="clf-ficha" style={{ '--cor': corDe(t.gravidade) } as CSSProperties}>
      <div className="clf-ficha__cab"><span className="clf-ficha__num">{t.rotulo}</span><div><h3>{t.curto}</h3>{t.nota && <p><Rico t={t.nota} /></p>}</div></div>
      {c.medidores?.length && t.medidas?.length ? <div className="clf-medidor">
        {c.medidores.map((m, k) => <div key={m} className="clf-medidor__linha"><span>{m}</span><div className="clf-medidor__barra"><span style={{ width: `${t.medidas?.[k] ?? 0}%` }} /></div></div>)}
      </div> : <div className="clf-medidor"><div className="clf-medidor__linha"><span>Gravidade</span><div className="clf-medidor__barra"><span style={{ width: `${t.gravidade * 25}%` }} /></div></div></div>}
      <dl className="clf-quadro">
        <dt>O que define</dt><dd><Rico t={t.ve} /></dd>
        {t.grupo && <><dt>Grupo na prática</dt><dd><span className="clf-selo-grupo">{t.grupo}</span></dd></>}
      </dl>
      {dica && <div className="clf-dica"><Rico t={dica} /></div>}
    </div>
  )
}

function EntreLivros({ c, aoAmpliar }: { c: Ficha; aoAmpliar: (src: string) => void }) {
  return (
    <section className="clf-secao clf-surge" id="clf-livros">
      <Cabecalho rotulo="Entre os livros" titulo={c.livros.length > 1 ? `A mesma classificação em ${c.livros.length} tratados` : `${c.nome} no ${c.livros[0].nome}`}
        texto="A figura inteira de cada livro, o que cada um destaca e onde eles diferem. Toque na figura para ampliar." />
      <div className="clf-comparar" style={{ '--n': Math.min(c.livros.length, 3) } as CSSProperties}>
        {c.livros.map((l) => (
          <article key={l.chave} className="clf-livro">
            <button type="button" className="clf-livro__fig" onClick={() => aoAmpliar(figura(c.id, l.inteira))} aria-label={`Ampliar a figura do ${l.nome}`}>
              <img src={figura(c.id, l.inteira)} alt={`${c.nome} no ${l.nome}`} loading="lazy" />
            </button>
            <div className="clf-livro__info">
              <h3>{l.nome}</h3>
              {l.destaque && <p><Rico t={l.destaque} /></p>}
              <span className="clf-fonte">{l.fonte}</span>
            </div>
          </article>
        ))}
      </div>
      {!!c.comparacao?.length && (
        <div className="clf-tabela-rolagem">
          <table className="clf-tabela">
            <thead><tr><th scope="col">Ponto</th>{c.livros.map((l) => <th key={l.chave} scope="col">{l.nome}</th>)}</tr></thead>
            <tbody>{c.comparacao.map((linha) => <tr key={linha.rotulo}><th scope="row">{linha.rotulo}</th>{c.livros.map((l) => <td key={l.chave}><Rico t={linha.valores[l.chave] ?? '—'} /></td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function MontarConduta({ c, aoUsar }: { c: Ficha; aoUsar: () => void }) {
  const cd = c.conduta!
  const [escolhas, definirEscolhas] = useState<string[]>(cd.perguntas.map((p) => p.opcoes[0].valor))
  const r = cd.respostas[escolhas.join('-')]
  return (
    <section className="clf-secao clf-surge" id="clf-conduta">
      <Cabecalho rotulo="Monte a conduta" titulo={cd.titulo ?? 'Responda e chegue ao tratamento'} texto={cd.texto} />
      <div className="clf-decisao">
        <div className="clf-decisao__perguntas">
          {cd.perguntas.map((p, k) => (
            <div key={p.pergunta}>
              <div className="clf-decisao__q">{k + 1}. {p.pergunta}</div>
              <div className="clf-opcoes">
                {p.opcoes.map((o) => (
                  <button key={o.valor} type="button" className="clf-opcao" aria-pressed={escolhas[k] === o.valor}
                    onClick={() => { definirEscolhas((e) => e.map((v, j) => (j === k ? o.valor : v))); aoUsar() }}>
                    <b>{o.titulo}</b>{o.apoio && <small>{o.apoio}</small>}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="clf-decisao__res" aria-live="polite">
          <span className="clf-rotulo">Conduta</span>
          {r && <><h3 key={r.titulo}>{r.titulo}</h3><p><Rico t={r.texto} /></p>{r.porque && <p className="clf-decisao__porque"><b>Por quê:</b> <Rico t={r.porque} /></p>}</>}
        </div>
      </div>
      {cd.fonte && <p className="clf-fonte">Fonte: {cd.fonte}</p>}
    </section>
  )
}

const embaralhar = <T,>(xs: T[]) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

function Teste({ c, aoTerminar }: { c: Ficha; aoTerminar: () => void }) {
  const pool = useMemo(() => c.livros.flatMap((l) => Object.entries(l.teste ?? {}).map(([rotulo, img]) => ({ livro: l, rotulo, img }))), [c])
  const total = Math.min(6, pool.length)
  const [rodadas, definirRodadas] = useState(() => embaralhar(pool).slice(0, total))
  const [atual, definirAtual] = useState(0)
  const [marcas, definirMarcas] = useState<boolean[]>([])
  const [resposta, definirResposta] = useState<string | null>(null)
  const acertos = marcas.filter(Boolean).length
  const novo = () => { definirRodadas(embaralhar(pool).slice(0, total)); definirAtual(0); definirMarcas([]); definirResposta(null) }
  const fim = atual >= rodadas.length
  useEffect(() => { if (fim) aoTerminar() }, [fim, aoTerminar])
  const r = rodadas[atual]
  const certo = c.tipos.find((t) => t.rotulo === r?.rotulo)
  return (
    <section className="clf-secao clf-surge" id="clf-teste">
      <Cabecalho rotulo="Qual é o tipo?" titulo={`${total} figuras, sem a legenda. Você acerta quantas?`}
        texto={c.livros.filter((l) => l.teste).length > 1 ? 'As figuras vêm dos tratados, embaralhadas.' : undefined} />
      <div className="clf-teste">
        {fim ? (
          <div className="clf-teste__fim">
            <span className="clf-rotulo">Resultado</span>
            <span className="clf-teste__grande">{acertos} de {total}</span>
            <p>{acertos >= total - 1 ? `Você domina ${c.nome}.` : 'Vale rever a mesa de luz e jogar de novo.'}</p>
            <div className="clf-botoes"><button type="button" className="clf-botao clf-botao--principal" onClick={novo}>Jogar de novo</button><button type="button" className="clf-botao clf-botao--contorno" onClick={() => rolarPara('clf-mesa')}>Rever na mesa de luz</button></div>
          </div>
        ) : r && <>
          <div className="clf-teste__img"><img key={`${r.livro.chave}-${r.rotulo}-${atual}`} src={figura(c.id, r.img)} alt="Figura para classificar" /></div>
          <div className="clf-teste__lado">
            <div className="clf-teste__placar"><span>Figura <b>{atual + 1}</b> de {total} · {r.livro.nome}</span><span>Acertos: <b>{acertos}</b></span></div>
            <div className="clf-pontos" aria-hidden="true">{rodadas.map((_, k) => <i key={k} className={marcas[k] === undefined ? '' : marcas[k] ? 'ok' : 'erro'} />)}</div>
            <div className="clf-teste__q">Qual é o tipo de {c.nome}?</div>
            <div className="clf-resps" style={{ '--n': Math.min(c.tipos.length, 4) } as CSSProperties}>
              {c.tipos.map((t) => {
                const estado = resposta === null ? '' : t.rotulo === r.rotulo ? ' certa' : t.rotulo === resposta ? ' errada' : ''
                return <button key={t.rotulo} type="button" className={`clf-resp${estado}`} disabled={resposta !== null}
                  onClick={() => { definirResposta(t.rotulo); definirMarcas((m) => { const n = [...m]; n[atual] = t.rotulo === r.rotulo; return n }) }}>{t.rotulo}</button>
              })}
            </div>
            <div className="clf-teste__explica" aria-live="polite">
              {resposta === null ? 'Olhe o que define cada tipo e escolha.' : <>
                <b>{resposta === r.rotulo ? 'Isso!' : `Era o tipo ${r.rotulo}.`}</b> {certo && <Rico t={certo.ve} />}
                <div><button type="button" className="clf-botao clf-botao--principal" onClick={() => { definirAtual((a) => a + 1); definirResposta(null) }}>{atual === total - 1 ? 'Ver resultado' : 'Próxima'}</button></div>
              </>}
            </div>
          </div>
        </>}
      </div>
    </section>
  )
}

function Pegadinhas({ c }: { c: Ficha }) {
  const [viradas, definirViradas] = useState<Set<number>>(new Set())
  return (
    <section className="clf-secao clf-surge" id="clf-prova">
      <Cabecalho rotulo="Como a prova cobra" titulo="Toque no cartão e veja a resposta" />
      <div className="clf-viram">
        {c.pegadinhas!.map((p, k) => (
          <button key={k} type="button" className={`clf-vira${viradas.has(k) ? ' clf-vira--virado' : ''}`} aria-pressed={viradas.has(k)}
            onClick={() => definirViradas((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n })}>
            <span className="clf-vira__in">
              <span className="clf-vira__face clf-vira__frente"><span className="clf-rotulo">{p.rotulo}</span><b><Rico t={p.frente} /></b><small>Toque para virar</small></span>
              <span className="clf-vira__face clf-vira__verso"><Rico t={p.verso} /></span>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

function Transferidor({ a }: { a: NonNullable<Extra['angulo']> }) {
  const [graus, definirGraus] = useState(40)
  const [f1, f2] = a.faixas
  const tipo = graus < f1 ? 0 : graus <= f2 ? 1 : 2
  const cor = [COR_GRAVIDADE[0], COR_GRAVIDADE[2], COR_GRAVIDADE[3]][tipo]
  const rad = (graus * Math.PI) / 180, cx = 130, cy = 150, R = 105, r2 = 40
  return (
    <div className="clf-transf">
      <svg viewBox="0 0 260 170" aria-hidden="true">
        <path d="M20 150 A110 110 0 0 1 240 150" fill="none" stroke="var(--clf-traco-forte)" strokeWidth="2" strokeDasharray="4 5" />
        <line x1="20" y1="150" x2="240" y2="150" stroke="var(--clf-ardosia)" strokeWidth="3" strokeLinecap="round" />
        <path d={`M${cx + r2} ${cy} A${r2} ${r2} 0 0 0 ${cx + r2 * Math.cos(rad)} ${cy - r2 * Math.sin(rad)}`} fill="none" strokeWidth="4" stroke={cor} />
        <line x1={cx} y1={cy} x2={cx + R * Math.cos(rad)} y2={cy - R * Math.sin(rad)} strokeWidth="5" strokeLinecap="round" stroke={cor} />
        <circle cx={cx} cy={cy} r="6" fill="var(--clf-ardosia)" />
        <text x="22" y="168" fontSize="11" fill="var(--clf-texto-2)">horizontal</text>
      </svg>
      <div className="clf-transf__res">
        <span className="clf-transf__ang" style={{ color: cor }}>{graus}°</span>
        <div className="clf-transf__tipo">{a.nome} tipo {['I', 'II', 'III'][tipo]}</div>
        <input type="range" min={10} max={80} value={graus} onChange={(e) => definirGraus(Number(e.target.value))} aria-label="Ângulo do traço" />
        <div className="clf-faixas" style={{ gridTemplateColumns: `${f1 - 10}fr ${f2 - f1}fr ${80 - f2}fr` }}><span /><span /><span /></div>
        <div className="clf-faixas__num"><span>10°</span><span>{f1}°</span><span>{f2}°</span><span>80°</span></div>
        <p><Rico t={a.textos[tipo]} /></p>
      </div>
    </div>
  )
}

function ExtraSecao({ id, c, e, aoAmpliar }: { id: string; c: Ficha; e: Extra; aoAmpliar: (src: string) => void }) {
  return (
    <section className="clf-secao clf-surge" id={id}>
      <Cabecalho rotulo={e.rotulo} titulo={<Rico t={e.titulo} />} texto={e.angulo ? 'Gire o traço e veja o tipo mudar.' : e.texto && <Rico t={e.texto} />} />
      {e.angulo && <Transferidor a={e.angulo} />}
      {e.angulo && e.texto && <p className="clf-extra__texto"><Rico t={e.texto} /></p>}
      {!!e.figuras?.length && <div className="clf-figuras" style={{ '--n': Math.min(e.figuras.length, 2) } as CSSProperties}>
        {e.figuras.map((f) => (
          <figure key={f.img}>
            <button type="button" onClick={() => aoAmpliar(figura(c.id, f.img))} aria-label="Ampliar a figura"><img src={figura(c.id, f.img)} alt="" loading="lazy" /></button>
            <figcaption><Rico t={f.legenda} /></figcaption>
          </figure>
        ))}
      </div>}
    </section>
  )
}

function Questoes({ c }: { c: Ficha }) {
  const { iniciarComAviso } = usarSessao()
  const [todas, definirTodas] = useState(false)
  const lista = todas ? c.questoes : c.questoes.slice(0, 5)
  async function fazer() {
    if (!(await iniciarComAviso({ ...FILTROS_VAZIOS, areas: AREAS_TREINO }, c.questoes.map((q) => q.id), {}))) return
    navegar('/sessao')
  }
  return (
    <section className="clf-secao clf-surge" id="clf-questoes">
      <Cabecalho rotulo="Questões e resumo" titulo={c.questoes.length ? `${c.questoes.length} ${c.questoes.length === 1 ? 'questão já cobrou' : 'questões já cobraram'} ${c.nome}` : `Ainda não há questão do banco sobre ${c.nome}`}
        texto={c.questoes.length ? 'Primeiro as que perguntam a classificação no enunciado; depois as que a citam no comentário.' : undefined} />
      {lista.map((q) => (
        <a key={q.id} className="clf-questao" href={href(`/questao/${q.id}`)}>
          <span className="clf-questao__prova">{q.prova}{q.ano ? ` ${q.ano}` : ''}</span>
          <span className="clf-questao__enun">{q.enunciado}</span>
          <span className="clf-botao clf-botao--contorno">Responder</span>
        </a>
      ))}
      {c.questoes.length > 5 && <button type="button" className="clf-mais" onClick={() => definirTodas((v) => !v)}>{todas ? 'Mostrar menos' : `Ver as ${c.questoes.length}`}</button>}
      <div className="clf-botoes">
        {c.questoes.length > 0 && <button type="button" className="clf-botao clf-botao--principal" onClick={fazer}>Fazer as {plural(c.questoes.length, 'questão', 'questões')} de {c.nome}</button>}
        {c.resumo && <a className="clf-botao clf-botao--contorno" href={href(`/resumos/${c.resumo}`)}>Abrir o resumo do livro</a>}
        <a className="clf-botao clf-botao--contorno" href={href('/classificacoes')}>Outras classificações</a>
      </div>
    </section>
  )
}
