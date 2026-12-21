import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type PointerEvent as PonteiroReact, type ReactNode } from 'react'

/**
 * O vídeo da aula, do YouTube, no modo sem cookies (youtube-nocookie.com) e pela IFrame API.
 *
 * Até o primeiro toque, a página mostra só a capa (o quadro do capítulo, servido pelo site): nada do YouTube desce,
 * e a aula abre leve no 4G. O toque baixa a API, monta o player já no segundo certo e toca. Os controles do
 * YouTube ficam escondidos: a faixa de controles do site, logo abaixo do vídeo, comanda tudo (tocar, voltar 10 s,
 * trilho com os capítulos, volume, velocidade e tela cheia), e o tempo sobe para a página a cada quarto de segundo.
 * A tela cheia (01/12/2026) amplia a moldura inteira, com a faixa de controles junto; onde o navegador não deixa
 * (iPhone), a página faz a tela cheia por conta própria (a moldura cobre a tela, e virar o aparelho deita o vídeo).
 * Por cima do vídeo fica uma camada de toque do site (01/12/2026): um toque toca ou pausa, dois toques na lateral
 * esquerda ou direita voltam ou avançam 10 s (como no YouTube do celular) e, no computador, o clique duplo abre a tela
 * cheia. Como o clique não entra no iframe, os atalhos de teclado da página continuam valendo depois de clicar.
 * Sem id (aula ainda não publicada), a capa fica com "Em breve no YouTube".
 */

interface YTPlayer {
  playVideo(): void
  pauseVideo(): void
  seekTo(segundos: number, permitirBuscar: boolean): void
  getCurrentTime(): number
  setPlaybackRate(v: number): void
  setVolume(v: number): void
  mute(): void
  unMute(): void
  destroy(): void
  unloadModule?(modulo: string): void
  setOption?(modulo: string, opcao: string, valor: unknown): void
}
interface YTGlobal {
  Player: new (el: HTMLElement, opcoes: Record<string, unknown>) => YTPlayer
  PlayerState: { PLAYING: number; PAUSED: number; ENDED: number; BUFFERING: number }
}
type JanelaYT = Window & { YT?: YTGlobal; onYouTubeIframeAPIReady?: () => void }

let promessaApi: Promise<YTGlobal> | null = null
function carregarApi(): Promise<YTGlobal> {
  const w = window as JanelaYT
  if (w.YT?.Player) return Promise.resolve(w.YT)
  promessaApi ??= new Promise<YTGlobal>((resolver, rejeitar) => {
    const anterior = w.onYouTubeIframeAPIReady
    w.onYouTubeIframeAPIReady = () => { anterior?.(); if (w.YT) resolver(w.YT) }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    s.onerror = () => { promessaApi = null; rejeitar(new Error('Não deu para abrir o YouTube agora.')) }
    document.head.appendChild(s)
  })
  return promessaApi
}

export interface ControlePlayer {
  tocar(): void
  pausar(): void
  irPara(segundos: number, tocarDepois?: boolean): void
  velocidade(v: number): void
  /** Volume de 0 a 100 (0 = mudo). */
  volume(v: number): void
}

interface Props {
  videoId: string
  /** Quadro mostrado antes do toque (endereço completo). */
  capa?: string
  /** Segundo em que o vídeo começa ao tocar. */
  inicio: number
  titulo: string
  /** Fala da legenda por cima do vídeo (vazio para esconder). */
  legenda?: string
  aoTempo: (segundos: number) => void
  aoEstado: (tocando: boolean, reproduzindo: boolean) => void
  /** O vídeo chegou ao fim. */
  aoFim?: () => void
  /** Volume guardado (0 a 100), aplicado quando o player abre. */
  volumeInicial?: number
  /** Camada de toque: um toque, dois toques numa lateral (segundos a pular) e o clique duplo do mouse. */
  aoToque?: () => void
  aoPular?: (segundos: number) => void
  aoCliqueDuplo?: () => void
  /** O que a página mostra por cima do vídeo (cartão do fim, a pausa da questão, a coruja cochilando). */
  sobre?: ReactNode
}

/**
 * Desliga a legenda do próprio YouTube (Tales, 05/12/2026: vinha sempre ativa). O site já mostra a legenda dele por
 * cima do vídeo, e o `cc_load_policy: 0` não basta: quem deixou "sempre mostrar legendas" na conta do YouTube recebe
 * a legenda mesmo assim. O módulo de legendas só carrega quando o vídeo começa a tocar, então isto roda no onReady e
 * de novo a cada vez que o vídeo volta a tocar.
 */
function semLegendaYoutube(p: YTPlayer) {
  try {
    p.setOption?.('captions', 'track', {})
    p.unloadModule?.('captions')
    p.unloadModule?.('cc')
  } catch { /* player antigo sem o módulo: nada a desligar */ }
}

function aplicarVolume(p: YTPlayer, v: number) {
  if (v <= 0) { p.mute(); return }
  p.unMute()
  p.setVolume(Math.round(v))
}

export const PlayerYoutube = forwardRef<ControlePlayer, Props>(function PlayerYoutube({ videoId, capa, inicio, titulo, legenda, aoTempo, aoEstado, aoFim, volumeInicial = 100, aoToque, aoPular, aoCliqueDuplo, sobre }, ref) {
  const alvo = useRef<HTMLDivElement>(null)
  const player = useRef<YTPlayer | null>(null)
  const pronto = useRef(false)
  const pendente = useRef<{ t: number; tocar: boolean; vel: number; vol: number }>({ t: inicio, tocar: true, vel: 1, vol: volumeInicial })
  const [fase, definirFase] = useState<'capa' | 'carregando' | 'pronto' | 'erro'>('capa')
  const [tocando, definirTocando] = useState(false)
  const retornos = useRef({ aoTempo, aoEstado, aoFim })
  retornos.current = { aoTempo, aoEstado, aoFim }

  // Antes do toque, o ponto de partida acompanha a página (capítulo ou frase escolhidos).
  useEffect(() => { if (!pronto.current) pendente.current.t = inicio }, [inicio])

  function montar(tocarAoAbrir: boolean) {
    if (!videoId || fase === 'carregando' || fase === 'pronto') return
    pendente.current.tocar = tocarAoAbrir
    definirFase('carregando')
    carregarApi().then((YT) => {
      if (!alvo.current) return
      player.current = new YT.Player(alvo.current, {
        host: 'https://www.youtube-nocookie.com',
        videoId,
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 1, start: Math.floor(pendente.current.t), controls: 0, rel: 0, playsinline: 1, iv_load_policy: 3, modestbranding: 1, fs: 0, disablekb: 1, cc_load_policy: 0, hl: 'pt-BR' },
        events: {
          onReady: () => {
            pronto.current = true
            definirFase('pronto')
            const p = player.current!
            p.seekTo(pendente.current.t, true)
            if (pendente.current.vel !== 1) p.setPlaybackRate(pendente.current.vel)
            aplicarVolume(p, pendente.current.vol)
            semLegendaYoutube(p)
            if (pendente.current.tocar) p.playVideo(); else p.pauseVideo()
          },
          onStateChange: (e: { data: number }) => {
            const reproduzindo = e.data === YT.PlayerState.PLAYING
            if (reproduzindo && player.current) semLegendaYoutube(player.current)
            const agora = reproduzindo || e.data === YT.PlayerState.BUFFERING
            definirTocando(agora)
            retornos.current.aoEstado(agora, reproduzindo)
            if (player.current) retornos.current.aoTempo(player.current.getCurrentTime())
            if (e.data === YT.PlayerState.ENDED) retornos.current.aoFim?.()
          },
        },
      })
    }).catch(() => definirFase('erro'))
  }

  // Tocando, o tempo sobe para a página quatro vezes por segundo.
  useEffect(() => {
    if (!tocando) return
    const id = window.setInterval(() => { if (player.current) retornos.current.aoTempo(player.current.getCurrentTime()) }, 250)
    return () => window.clearInterval(id)
  }, [tocando])

  useEffect(() => () => { try { player.current?.destroy() } catch { /* o iframe já saiu */ } }, [])

  useImperativeHandle(ref, () => ({
    tocar() { if (pronto.current) player.current?.playVideo(); else montar(true) },
    pausar() { if (pronto.current) player.current?.pauseVideo(); else pendente.current.tocar = false },
    irPara(t, tocarDepois) {
      pendente.current.t = t
      if (pronto.current) { player.current?.seekTo(t, true); if (tocarDepois) player.current?.playVideo() }
      else if (tocarDepois) montar(true)
      retornos.current.aoTempo(t)
    },
    velocidade(v) { pendente.current.vel = v; if (pronto.current) player.current?.setPlaybackRate(v) },
    volume(v) { pendente.current.vol = v; if (pronto.current && player.current) aplicarVolume(player.current, v) },
  }))

  const semVideo = !videoId
  return (
    <div className={`va-player${fase === 'pronto' ? ' va-player--pronto' : ''}${tocando ? ' va-player--tocando' : ''}`}>
      <div className="va-player__alvo"><div ref={alvo} /></div>
      {fase !== 'pronto' && (
        <div className="va-player__capa">
          {capa && <img src={capa} alt="" width={320} height={180} decoding="async" />}
          {semVideo ? (
            <p className="va-player__breve"><b>Em breve no YouTube</b><span>O vídeo está sendo publicado. Os capítulos, as questões e o resumo do tema já estão aqui embaixo.</span></p>
          ) : (
            <button type="button" className="va-player__grande" onClick={() => montar(true)} aria-label={`Tocar ${titulo}`} disabled={fase === 'carregando'}>
              {fase === 'carregando' ? <span className="va-player__giro" aria-hidden="true" /> : <svg width="30" height="30" viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 1.5l9 5.5-9 5.5z" fill="currentColor" /></svg>}
            </button>
          )}
          {fase === 'erro' && <p className="va-player__erro" role="alert">Não deu para abrir o YouTube agora. Confira a conexão e toque de novo.</p>}
        </div>
      )}
      {fase === 'pronto' && <CamadaToque aoToque={aoToque} aoPular={aoPular} aoCliqueDuplo={aoCliqueDuplo} />}
      {legenda ? <p className="va-player__legenda" aria-hidden="true">{legenda}</p> : null}
      {sobre}
    </div>
  )
})

/** Tempo para o segundo toque contar como "dois toques" (o primeiro espera esse tanto antes de tocar ou pausar). */
const TOQUE_DUPLO_MS = 280

/**
 * A camada de toque sobre o vídeo. No dedo: um toque espera um instante para ver se vem o segundo; dois toques no
 * terço esquerdo voltam 10 s, no terço direito avançam 10 s (e cada toque a mais soma outros 10), no meio é um toque
 * só. No mouse: o clique toca ou pausa na hora e o clique duplo abre a tela cheia.
 */
function CamadaToque({ aoToque, aoPular, aoCliqueDuplo }: { aoToque?: () => void; aoPular?: (s: number) => void; aoCliqueDuplo?: () => void }) {
  const espera = useRef<number | undefined>(undefined)
  const ultimo = useRef<{ em: number; lado: number } | null>(null)
  const [aviso, definirAviso] = useState<{ lado: number; total: number; chave: number } | null>(null)
  const apagar = useRef<number | undefined>(undefined)
  useEffect(() => () => { window.clearTimeout(espera.current); window.clearTimeout(apagar.current) }, [])

  const mostrar = (lado: number, segundos: number) => {
    definirAviso((a) => ({ lado, total: a && a.lado === lado ? a.total + segundos : segundos, chave: Date.now() }))
    window.clearTimeout(apagar.current)
    apagar.current = window.setTimeout(() => definirAviso(null), 700)
  }

  const soltar = (e: PonteiroReact<HTMLDivElement>) => {
    if (e.button !== 0) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const lado = x < 0.33 ? -1 : x > 0.67 ? 1 : 0
    if (e.pointerType === 'mouse') { aoToque?.(); return }
    const agora = Date.now()
    const anterior = ultimo.current
    if (anterior && agora - anterior.em < TOQUE_DUPLO_MS + 120 && lado !== 0 && anterior.lado === lado) {
      window.clearTimeout(espera.current)
      ultimo.current = { em: agora, lado }
      aoPular?.(10 * lado)
      mostrar(lado, 10)
      return
    }
    ultimo.current = { em: agora, lado }
    window.clearTimeout(espera.current)
    espera.current = window.setTimeout(() => { ultimo.current = null; aoToque?.() }, lado === 0 ? 0 : TOQUE_DUPLO_MS)
  }

  return (
    <div className="va-player__toque" onPointerUp={soltar} onDoubleClick={(e) => { if ((e.nativeEvent as PointerEvent).pointerType !== 'touch') aoCliqueDuplo?.() }} aria-hidden="true">
      {aviso && (
        <span key={aviso.chave} className={`va-player__pulo va-player__pulo--${aviso.lado < 0 ? 'esq' : 'dir'}`}>
          <svg width="22" height="22" viewBox="0 0 24 24"><path d={aviso.lado < 0 ? 'M11 6l-6 6 6 6M19 6l-6 6 6 6' : 'M13 6l6 6-6 6M5 6l6 6-6 6'} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {aviso.total} s
        </span>
      )}
    </div>
  )
}
