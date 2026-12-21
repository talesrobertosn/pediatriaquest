import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as TeclaReact, type PointerEvent as PonteiroReact } from 'react'
import { recurso } from '../config'
import { href, navegar } from '../util/rotas'
import { AULAS, areaDe, capituloEm, duracaoTotal, falaEm, relogio, normalizar, type Aula, type Capitulo } from './catalogo'
import { avancar, PROGRESSO_VAZIO, publicarProgresso, usarProgressoVideoaulas, type ProgressoAula } from './progresso'
import { CorujaPixel } from '../biblioteca/sala/CorujaPixel'
import { sinalizarReproducao } from './atividade'
import { AvisoIA, SeloIA } from './AvisoIA'
import { PlayerYoutube, type ControlePlayer } from './PlayerYoutube'
import { QuestaoCapitulo } from './QuestaoCapitulo'
import { EstudeOTema, questoesDoVideo, usarTreinarQuestoes } from './EstudeOTema'

const movimento = (): ScrollBehavior => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
function irAoBloco(el: HTMLElement | null, block: ScrollLogicalPosition = 'start') {
  el?.focus({preventScroll: true})
  el?.scrollIntoView({behavior: movimento(), block})
}

const VELOCIDADES = [1, 1.25, 1.5, 2]
const CHAVE_VOLUME = 'oq-videos-volume'
const CHAVE_PAUSAR = 'oq-videos-pausar'
/** Pausado há este tanto, a coruja cochila no canto do vídeo. */
const COCHILO_MS = 90_000
/** Tocando, o ponto sobe para a conta a cada 2 minutos (fora pausar, terminar capítulo e sair). */
const SUBIR_CADA_MS = 120_000

/** Os "Pausa e responde!" do vídeo (e as variações "Pausa e marca a sua!" e "Pausa e escolhe!", também com a prova na frente, como "TARO 2015 · Pausa e responde!"): o segundo, o capítulo e qual questão do capítulo (na ordem em que aparecem). */
function pausasDo(aula: Aula) {
  const saida: { t: number; cap: number; i: number }[] = []
  for (const c of aula.capitulos) {
    if (c.emProducao || !c.questoes.length) continue
    let i = 0
    for (const [t, frase] of c.falas) if (/^(?:[^·]{1,40}·\s*)?pausa e (responde|marca|escolhe)/i.test(frase.trim())) { saida.push({ t, cap: c.n, i: Math.min(i, c.questoes.length - 1) }); i++ }
  }
  return saida
}

/** O vídeo seguinte já no ar (pelo número; num tema dividido em partes, com o mesmo número, a parte seguinte vem antes), para o cartão do fim. */
function proximoVideo(aula: Aula): Aula | undefined {
  return Object.values(AULAS)
    .filter((v) => v.youtubeId && (v.numero > aula.numero || (v.numero === aula.numero && v.slug > aula.slug)))
    .sort((a, b) => a.numero.localeCompare(b.numero) || a.slug.localeCompare(b.slug))[0]
}

function lerPausar(): boolean {
  try { return localStorage.getItem(CHAVE_PAUSAR) !== '0' } catch { return true }
}
const miniatura = (aula: Aula, c?: Capitulo) => (c?.miniatura ? recurso(`videoaulas/${aula.slug}/${c.miniatura}`) : undefined)

function lerVolume(): number {
  try { const v = Number(localStorage.getItem(CHAVE_VOLUME)); return localStorage.getItem(CHAVE_VOLUME) !== null && Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 100 } catch { return 100 }
}
function gravarVolume(v: number) {
  try { localStorage.setItem(CHAVE_VOLUME, String(Math.round(v))) } catch { /* vale só nesta visita */ }
}

/** O foco está num campo de texto ou num controle que usa as mesmas teclas? Então os atalhos do vídeo não valem. */
function focoOcupado(alvo: EventTarget | null): boolean {
  const el = alvo as HTMLElement | null
  if (!el) return false
  return el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.getAttribute('role') === 'slider'
}

/**
 * A página de um vídeo, refeita em 01/12/2026 (Tales: "otimizar por completo a experiência do celular"; a transcrição
 * saiu; no lugar, o botão das questões e a ligação com os resumos). De cima para baixo: o vídeo com a faixa de
 * controles (tocar, voltar e avançar 10 s, volume, legenda, velocidade e tela cheia, que leva a faixa junto), a linha do
 * capítulo atual com os botões "Próximo capítulo" e "Fazer as questões", a questão do capítulo, a lista de capítulos
 * e "Estude o tema" (questões do vídeo e resumos da Biblioteca). No computador, os capítulos e o "Estude o tema"
 * ficam na coluna da direita. Atalhos: espaço ou K toca e pausa, J e L voltam e avançam 10 s, M tira o som, F tela cheia, C legenda.
 *
 * Também em 01/12/2026: no "Pausa e responde!" do vídeo, ele pausa sozinho e oferece a questão daquele momento
 * (desliga em "Pausar nas questões"); respondida, um botão leva de volta ao vídeo. No fim, um cartão por cima do vídeo
 * com as questões e o próximo vídeo. Pausado há mais de 90 s, a coruja cochila de fones no canto. O ponto assistido
 * sobe para a conta (videoaulas/progresso.ts) ao pausar, ao terminar um capítulo, ao sair e a cada 2 minutos.
 */
export default function AulaVideo({ aula, inicioPedido, consumirPlay, voltar = '/videos' }: { aula: Aula; voltar?: string; inicioPedido: number | null; consumirPlay?: (slug: string) => boolean }) {
  const total = duracaoTotal(aula)
  const [mapa, definirMapa] = usarProgressoVideoaulas()
  const salvo = mapa[aula.slug] ?? PROGRESSO_VAZIO
  const [t, definirT] = useState(() => limitar(inicioPedido ?? salvo.t))
  const [tocando, definirTocando] = useState(false)
  const [reproduzindo, definirReproduzindo] = useState(false)
  const [vel, definirVel] = useState(1)
  const [legenda, definirLegenda] = useState(false)
  const [volume, definirVolume] = useState(lerVolume)
  const ultimoVolume = useRef(volume || 100)
  const [cheia, definirCheia] = useState<'nao' | 'nativa' | 'pagina'>('nao')
  const [fim, definirFim] = useState(false)
  const [pausar, definirPausar] = useState(lerPausar)
  const [pausa, definirPausa] = useState<{ t: number; cap: number; i: number } | null>(null)
  const [pedido, definirPedido] = useState<{ i: number; n: number; cap: number } | null>(null)
  const [questaoEmFoco, focarQuestao] = useState<string>()
  const [respondeuNaPausa, definirRespondeuNaPausa] = useState(false)
  const [cochilo, definirCochilo] = useState(false)
  const pausas = useMemo(() => pausasDo(aula), [aula])
  const feitas = useRef(new Set<number>())
  const ultimaSubida = useRef(Date.now())
  const questaoRef = useRef<HTMLDivElement>(null)
  const seguinte = useMemo(() => proximoVideo(aula), [aula])
  const player = useRef<ControlePlayer>(null)
  const tela = useRef<HTMLDivElement>(null)
  const ultimoSalvo = useRef(0)
  const tAtual = useRef(t)
  tAtual.current = t
  const tocandoRef = useRef(false)
  const temVideo = !!aula.youtubeId
  const area = areaDe(aula.area)
  const questoes = useMemo(() => questoesDoVideo(aula), [aula])
  const { treinar, portaoConta } = usarTreinarQuestoes()

  function limitar(x: number) {
    // Nunca cai num capítulo ainda em produção: volta para o fim do último pronto.
    const primeiroPendente = aula.capitulos.find((c) => c.emProducao)
    const teto = primeiroPendente ? primeiroPendente.inicio - 1 : total
    return Math.max(0, Math.min(Number.isFinite(x) ? x : 0, teto))
  }

  useEffect(() => {
    if (consumirPlay?.(aula.slug)) player.current?.tocar()
  }, [aula.slug, consumirPlay])

  // O ?t= da busca e do "Continuar" vale uma vez: o endereço volta a ser o do vídeo.
  useEffect(() => {
    if (inicioPedido !== null) navegar(`/videos/${aula.slug}`, true)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /** Guarda o ponto neste aparelho; com `subir`, ou quando um capítulo vira "visto", manda também para a conta. */
  const salvar = useCallback((x: number, assistindo: boolean, subir = false) => {
    let antes: ProgressoAula | undefined
    let novo: ProgressoAula | undefined
    definirMapa((m) => { antes = m[aula.slug]; novo = avancar(m[aula.slug], aula, x, assistindo); return { ...m, [aula.slug]: novo } })
    ultimoSalvo.current = Date.now()
    const vistoNovo = !!novo && (novo.vistos.length !== (antes?.vistos.length ?? 0))
    if (subir || vistoNovo || Date.now() - ultimaSubida.current > SUBIR_CADA_MS) { publicarProgresso(aula.slug, novo); ultimaSubida.current = Date.now() }
  }, [aula, definirMapa])

  // Ao sair da página, o ponto fica guardado (e sobe para a conta).
  useEffect(() => () => salvar(tAtual.current, false, true), [salvar])

  const pausasRef = useRef({ pausas, pausar })
  pausasRef.current = { pausas, pausar }
  const aoTempo = useCallback((x: number) => {
    const antes = tAtual.current
    definirT(x)
    tAtual.current = x
    // Passou tocando (sem pular) por um "Pausa e responde!": pausa e oferece a questão daquele momento.
    if (tocandoRef.current && pausasRef.current.pausar && x > antes && x - antes < 2) {
      const p = pausasRef.current.pausas.find((k) => k.t > antes && k.t <= x + 0.2 && !feitas.current.has(k.t))
      if (p) {
        feitas.current.add(p.t)
        player.current?.pausar()
        definirPausa(p)
        definirRespondeuNaPausa(false)
      }
    }
    if (tocandoRef.current && Date.now() - ultimoSalvo.current > 5000) salvar(x, true)
  }, [salvar])
  const aoEstado = useCallback((agora: boolean, emReproducao: boolean) => {
    definirTocando(agora)
    definirReproduzindo(emReproducao)
    if (agora) { definirRespondeuNaPausa(false); definirFim(false); definirPausa(null); definirCochilo(false) }
    tocandoRef.current = agora
    salvar(tAtual.current, agora, !agora)
  }, [salvar])

  // Pausado há um tempo (sem cartão por cima), a coruja cochila no canto do vídeo.
  useEffect(() => {
    if (tocando || fim || pausa || t < 1) { definirCochilo(false); return }
    const id = window.setTimeout(() => definirCochilo(true), COCHILO_MS)
    return () => window.clearTimeout(id)
  }, [tocando, fim, pausa, t])

  const cap = capituloEm(aula, t)
  const fala = falaEm(cap, t)
  const proximo = aula.capitulos.find((c) => c.n === cap.n + 1 && !c.emProducao)
  useEffect(() => {
    sinalizarReproducao(aula.slug, reproduzindo ? cap.n : null)
  }, [aula.slug, cap.n, reproduzindo])
  useEffect(() => () => sinalizarReproducao(aula.slug, null), [aula.slug])

  const irPara = (x: number, tocar = true) => {
    const alvo = limitar(x)
    definirT(alvo)
    tAtual.current = alvo
    definirFim(false)
    definirPausa(null)
    // Voltou para antes de uma pausa já feita: ela vale de novo.
    for (const k of [...feitas.current]) if (k > alvo) feitas.current.delete(k)
    if (temVideo) player.current?.irPara(alvo, tocar)
    salvar(alvo, false)
  }
  const alternarPausar = () => {
    const v = !pausar
    definirPausar(v)
    try { localStorage.setItem(CHAVE_PAUSAR, v ? '1' : '0') } catch { /* vale só nesta visita */ }
  }
  const abrirQuestoes = (destino?: Capitulo) => {
    player.current?.pausar()
    if (destino) irPara(destino.inicio + .1, false)
    window.requestAnimationFrame(() => irAoBloco(questaoRef.current))
  }
  const responderAgora = () => {
    if (!pausa) return
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    definirCheia('nao')
    definirPedido({ i: pausa.i, n: Date.now(), cap: pausa.cap })
    definirPausa(null)
    window.setTimeout(() => irAoBloco(questaoRef.current), 60)
  }
  const continuarVideo = () => {
    definirPausa(null)
    definirRespondeuNaPausa(false)
    irAoBloco(tela.current, 'center')
    player.current?.tocar()
  }

  const alternarTocar = () => (tocando ? player.current?.pausar() : player.current?.tocar())
  const trocarVelocidade = () => {
    const v = VELOCIDADES[(VELOCIDADES.indexOf(vel) + 1) % VELOCIDADES.length]
    definirVel(v)
    player.current?.velocidade(v)
  }
  const mudarVolume = (v: number) => {
    const x = Math.max(0, Math.min(100, Math.round(v)))
    definirVolume(x)
    if (x > 0) ultimoVolume.current = x
    gravarVolume(x)
    player.current?.volume(x)
  }
  const alternarMudo = () => mudarVolume(volume > 0 ? 0 : ultimoVolume.current || 100)

  // Tela cheia: a moldura inteira (vídeo e faixa de controles). Sem a API do navegador (iPhone), a página faz a sua.
  const alternarTelaCheia = () => {
    const el = tela.current as (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null
    if (!el) return
    if (cheia === 'pagina') { definirCheia('nao'); return }
    if (document.fullscreenElement) { void document.exitFullscreen(); return }
    if (document.fullscreenEnabled && el.requestFullscreen) { void el.requestFullscreen().catch(() => definirCheia('pagina')); return }
    if (el.webkitRequestFullscreen) { try { void el.webkitRequestFullscreen() } catch { definirCheia('pagina') } return }
    definirCheia('pagina')
  }
  useEffect(() => {
    const mudou = () => definirCheia(document.fullscreenElement ? 'nativa' : 'nao')
    document.addEventListener('fullscreenchange', mudou)
    return () => document.removeEventListener('fullscreenchange', mudou)
  }, [])
  useEffect(() => {
    if (cheia !== 'pagina') return
    const antes = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    const sair = (e: KeyboardEvent) => { if (e.key === 'Escape') definirCheia('nao') }
    window.addEventListener('keydown', sair)
    return () => { document.documentElement.style.overflow = antes; window.removeEventListener('keydown', sair) }
  }, [cheia])

  // Atalhos de teclado (como nos players de vídeo): só quando o foco não está num campo nem no trilho.
  const atalhos = useRef<(e: KeyboardEvent) => void>(() => undefined)
  atalhos.current = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || focoOcupado(e.target) || document.querySelector('.janela-imagem')) return
    const tecla = e.key.toLowerCase()
    const emBotao = (e.target as HTMLElement | null)?.tagName === 'BUTTON'
    if ((tecla === ' ' && !emBotao) || tecla === 'k') { if (temVideo) { e.preventDefault(); alternarTocar() } }
    else if (tecla === 'j') { e.preventDefault(); irPara(t - 10, tocando) }
    else if (tecla === 'l') { e.preventDefault(); irPara(t + 10, tocando) }
    else if (tecla === 'm') { e.preventDefault(); alternarMudo() }
    else if (tecla === 'f') { if (temVideo) { e.preventDefault(); alternarTelaCheia() } }
    else if (tecla === 'c') { e.preventDefault(); definirLegenda((l) => !l) }
  }
  useEffect(() => {
    const ouvir = (e: KeyboardEvent) => atalhos.current(e)
    window.addEventListener('keydown', ouvir)
    return () => window.removeEventListener('keydown', ouvir)
  }, [])

  const vistos = salvo.vistos.length
  return (
    <div className="va va-aula">
      <header className="va-aula__topo">
        <a className="va-botao va-botao--contorno va-voltar" href={href(voltar)} aria-label="Voltar para os vídeos">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span className="va-voltar__texto">Vídeos</span>
        </a>
        <div className="va-aula__nome">
          <div className="va-aula__linha">
            <small>Vídeo {aula.numero}{area ? ` · ${area.nome}` : ''} · {aula.provas.join(' e ')}</small>
            <SeloIA />
          </div>
          <h1>{aula.titulo}</h1>
        </div>
      </header>
      <AvisoIA classe="va-aviso-ia--topo" />

      <div className="va-aula__grade">
        <div className="va-palco">
          <div ref={tela} tabIndex={-1} className={`va-tela${cheia !== 'nao' ? ' va-tela--cheia' : ''}${cheia === 'pagina' ? ' va-tela--pagina' : ''}`}>
            <PlayerYoutube ref={player} videoId={aula.youtubeId} capa={t === 0 && aula.capa ? recurso(`videoaulas/${aula.slug}/${aula.capa}`) : miniatura(aula, cap)} inicio={t} titulo={`Vídeo ${aula.numero}, ${aula.titulo}`}
              legenda={legenda && fala >= 0 ? cap.falas[fala][1] : ''} aoTempo={aoTempo} aoEstado={aoEstado} aoFim={() => { definirFim(true); salvar(total, true, true) }} volumeInicial={volume}
              aoToque={alternarTocar} aoPular={(s) => irPara(tAtual.current + s, tocandoRef.current)} aoCliqueDuplo={alternarTelaCheia}
              sobre={<>
                {pausa && (
                  <div className="va-sobre va-sobre--pausa" role="dialog" aria-label="Pausa e responde">
                    <CorujaPixel estado="pensando" natal={false} />
                    <div className="va-sobre__texto">
                      <b>Pausa e responde!</b>
                      <span>A questão deste momento está logo abaixo do vídeo. Responda antes de ver o gabarito.</span>
                    </div>
                    <div className="va-sobre__acoes">
                      <button type="button" className="va-botao va-botao--ouro" onClick={responderAgora}>Responder agora</button>
                      <button type="button" className="va-botao va-botao--vidro" onClick={continuarVideo}>Continuar o vídeo</button>
                    </div>
                  </div>
                )}
                {fim && (
                  <div className="va-sobre va-sobre--fim" role="dialog" aria-label="Fim do vídeo">
                    <CorujaPixel estado="comemorando" natal={false} />
                    <div className="va-sobre__texto">
                      <b>Você chegou ao fim do vídeo {aula.numero}.</b>
                      <span>{questoes.length ? `Agora confira nas ${questoes.length} questões da prova que ele explicou.` : 'Bom trabalho. O próximo passo está aqui embaixo.'}</span>
                    </div>
                    <div className="va-sobre__acoes">
                      {questoes.length > 0 && <button type="button" className="va-botao va-botao--ouro" onClick={() => void treinar(questoes)}>Fazer as {questoes.length} questões</button>}
                      {seguinte
                        ? <a className="va-botao va-botao--vidro" href={href(`/videos/${seguinte.slug}`)}>Próximo vídeo: {seguinte.numero}</a>
                        : <a className="va-botao va-botao--vidro" href={href('/videos')}>Ver os próximos vídeos</a>}
                      <button type="button" className="va-botao va-botao--vidro" onClick={() => irPara(0)}>Assistir de novo</button>
                    </div>
                  </div>
                )}
                {cochilo && !pausa && !fim && (
                  <button type="button" className="va-cochilo" onClick={continuarVideo} aria-label="Continuar o vídeo">
                    <CorujaPixel estado="cochilando" natal={false} />
                    <span>Continuar de {relogio(t)}</span>
                  </button>
                )}
              </>} />
            <Controles aula={aula} t={t} total={total} tocando={tocando} temVideo={temVideo} vel={vel} legenda={legenda} cap={cap} volume={volume} cheia={cheia !== 'nao'}
              aoTocar={alternarTocar} aoVoltar={() => irPara(t - 10, tocando)} aoAvancar={() => irPara(t + 10, tocando)} aoIr={(x) => irPara(x, tocando)}
              aoVelocidade={trocarVelocidade} aoLegenda={() => definirLegenda((l) => !l)} aoTelaCheia={alternarTelaCheia}
              aoVolume={mudarVolume} aoMudo={alternarMudo} />
          </div>

          <div className="va-agora" aria-live="polite">
            <div className="va-agora__texto">
              <small>{fim ? 'Fim do vídeo' : `Capítulo ${cap.n} de ${aula.capitulos.length}`}{vistos ? ` · ${vistos} ${vistos > 1 ? 'vistos' : 'visto'}` : ''}</small>
              <b>{fim ? 'Hora de conferir nas questões da prova.' : cap.titulo}</b>
            </div>
            {pausas.length > 0 && (
                <button type="button" className="va-chip" aria-pressed={pausar} onClick={alternarPausar} title="Parar o vídeo sozinho no &quot;Pausa e responde!&quot;">
                  <span className="va-chip__luz" aria-hidden="true" />Pausar nas questões
                </button>
              )}
            <div className="va-agora__acoes">
              <nav className="va-atalhos" aria-label="Estudar o vídeo">
                <button type="button" onClick={() => irAoBloco(document.getElementById('va-lista'))}>Capítulos</button>
                <button type="button" onClick={() => abrirQuestoes()}>Questões</button>
                <button type="button" onClick={() => { player.current?.pausar(); irAoBloco(document.getElementById('va-revisar')) }}>Revisão</button>
              </nav>
              {proximo && !fim && (
                <button type="button" className="va-botao va-botao--contorno" onClick={() => irPara(proximo.inicio + 0.1)}>
                  Próximo capítulo
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5.5 16 12l-6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
              )}
              {questoes.length > 0 && (
                <button type="button" className="va-botao va-botao--verde" onClick={() => void treinar(questoes)}>Fazer as {questoes.length} questões</button>
              )}
            </div>
          </div>
        </div>

        <ListaCapitulos aula={aula} atual={cap} t={t} vistos={salvo.vistos} total={total} aoEscolher={(c) => { irPara(c.inicio + 0.1); irAoBloco(tela.current, 'center') }} />

        <div ref={questaoRef} tabIndex={-1} className="va-aula__questao">
          <QuestaoCapitulo key={cap.n} aula={aula} cap={cap} pedido={pedido?.cap === cap.n ? pedido : null}
            aoFocar={focarQuestao} aoAbrirQuestoes={abrirQuestoes}
            aoResponder={() => { if (pedido?.cap === cap.n && !tocando) definirRespondeuNaPausa(true) }}
            aoRever={id => {
              const ponto = pausas.find(p => p.cap === cap.n && p.i === cap.questoes.indexOf(id))
              irPara((ponto?.t ?? cap.inicio) + .1)
              irAoBloco(tela.current, 'center')
            }} />
        </div>
        <div className="va-aula__estude" id="va-revisar" tabIndex={-1}>
          <EstudeOTema aula={aula} cap={cap} questao={questaoEmFoco} />
        </div>
      </div>
      {respondeuNaPausa && !tocando && (
        <button type="button" className="va-retomar" onClick={continuarVideo}>
          <svg width="16" height="16" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1l10 6-10 6z" fill="currentColor" /></svg>
          Continuar o vídeo de {relogio(t)}
        </button>
      )}
      {portaoConta}
    </div>
  )
}

function Controles({ aula, t, total, tocando, temVideo, vel, legenda, cap, volume, cheia, aoTocar, aoVoltar, aoAvancar, aoIr, aoVelocidade, aoLegenda, aoTelaCheia, aoVolume, aoMudo }: {
  aula: Aula; t: number; total: number; tocando: boolean; temVideo: boolean; vel: number; legenda: boolean; cap: Capitulo; volume: number; cheia: boolean
  aoTocar: () => void; aoVoltar: () => void; aoAvancar: () => void; aoIr: (x: number) => void; aoVelocidade: () => void; aoLegenda: () => void
  aoTelaCheia: () => void; aoVolume: (v: number) => void; aoMudo: () => void
}) {
  const trilho = useRef<HTMLDivElement>(null)
  const pendentes = aula.capitulos.filter((c) => c.emProducao)
  const inicioPendente = pendentes[0]?.inicio
  const pct = (x: number) => `${(100 * x) / total}%`
  const posicao = (e: PonteiroReact<HTMLDivElement>) => {
    const r = trilho.current!.getBoundingClientRect()
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * total
  }
  const tecla = (e: TeclaReact<HTMLDivElement>) => {
    const passos: Record<string, number> = { ArrowRight: 10, ArrowLeft: -10, ArrowUp: 30, ArrowDown: -30, PageUp: 60, PageDown: -60 }
    if (e.key in passos) { e.preventDefault(); aoIr(t + passos[e.key]) }
    else if (e.key === 'Home') { e.preventDefault(); aoIr(0) }
  }
  const mudo = volume <= 0
  return (
    <div className="va-controles">
      <div ref={trilho} className="va-trilho" role="slider" tabIndex={0} aria-label="Posição no vídeo" aria-valuemin={0} aria-valuemax={Math.round(total)}
        aria-valuenow={Math.round(t)} aria-valuetext={`${relogio(t)}, capítulo ${cap.n}: ${cap.titulo}`} onKeyDown={tecla}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); aoIr(posicao(e)) }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) aoIr(posicao(e)) }}>
        <span className="va-trilho__fundo" />
        {inicioPendente !== undefined && <span className="va-trilho__producao" style={{ left: pct(inicioPendente) }} title="Capítulos em produção" />}
        <span className="va-trilho__feito" style={{ width: pct(t) }} />
        {aula.capitulos.slice(1).map((c) => <span key={c.n} className="va-trilho__divisa" style={{ left: pct(c.inicio) }} />)}
        <span className="va-trilho__bola" style={{ left: pct(t) }} />
      </div>
      <div className="va-controles__linha">
        <button type="button" className="va-controles__tocar" onClick={aoTocar} disabled={!temVideo} aria-label={!temVideo ? 'Em breve no YouTube' : tocando ? 'Pausar (K)' : 'Tocar (K)'} title={tocando ? 'Pausar (K)' : 'Tocar (K)'}>
          {tocando ? <svg width="18" height="18" viewBox="0 0 14 14" aria-hidden="true"><rect x="3" y="2" width="3" height="10" fill="currentColor" /><rect x="8" y="2" width="3" height="10" fill="currentColor" /></svg>
            : <svg width="18" height="18" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1l10 6-10 6z" fill="currentColor" /></svg>}
        </button>
        <button type="button" onClick={aoVoltar} aria-label="Voltar 10 segundos (J)" title="Voltar 10 s (J)">
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5a7 7 0 1 1-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><path d="M12 1.5v7L7.5 5z" fill="currentColor" /><text x="12" y="15.5" textAnchor="middle" fontSize="7" fontWeight="800" fill="currentColor">10</text></svg>
        </button>
        <button type="button" onClick={aoAvancar} aria-label="Avançar 10 segundos (L)" title="Avançar 10 s (L)">
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5a7 7 0 1 0 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><path d="M12 1.5v7L16.5 5z" fill="currentColor" /><text x="12" y="15.5" textAnchor="middle" fontSize="7" fontWeight="800" fill="currentColor">10</text></svg>
        </button>
        <div className="va-volume">
          <button type="button" onClick={aoMudo} aria-label={mudo ? 'Ligar o som (M)' : 'Tirar o som (M)'} title={mudo ? 'Ligar o som (M)' : 'Tirar o som (M)'} aria-pressed={mudo}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
              {mudo ? <path d="M16.5 9.5l5 5M21.5 9.5l-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                : <>
                  <path d="M16 9.5a3.5 3.5 0 0 1 0 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  {volume > 50 && <path d="M18.5 7a7 7 0 0 1 0 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
                </>}
            </svg>
          </button>
          <input type="range" min={0} max={100} step={5} value={volume} onChange={(e) => aoVolume(Number(e.target.value))}
            aria-label="Volume" aria-valuetext={mudo ? 'Sem som' : `${volume}%`} style={{ '--vol': `${volume}%` } as CSSProperties} />
        </div>
        <span className="va-controles__tempo">{relogio(t)} <span>/ {relogio(total)}</span></span>
        <span className="va-controles__cap">{cap.n}. {cap.titulo}</span>
        <button type="button" className="va-controles__texto" onClick={aoLegenda} aria-pressed={legenda} aria-label="Legenda por cima do vídeo (C)" title="Legenda (C)">CC</button>
        <button type="button" className="va-controles__texto" onClick={aoVelocidade} aria-label={`Velocidade: ${String(vel).replace('.', ',')} vez`} title="Velocidade">{String(vel).replace('.', ',')}×</button>
        <button type="button" onClick={aoTelaCheia} disabled={!temVideo} aria-label={cheia ? 'Sair da tela cheia (F)' : 'Tela cheia (F)'} title={cheia ? 'Sair da tela cheia (F)' : 'Tela cheia (F)'}>
          {cheia ? <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" fill="none" stroke="currentColor" strokeWidth="2.2" /></svg>
            : <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" strokeWidth="2.2" /></svg>}
        </button>
      </div>
    </div>
  )
}

function ListaCapitulos({ aula, atual, t, vistos, total, aoEscolher }: {
  aula: Aula; atual: Capitulo; t: number; vistos: number[]; total: number; aoEscolher: (c: Capitulo) => void
}) {
  const lista = useRef<HTMLDivElement>(null)
  const [busca, pesquisar] = useState('')
  const [soQuestoes, filtrar] = useState(false)
  const termo = normalizar(busca.trim())
  const itens = aula.capitulos.filter(c => (!soQuestoes || c.questoes.length) && (!termo || normalizar(c.n+' '+c.titulo).includes(termo)))
  // O capítulo aceso fica à vista dentro da lista (só a lista rola, nunca a página).
  useEffect(() => {
    const caixa = lista.current
    const el = caixa?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!caixa || !el || caixa.scrollHeight <= caixa.clientHeight + 4) return
    caixa.scrollTo({ top: el.offsetTop - caixa.clientHeight / 3, behavior: movimento() })
  }, [atual.n, termo, soQuestoes])
  return (
    <section className="va-capitulos" id="va-lista" tabIndex={-1} aria-labelledby="va-capitulos-titulo">
      <div className="va-capitulos__cab">
        <h2 id="va-capitulos-titulo">Capítulos</h2>
        <small>{vistos.length ? `${vistos.length} de ${aula.capitulos.length} vistos · ` : `${aula.capitulos.length} capítulos · `}{relogio(total)}</small>
      </div>
      <div className="va-localizar">
        <input type="search" aria-label="Buscar capítulo por nome ou número" placeholder="Buscar capítulo" value={busca} onChange={e=>pesquisar(e.target.value)}/>
        <button type="button" aria-pressed={soQuestoes} onClick={()=>filtrar(!soQuestoes)}>Com questões</button>
      </div>
      <div ref={lista} className="va-capitulos__lista">
        {!itens.length && <p className="va-sem-cap">Nenhum capítulo encontrado. <button type="button" onClick={()=>{pesquisar(''); filtrar(false)}}>Limpar filtros</button></p>}
        {itens.map((c) => {
          const visto = vistos.includes(c.n)
          const atualNeste = c.n === atual.n
          const pct = visto ? 100 : atualNeste ? Math.max(0, Math.min(100, (100 * (t - c.inicio)) / c.duracao)) : 0
          if (c.emProducao) {
            return (
              <button key={c.n} type="button" className="va-cap va-cap--producao" disabled>
                <span className="va-cap__mini va-cap__mini--vaga"><span>Em produção</span></span>
                <span className="va-cap__texto"><b>{c.n}. {c.titulo}</b><small>sai junto com o vídeo completo</small></span>
              </button>
            )
          }
          return (
            <button key={c.n} type="button" className={`va-cap${visto ? ' va-cap--visto' : ''}`} aria-current={atualNeste} onClick={() => aoEscolher(c)}>
              <span className="va-cap__mini">
                {c.miniatura && <img src={miniatura(aula, c)} alt="" width={320} height={180} loading="lazy" decoding="async" />}
                <span className="va-cap__tempo">{relogio(c.duracao)}</span>
                {visto && !atualNeste && <span className="va-cap__visto" aria-label="visto">✓</span>}
              </span>
              <span className="va-cap__texto">
                <b>{c.n}. {c.titulo}</b>
                <small>{atualNeste ? 'Agora · ' : ''}{relogio(c.inicio)}{c.questoes.length ? ` · ${c.questoes.length} ${c.questoes.length > 1 ? 'questões' : 'questão'}` : ''}</small>
                <span className="va-cap__prog" aria-hidden="true"><i style={{ width: `${pct}%` }} /></span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
