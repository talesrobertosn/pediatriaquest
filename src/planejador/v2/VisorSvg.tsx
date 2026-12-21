import { modalAberto, prepararMarcos } from './acessibilidade'
import { LegendaPendencia } from './laudo/LegendaPendencia'
import { disporEtiquetas } from './laudo/disporEtiquetas'
import { linhasDoRotulo, type ReferenciaRotulo } from './laudo/referenciaRotulo'
import { enquadrarImagem } from './enquadramento'
import { ContornoMedSam } from './motor/ContornoMedSam'
import { Children, createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent as RPE, type ReactNode, type RefObject } from 'react'
import { aproximarTexto } from './escalaExemplo'
import { Icone } from './icones'
import { alvoDeTexto } from './Tela'
import { Cortina } from './Cortina'
import type { Vec } from '../nucleo/geometria'

export interface Regiao { x: number; y: number; w: number; h: number }

/**
 * Visor em SVG para os módulos de marcos: a radiografia e o desenho ficam nas coordenadas da imagem e o zoom
 * muda só o viewBox (assim o arraste de useArraste, que converte pela matriz da tela, continua exato).
 * Arrastar o fundo move a imagem; roda e pinça dão zoom; duplo clique ajusta.
 */
/** o marco que está sendo pressionado (número e cor): a lupa de precisão mostra só esses dois, sem os outros pontos */
let marcoAtual: { n?: number; cor: string } | null = null
export function VisorSvg({ largura, altura, faixa, variasImagens, foco, enquadrarPasso, cena, aoMover, aoSoltar, aoCancelar, svgRef, sobre, lupa, aoTocar, somenteFundo, cortina, vizinhos }: {
  largura: number
  altura: number
  variasImagens?: boolean
  /** região a enquadrar (muda = reenquadra); sem ela, a imagem inteira */
  foco?: Regiao
  /** Panorâmica: reenquadra ao trocar de etapa, preservando o zoom manual durante o ajuste. */
  enquadrarPasso?: string
  /** Recorte horizontal visível, sem alterar as coordenadas dos marcos. */
  faixa?: { x: number; w: number }
  cena: (k: number) => ReactNode
  aoMover: (e: RPE<SVGSVGElement>) => void
  aoSoltar: () => void
  aoCancelar?: () => void
  svgRef?: React.RefObject<SVGSVGElement>
  sobre?: ReactNode | ((zoom: number) => ReactNode)
  /**
   * Detalhe ampliado (só leitura) no espaço vazio ao lado de uma imagem alta e estreita, como a panorâmica:
   * aparece sozinho quando sobra ao menos 250 px ao lado da radiografia; um toque nele leva o visor à região.
   */
  lupa?: { regiao: Regiao; titulo: string; legenda?: string }
  /** Um toque na sugestão já a confirma no início do arraste. Não marcar também o próximo ponto. */
  somenteFundo?: boolean
  /** Toque curto em pixels da imagem. */
  aoTocar?: (p: { x: number; y: number }) => void
  /**
   * Cortina deslizante: o lado A (`a`) à esquerda da alça e o B à direita (`b`; sem ele, a própria `cena`). Os dois
   * ficam nas mesmas coordenadas da imagem, então o zoom e o arraste valem para os dois.
   */
  cortina?: { a: (k: number) => ReactNode; b?: (k: number) => ReactNode; rotA: string; rotB: string; fechar?: () => void }
  /** o passo tem molde com tamanho anterior e próximo: o controle de camadas mostra o fantasma */
  vizinhos?: boolean
}) {
  const caixa = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (caixa.current) prepararMarcos(caixa.current) })
  const clipId = useId().replace(/:/g, '')
  const [jan, setJan] = useJanela()
  const [painelJanela, setPainelJanelaBruto] = useState(false)
  // camadas liga/desliga (marcos, medidas, implante, rótulos): só a tela; guardadas por módulo na sessão
  const [painelCamadas, setPainelCamadasBruto] = useState(false)
  const setPainelJanela = (v: boolean | ((x: boolean) => boolean)) => { setPainelCamadasBruto(false); setPainelJanelaBruto(v) }
  const setPainelCamadas = (v: boolean | ((x: boolean) => boolean)) => { setPainelJanelaBruto(false); setPainelCamadasBruto(v) }
  const [ocultas, setOcultas] = useCamadas()
  const [fantasma, setFantasma] = useFantasma()
  const [presentes, setPresentes] = useState<CamadaSvg[]>([])
  // segurar (botão do olho ou tecla O): só a radiografia, sem nenhum desenho por cima
  const [soRx, setSoRx] = useState(false)
  // lupa de precisão: arrastando um marco com o dedo (ou caneta), o ponto aparece ampliado num canto, longe do dedo
  const [lupaT, setLupaT] = useState<{ sx: number; sy: number; x: number; y: number; n?: number; cor: string } | null>(null)
  // a lupa liga e desliga (tecla Z ou botão do visor); ligada por padrão no computador, preferência guardada
  const [lupaOn, setLupaOn] = useState<boolean>(() => { try { const v = localStorage.getItem('oq-v2-lupa'); return v === null ? (typeof innerWidth === 'undefined' || innerWidth > 860) : v === '1' } catch { return true } })
  const mudarLupa = (v: boolean) => { setLupaOn(v); if (!v) setLupaT(null); try { localStorage.setItem('oq-v2-lupa', v ? '1' : '0') } catch { /* sem armazenamento */ } }
  const lupaOnRef = useRef(lupaOn); lupaOnRef.current = lupaOn
  const [tam, setTam] = useState({ w: 800, h: 600, rodape: 78 })
  const [posCortina, setPosCortina] = useState(0.5)
  const [vb, setVb] = useState<Regiao>({ x: 0, y: 0, w: largura, h: altura })
  const pan = useRef<{ x: number; y: number; vb: Regiao } | null>(null)
  const dedos = useRef(new Map<number, { x: number; y: number }>())
  const pinca = useRef<{ d: number; m: { x: number; y: number }; vb: Regiao } | null>(null)
  // toque curto no fundo: começou com um dedo e não andou mais que 6 px
  const toque = useRef<{ x: number; y: number; ok: boolean } | null>(null)

  // "ver tudo": a imagem inteira; senão, a região de interesse do passo (foco)
  const [tudo, setTudo] = useState(true)
  const inicio = faixa?.x ?? 0, larguraVisivel = faixa?.w ?? largura
  const temLupa = !!lupa
  useEffect(() => { setTudo(true) }, [largura, altura])
  useEffect(() => {
    if (enquadrarPasso !== undefined) setTudo(!foco)
  }, [enquadrarPasso, !!foco]) // eslint-disable-line react-hooks/exhaustive-deps
  const enquadrar = useCallback((verTudo = tudo) => {
    const r: Regiao = (!verTudo && foco) || { x: 0, y: 0, w: largura, h: altura }
    const cw = caixa.current?.clientWidth ?? tam.w, ch = caixa.current?.clientHeight ?? tam.h
    if (verTudo || !foco) {
      const inteira = enquadrarImagem(larguraVisivel, altura, Math.max(1, cw), Math.max(1, ch), tam.rodape, variasImagens ? 56 : 0)
      // Reserve a direita para a lupa sem mudar a escala nem cortar a imagem.
      const larguraPx = larguraVisivel * cw / inteira.w
      if (temLupa && cw > 720 && larguraPx < cw * 0.45) inteira.x = larguraVisivel / 2 - inteira.w * 0.27
      setVb({ ...inteira, x: inteira.x + inicio })
      return
    }
    const util = Math.max(100, ch - tam.rodape) // espaço da barra de ferramentas embaixo
    // o enquadramento automático nunca amplia mais que 1,5× o tamanho nativo (pixels grandes e borrados não ajudam)
    const reservarLupa = temLupa && cw >= 720 && altura > 2 * largura
    const s = Math.min(Math.min(cw / r.w, util / r.h) * 0.96, 1.5, reservarLupa ? (cw - 346) / largura : Infinity)
    const w = cw / s, h = ch / s
    // a radiografia cobre o visor sempre que é maior que ele: sem faixa preta ao lado da região
    const prender = (v: number, tamImg: number, tamVb: number, centro: number) => (tamImg >= tamVb ? Math.max(0, Math.min(tamImg - tamVb, v)) : centro)
    // imagem alta e estreita com lupa: a radiografia vai para a esquerda e o detalhe ocupa a direita
    const x = reservarLupa ? Math.min(-16 / s, largura / 2 - (cw * 0.28) / s) : prender(r.x + r.w / 2 - w / 2, largura, w, (largura - w) / 2)
    const y = prender(r.y + r.h / 2 - (util / 2 + 4) / s, altura, h, altura * s <= util ? altura / 2 - (util / 2 + 4) / s : 0)
    setVb({ x, y, w, h })
  }, [foco, inicio, larguraVisivel, largura, altura, tam.w, tam.h, tam.rodape, tudo, temLupa, variasImagens])

  useLayoutEffect(() => {
    const el = caixa.current
    if (!el) return
    // Quando os botões ocupam duas linhas, reserve também a segunda no enquadramento.
    const barra = el.querySelector<HTMLElement>('.v-dock')
    const medir = () => {
      const w = el.clientWidth, h = el.clientHeight
      const rodape = barra && barra.offsetHeight ? Math.max(78, h - barra.offsetTop) : 78
      setTam(t => t.w === w && t.h === h && t.rodape === rodape ? t : { w, h, rodape })
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    if (barra) ro.observe(barra)
    return () => ro.disconnect()
  }, [sobre])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  // Durante o arraste na panorâmica, não mova o visor junto com a mão.
  const chaveFoco = enquadrarPasso ?? (foco && [foco.x, foco.y, foco.w, foco.h].join())
  useEffect(() => { enquadrar() }, [tam.w, tam.h, tam.rodape, chaveFoco, !!foco, inicio, larguraVisivel, largura, altura, tudo, temLupa, variasImagens])

  const k = vb.w / Math.max(1, tam.w)
  useLayoutEffect(() => {
    const svg = caixa.current?.querySelector<SVGSVGElement>('svg[viewBox]')
    if (!svg) return
    const x = Math.max(0, vb.x), y = Math.max(0, vb.y)
    const w = Math.min(largura, vb.x + vb.w) - x
    const h = Math.min(altura, vb.y + vb.h - 68 * k) - y
    disporEtiquetas(svg, { x, y, w, h }, k)
    const detalhe = caixa.current?.querySelector<SVGSVGElement>('.v-lupa svg')
    if (detalhe) {
      const r = detalhe.viewBox.baseVal
      disporEtiquetas(detalhe, { x: r.x, y: r.y, w: r.width, h: r.height }, r.width / Math.max(1, detalhe.clientWidth))
    }
  })
  // a cortina abre no meio da radiografia à vista (não no meio do visor, que pode ser o espaço vazio ao lado)
  const comCortina = !!cortina
  useEffect(() => {
    if (!comCortina) return
    const x0 = Math.max(0, -vb.x / vb.w), x1 = Math.min(1, (largura - vb.x) / vb.w)
    setPosCortina(x1 > x0 ? Math.max(0.1, Math.min(0.9, (x0 + x1) / 2)) : 0.5)
  }, [comCortina]) // eslint-disable-line react-hooks/exhaustive-deps
  const zoom = (f: number, cx = tam.w / 2, cy = tam.h / 2) => setVb((v) => {
    const px = v.x + (cx / tam.w) * v.w, py = v.y + (cy / tam.h) * v.h
    const w = Math.max(20, Math.min(largura * 8, v.w / f)), h = (w * v.h) / v.w
    return { x: px - (cx / tam.w) * w, y: py - (cy / tam.h) * h, w, h }
  })
  useEffect(() => {
    const el = caixa.current?.querySelector('svg')
    if (!el) return
    const roda = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top) }
    el.addEventListener('wheel', roda, { passive: false }); return () => el.removeEventListener('wheel', roda)
  })

  // teclado (computador): + − zoom, 0 região/tudo, I inverter, J brilho e contraste, segurar O só a radiografia
  const teclas = useRef({ zoom, alternar: () => { if (!foco) enquadrar(true); else setTudo((t) => !t) } })
  teclas.current = { zoom, alternar: () => { if (!foco) enquadrar(true); else setTudo((t) => !t) } }
  useEffect(() => {
    const baixo = (e: KeyboardEvent) => {
      if (e.defaultPrevented || modalAberto() || alvoDeTexto(e.target) || e.ctrlKey || e.metaKey || e.altKey) return
      const k = e.key.toLowerCase()
      if (k === '+' || k === '=') teclas.current.zoom(1.25)
      else if (k === '-' || k === '_') teclas.current.zoom(0.8)
      else if (k === '0') teclas.current.alternar()
      else if (k === 'i') setJan((j) => ({ ...j, inv: !j.inv }))
      else if (k === 'j') setPainelJanela((v) => !v)
      else if (k === 'l') setPainelCamadas((v) => !v)
      else if (k === 'z') mudarLupa(!lupaOnRef.current)
      else if (k === 'o') setSoRx(true)
      else return
      e.preventDefault()
    }
    const cima = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'o') setSoRx(false) }
    const perdeu = () => setSoRx(false)
    addEventListener('keydown', baixo); addEventListener('keyup', cima); addEventListener('blur', perdeu)
    return () => { removeEventListener('keydown', baixo); removeEventListener('keyup', cima); removeEventListener('blur', perdeu) }
  }, [setJan])

  const local = (e: RPE) => { const r = caixa.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const meio = () => { const [a, b] = [...dedos.current.values()]; return { m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, d: Math.hypot(a.x - b.x, a.y - b.y) } }
  return (
    <div ref={caixa} data-visor-svg="" className={`${janelaAtiva(jan) ? 'v-janela-on' : ''}${soRx ? ' v-so-rx' : ''}${ocultas.map((c) => ` v-sem-${c}`).join('')}`} style={{ position: 'absolute', inset: 0, ['--janela' as string]: `url(#${clipId}-jan)` }}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><FiltroJanela id={`${clipId}-jan`} j={jan} /></svg>
      <svg data-principal="" role="group" aria-label="Radiografia e pontos de marcação" ref={svgRef} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="xMidYMid meet" style={{ touchAction: 'none', cursor: pan.current ? 'grabbing' : 'grab' }}
        // na fase de captura: um toque curto conta também sobre um marco já posto (dois marcos vizinhos, como os
        // centros do joelho no fêmur e na tíbia); arrastar o marco continua sendo arrastar
        onPointerDownCapture={(e) => { toque.current = e.isPrimary && e.button === 0 && dedos.current.size === 0 && !(somenteFundo && (e.target as Element).closest('.v-marco')) ? { ...local(e), ok: true } : null }}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch') {
            dedos.current.set(e.pointerId, local(e))
            if (dedos.current.size === 2) { toque.current = null; aoCancelar?.(); pan.current = null; const { m, d } = meio(); pinca.current = { d: Math.max(1, d), m, vb } ; return }
          }
          e.currentTarget.setPointerCapture(e.pointerId)
          pan.current = { ...local(e), vb }
        }}
        onPointerMove={(e) => {
          if (e.pointerType === 'touch' && dedos.current.has(e.pointerId)) dedos.current.set(e.pointerId, local(e))
          const pc = pinca.current
          if (pc && dedos.current.size >= 2) {
            const { m, d } = meio(), f = d / pc.d
            const w = Math.max(20, Math.min(largura * 8, pc.vb.w / f)), h = (w * pc.vb.h) / pc.vb.w
            const px = pc.vb.x + (pc.m.x / tam.w) * pc.vb.w, py = pc.vb.y + (pc.m.y / tam.h) * pc.vb.h
            setVb({ x: px - (m.x / tam.w) * w, y: py - (m.y / tam.h) * h, w, h }); return
          }
          if (toque.current && Math.hypot(local(e).x - toque.current.x, local(e).y - toque.current.y) > 6) toque.current.ok = false
          if (pan.current) { const p = local(e), s = pan.current.vb.w / tam.w; setVb({ ...pan.current.vb, x: pan.current.vb.x - (p.x - pan.current.x) * s, y: pan.current.vb.y - (p.y - pan.current.y) * s }); return }
          // sem pan nem pinça: com o botão ou o dedo encostado é um marco sendo arrastado; só com o mouse sobre a imagem
          // (modo de marcar por toque) a lupa também acompanha o cursor
          if (lupaOnRef.current && (e.buttons > 0 || (e.pointerType === 'mouse' && aoTocar))) { const m = e.currentTarget.getScreenCTM(); if (m) { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), l = local(e), mc = e.buttons > 0 ? marcoAtual : null; setLupaT({ sx: l.x, sy: l.y, x: q.x, y: q.y, n: mc?.n, cor: mc?.cor ?? '#f4cf7c' }) } }
          aoMover(e)
        }}
        onPointerUp={(e) => {
          const t = toque.current; toque.current = null
          if (t?.ok && aoTocar && !pinca.current) { const m = e.currentTarget.getScreenCTM(); if (m) { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); aoTocar({ x: q.x, y: q.y }) } }
          dedos.current.delete(e.pointerId); if (dedos.current.size < 2) pinca.current = null; pan.current = null; marcoAtual = null; setLupaT(null); aoSoltar() }}
        onPointerLeave={() => { if (!marcoAtual) setLupaT(null) }}
        onPointerCancel={(e) => { toque.current = null; dedos.current.delete(e.pointerId); pinca.current = null; pan.current = null; setLupaT(null); aoSoltar() }}
        onDoubleClick={() => { setTudo(true); enquadrar(true) }}>
        <defs><clipPath id={`${clipId}-img`}><rect x={inicio} y={0} width={larguraVisivel} height={altura} /></clipPath></defs>
        {/* nada sai da radiografia: marcos, linhas e implantes param na borda da imagem */}
        {cortina ? (() => {
          // o viewBox tem a mesma proporção do visor: a alça em `pos` da largura cai em vb.x + pos × vb.w na imagem
          const xc = vb.x + posCortina * vb.w, L = 1e6
          return <>
            <defs>
              <clipPath id={`${clipId}-ca`}><rect x={-L} y={-L} width={xc + L} height={2 * L} /></clipPath>
              <clipPath id={`${clipId}-cb`}><rect x={xc} y={-L} width={L} height={2 * L} /></clipPath>
            </defs>
            <g clipPath={`url(#${clipId}-img)`}>
              <g clipPath={`url(#${clipId}-ca)`}>{cortina.a(k)}</g>
              <g clipPath={`url(#${clipId}-cb)`}>{(cortina.b ?? cena)(k)}</g>
            </g>
          </>
        })() : <g clipPath={`url(#${clipId}-img)`}>{cena(k)}</g>}
        <LegendaPendencia k={k} />
      </svg>
      {lupa && (() => {
        const dirImg = ((largura - vb.x) / vb.w) * tam.w, sobra = tam.w - Math.max(0, dirImg) - 64
        if (sobra < 250 || dirImg <= 0 || tam.h <= 150) return null
        const L = Math.min(460, sobra - 24), H = Math.min(tam.h - (lupa.legenda ? 206 : 150), (L * lupa.regiao.h) / lupa.regiao.w)
        if (H <= 0) return null
        const Lr = Math.min(L, (H * lupa.regiao.w) / lupa.regiao.h)
        const r = lupa.regiao, cx = r.x + r.w / 2, cy = r.y + r.h / 2, w = Math.max(r.w, (r.h * Lr) / H), h = (w * H) / Lr
        return (
          <button type="button" className="v-lupa" style={{ width: Lr, left: Math.max(dirImg + 24, (dirImg + tam.w - 64 - Lr) / 2) }} onClick={() => { setTudo(false); setVb(() => { const s = Math.min(tam.w / r.w, (tam.h - 78) / r.h) * 0.96; return { x: cx - tam.w / s / 2, y: cy - tam.h / s / 2, w: tam.w / s, h: tam.h / s } }) }} aria-label={`${lupa.titulo}: ampliar no visor`}>
            <svg viewBox={`${cx - w / 2} ${cy - h / 2} ${w} ${h}`} width={Lr} height={H} aria-hidden="true">
              <g clipPath={`url(#${clipId}-img)`}>{cena(w / Lr)}</g>
              <LegendaPendencia k={w / Lr} />
            </svg>
            <span>{lupa.titulo}</span>
            {lupa.legenda && <small style={{ padding: '6px 8px', color: '#fff', fontSize: 12, lineHeight: 1.3 }}>{lupa.legenda}</small>}
          </button>
        )
      })()}
      {lupaT && (() => {
        // lupa de precisão: 3× o zoom atual, do lado oposto ao dedo; a cruz marca onde o ponto vai cair
        const D = 180, w = (vb.w / tam.w) * D / 3.5, dir = lupaT.sx < D + 60 && lupaT.sy < 56 + D + 40
        return (
          <div className={`v-lupa-toque so-rx${janelaAtiva(jan) ? ' v-janela-on' : ''}`} style={dir ? { right: 12 } : { left: 12 }} aria-hidden="true">
            <svg viewBox={`${lupaT.x - w / 2} ${lupaT.y - w / 2} ${w} ${w}`} width={D} height={D}>
              <g clipPath={`url(#${clipId}-img)`}>{cena(w / D)}</g>
            </svg>
            <i />
            {lupaT.n !== undefined && <b className="v-lupa-n" style={{ background: lupaT.cor }}>{lupaT.n}</b>}
          </div>
        )
      })()}
      {typeof sobre === 'function' ? sobre(1 / k) : sobre}
      {!cortina && <ContornoMedSam caixa={caixa} svg={vb} oculto={soRx} />}
      {cortina && <Cortina pos={posCortina} aoMudar={setPosCortina} rotA={cortina.rotA} rotB={cortina.rotB} fechar={cortina.fechar} />}
      {painelJanela && <PainelJanela j={jan} aoMudar={setJan} fechar={() => setPainelJanela(false)} />}
      {painelCamadas && <PainelCamadas fechar={() => setPainelCamadas(false)} itens={[
        ...presentes.map((c) => ({ id: c, rot: NOME_CAMADA[c], on: !ocultas.includes(c), mudar: () => setOcultas(ocultas.includes(c) ? ocultas.filter((x) => x !== c) : [...ocultas, c]) })),
        ...(vizinhos ? [{ id: 'vizinhos', rot: 'Tamanhos vizinhos', on: fantasma, mudar: () => setFantasma(!fantasma) }] : []),
      ]} />}
      <BotoesZoom ajustar={() => { setTudo(true); enquadrar(true) }} mais={() => zoom(1.25)} menos={() => zoom(0.8)} tudo={tudo || !foco} temRegiao={!!foco} alternar={() => { if (!foco) enquadrar(true); else setTudo((t) => !t) }}
        camadas={{ ativa: ocultas.length > 0 || painelCamadas, abrir: () => {
          // só as camadas que este visor desenha agora
          const svg = caixa.current?.querySelector('svg[viewBox]')
          setPresentes((Object.keys(SELETOR_CAMADA) as CamadaSvg[]).filter((c) => !!svg?.querySelector(SELETOR_CAMADA[c])))
          setPainelCamadas((v) => !v)
        } }}
        lupa={{ ativa: lupaOn, mudar: () => mudarLupa(!lupaOn) }} janela={{ ativa: janelaAtiva(jan) || painelJanela, abrir: () => setPainelJanela((v) => !v) }} soRx={{ ativo: soRx, mudar: setSoRx }} />
    </div>
  )
}

/** Marco arrastável: ponto pequeno e nítido, área de toque grande e invisível, nome no foco do teclado. */
export function Marco({ p, k, cor, onDown, nome, apagado, ativo, rotulo, rotuloEsq, rotuloAbaixo, aoTeclado, n, feito }: { p: Vec; k: number; cor: string; onDown: (e: RPE<SVGElement>) => void; nome: string; apagado?: boolean; ativo?: boolean; /** número de ordem do ponto (passo Marcar): o mesmo do painel e do "Como marcar" */ n?: number; /** ponto já marcado: o número fica, com o sinal de feito */ feito?: boolean; rotulo?: string; /** rótulo à esquerda do ponto (perto da borda direita da imagem) */ rotuloEsq?: boolean; /** rótulo abaixo do ponto (perto da borda de cima) */ rotuloAbaixo?: boolean; aoTeclado?: (d: Vec) => void }) {
  // marco que não se edita neste passo: pontinho discreto, sem contorno e sem pegar o toque
  if (apagado && n === undefined) return <circle className="v-marco" cx={p.x} cy={p.y} r={2.4 * k} fill={cor} opacity={0.7} style={{ pointerEvents: 'none' }} aria-hidden="true" />
  if (apagado) return <g className="v-marco" opacity={0.78} style={{ pointerEvents: 'none' }} aria-hidden="true"><NumeroMarco p={p} k={k} cor={cor} n={n!} feito={feito} pequeno /></g>
  return (
    <g className="v-marco" opacity={apagado ? 0.35 : 1} style={{ cursor: 'move' }} tabIndex={aoTeclado ? 0 : undefined} role={aoTeclado ? 'group' : 'img'} aria-label={nome}
      data-ponto={aoTeclado ? nome : undefined} data-numero={n}
      aria-description={aoTeclado ? 'Use as setas para ajustar. Shift com as setas acelera.' : undefined}
      onPointerDown={(e) => { e.stopPropagation(); marcoAtual = { n, cor }; onDown(e) }}
      onKeyDown={(e) => {
        const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]
        if (d && aoTeclado && !e.altKey && !e.metaKey && !e.ctrlKey) { e.preventDefault(); e.stopPropagation(); const s = (e.shiftKey ? 10 : 1) * k; aoTeclado({ x: d[0] * s, y: d[1] * s }) }
      }}>
      <title>{nome}</title>
      <circle cx={p.x} cy={p.y} r={22 * k} fill="transparent" />
      {ativo && <circle cx={p.x} cy={p.y} r={11 * k} fill="none" stroke={cor} strokeOpacity={0.45} strokeWidth={3 * k} />}
      {n === undefined ? <circle cx={p.x} cy={p.y} r={5.5 * k} fill={cor} stroke="#0b0c0d" strokeWidth={1.6 * k} /> : <NumeroMarco p={p} k={k} cor={cor} n={n} feito={feito} />}
      {rotulo && <text className="c-rot" x={p.x + (rotuloEsq ? -10 : 10) * k} y={p.y + (rotuloAbaixo ? 21 : -9) * k} textAnchor={rotuloEsq ? 'end' : undefined} fontSize={12 * k} fill="#fff" stroke="#0b0c0d" strokeWidth={3 * k} paintOrder="stroke" fontWeight={650} fontFamily="system-ui, -apple-system, Segoe UI, Roboto, sans-serif" style={{ pointerEvents: 'none' }}>{rotulo}</text>}
    </g>
  )
}

/**
 * Bolinha numerada do passo Marcar: disco escuro pequeno com o contorno e o número na cor da medida (legível sobre
 * osso claro ou escuro). O centro do disco é o ponto. Feito: um selo com o visto no canto, o número fica.
 */
export function NumeroMarco({ p, k, cor, n, feito, pequeno }: { p: Vec; k: number; cor: string; n: number; feito?: boolean; pequeno?: boolean }) {
  const r = (pequeno ? 7.4 : n > 9 ? 8.8 : 8.2) * k, fs = (pequeno ? 9.2 : n > 9 ? 9.6 : 10.6) * k
  const sx = p.x + r * 0.78, sy = p.y - r * 0.78, sr = (pequeno ? 3.4 : 4) * k
  return <>
    <circle cx={p.x} cy={p.y} r={r} fill="rgba(11,12,13,.8)" stroke={cor} strokeWidth={1.7 * k} />
    <text x={p.x} y={p.y + fs * 0.36} textAnchor="middle" fontSize={fs} fontWeight={800} fill={cor} fontFamily="system-ui, -apple-system, Segoe UI, Roboto, sans-serif" style={{ pointerEvents: 'none', fontVariantNumeric: 'tabular-nums' }}>{n}</text>
    {feito && <g>
      <circle cx={sx} cy={sy} r={sr} fill={cor} stroke="#0b0c0d" strokeWidth={1.1 * k} />
      <path d={`M${sx - sr * 0.5} ${sy + sr * 0.02}l${sr * 0.36} ${sr * 0.38}l${sr * 0.66} ${-sr * 0.72}`} fill="none" stroke="#0b0c0d" strokeWidth={1.2 * k} strokeLinecap="round" strokeLinejoin="round" />
    </g>}
  </>
}

/** Linha de medida sobre a radiografia, com espessura constante na tela. */
export function Traco({ a, b, k, cor, tracejado, larg = 2 }: { a: Vec; b: Vec; k: number; cor: string; tracejado?: boolean; larg?: number }) {
  return <line className="c-med" x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={cor} strokeWidth={larg * k} strokeDasharray={tracejado ? `${6 * k} ${5 * k}` : undefined} strokeLinecap="round" style={{ pointerEvents: 'none' }} />
}

/** Etiqueta de valor sobre a radiografia (fundo escuro, legível em qualquer região). */
/** Escala de exemplo no desenho (AB-16): os rótulos com mm dentro deste contexto ganham "≈". */
export const EscalaExemploCtx = createContext(false)
/** O texto puro de um rótulo (string, número ou lista deles); null quando tem elemento dentro. */
function textoPuro(children: ReactNode): string | null {
  const partes = Children.toArray(children)
  return partes.every((x) => typeof x === 'string' || typeof x === 'number') ? partes.join('') : null
}
export function Etiqueta({ p, k, children, cor = '#fff', fim, referencia }: { referencia: ReferenciaRotulo | null; p: Vec; k: number; children: ReactNode; cor?: string; fim?: boolean }) {
  const exemplo = useContext(EscalaExemploCtx), t = exemplo ? textoPuro(children) : null
  if (t !== null) children = aproximarTexto(t, true)
  // A referência mora no cartão do painel, no laudo e na faixa da exportação. Escrita aqui, ela tapava o osso e o implante.
  const dica = referencia ? linhasDoRotulo(referencia).join(' ') : ''
  return <text data-etiqueta="" className="c-rot" x={p.x} y={p.y} textAnchor={fim ? 'end' : undefined} fontSize={12.5 * k} fill={cor} stroke="#0b0c0d" strokeWidth={3.2 * k} paintOrder="stroke" fontWeight={700} fontFamily="system-ui, -apple-system, Segoe UI, Roboto, sans-serif" style={{ pointerEvents: 'none' }}>{children}
    {dica && <title>{dica}</title>}
  </text>
}

/** Cores do molde (acetato) sobre a radiografia: ciano no acetábulo e na placa, âmbar no fêmur e nos parafusos. */
export const MOLDE = { ciano: '#5fd4ff', ambar: '#ffb347', halo: 'rgba(0,0,0,.62)' }

/**
 * Contorno de molde: linha fina e nítida (1,25 px na tela) sobre um halo escuro fino, sem preenchimento
 * (véu de 5% no máximo), como a transparência de acetato do fabricante.
 */
export function Molde({ d, k, cor, larg = 1.25, veu = 0.05, tracejado, halo = 1.3 }: { d: string; k: number; cor: string; larg?: number; veu?: number; tracejado?: boolean; /** largura extra do halo escuro (px na tela) */ halo?: number }) {
  const dash = tracejado ? `${5 * k} ${4 * k}` : undefined
  return (
    <g className="c-impl" style={{ pointerEvents: 'none' }}>
      <path d={d} fill="none" stroke={MOLDE.halo} strokeWidth={(larg + halo) * k} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={dash} />
      <path d={d} fill={veu > 0 ? cor : 'none'} fillOpacity={veu} stroke={cor} strokeWidth={larg * k} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={dash} />
    </g>
  )
}

export const caminhoPts = (pts: Vec[], fechar = true) => `M${pts.map((p) => `${p.x} ${p.y}`).join('L')}${fechar ? 'Z' : ''}`
export const caminhoCirculo = (c: Vec, r: number) => `M${c.x - r} ${c.y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`

/** Janela da radiografia (só a imagem, nunca o desenho): brilho, contraste e inverter. Guardada na sessão, igual em todos os módulos. */
export interface Janela { brilho: number; contraste: number; inv: boolean }
const JANELA_PADRAO: Janela = { brilho: 0, contraste: 1, inv: false }
const CHAVE_JANELA = 'oq-v2-janela'
export const janelaAtiva = (j: Janela) => j.brilho !== 0 || j.contraste !== 1 || j.inv
export function useJanela(): [Janela, (n: Janela | ((j: Janela) => Janela)) => void] {
  const [j, setJ] = useState<Janela>(() => { try { return { ...JANELA_PADRAO, ...JSON.parse(sessionStorage.getItem(CHAVE_JANELA) ?? '{}') } } catch { return JANELA_PADRAO } })
  useEffect(() => { try { sessionStorage.setItem(CHAVE_JANELA, JSON.stringify(j)) } catch { /* sem sessão */ } }, [j])
  return [j, setJ]
}
/** Filtro SVG da janela: contraste em torno do cinza médio, brilho somado, e a inversão por último. */
function FiltroJanela({ id, j }: { id: string; j: Janela }) {
  const b = String(j.contraste), c = String(0.5 * (1 - j.contraste) + j.brilho)
  return (
    <filter id={id} colorInterpolationFilters="sRGB">
      <feComponentTransfer><feFuncR type="linear" slope={b} intercept={c} /><feFuncG type="linear" slope={b} intercept={c} /><feFuncB type="linear" slope={b} intercept={c} /></feComponentTransfer>
      {j.inv && <feComponentTransfer><feFuncR type="table" tableValues="1 0" /><feFuncG type="table" tableValues="1 0" /><feFuncB type="table" tableValues="1 0" /></feComponentTransfer>}
    </filter>
  )
}
/**
 * Fecha o painel com Esc e com um toque fora dele. Os botões que abrem o painel levam `data-painel-visor` e ficam de
 * fora (eles mesmos alternam), senão o toque fecharia e o clique reabriria.
 */
function useFecharFora(ref: RefObject<HTMLElement | null>, fechar: () => void) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar() }
    const fora = (e: PointerEvent) => { const t = e.target as Element | null; if (t && !ref.current?.contains(t) && !t.closest('[data-painel-visor]')) fechar() }
    addEventListener('keydown', esc); addEventListener('pointerdown', fora)
    return () => { removeEventListener('keydown', esc); removeEventListener('pointerdown', fora) }
  }, [ref, fechar])
}
export function PainelJanela({ j, aoMudar, fechar }: { j: Janela; aoMudar: (j: Janela) => void; fechar: () => void }) {
  // sempre com sinal ("+0", "+20", "−10"): o zero do meio da barra não parece erro
  const num = (v: number) => { const n = Math.round(v * 100); return `${n < 0 ? '−' : '+'}${Math.abs(n)}` }
  const ref = useRef<HTMLDivElement>(null)
  useFecharFora(ref, fechar)
  return (
    <div ref={ref} className="v-janela" role="dialog" aria-label="Brilho e contraste da radiografia" onPointerDown={(e) => e.stopPropagation()}>
      <label><span>Brilho <b>{num(j.brilho)}</b></span><input className="com-centro" style={{ ['--centro' as string]: '50%' }} type="range" min={-0.4} max={0.4} step={0.02} value={j.brilho} onChange={(e) => aoMudar({ ...j, brilho: Number(e.target.value) })} /></label>
      <label><span>Contraste <b>{num(j.contraste - 1)}</b></span><input className="com-centro" style={{ ['--centro' as string]: `${((1 - 0.5) / (2.2 - 0.5)) * 100}%` }} type="range" min={0.5} max={2.2} step={0.05} value={j.contraste} onChange={(e) => aoMudar({ ...j, contraste: Number(e.target.value) })} /></label>
      <div className="v-janela-pe">
        <button type="button" className={j.inv ? 'on' : ''} aria-pressed={j.inv} onClick={() => aoMudar({ ...j, inv: !j.inv })}>Inverter</button>
        <button type="button" onClick={() => aoMudar(JANELA_PADRAO)} disabled={!janelaAtiva(j)}>Original</button>
        <button type="button" className="v-janela-x" onClick={fechar} aria-label="Fechar"><Icone nome="fechar" tam={16} /></button>
      </div>
    </div>
  )
}

/** Zoom do visor: aproximar, afastar e alternar entre "ver tudo" e a região do passo; janela e "só a radiografia" quando o visor tem. */
export function BotoesZoom({ mais, menos, tudo, temRegiao, alternar, ajustar, janela, soRx, camadas, lupa }: { lupa?: { ativa: boolean; mudar: () => void }; mais: () => void; menos: () => void; tudo: boolean; temRegiao: boolean; alternar: () => void; ajustar?: () => void; janela?: { ativa: boolean; abrir: () => void }; soRx?: { ativo: boolean; mudar: (v: boolean) => void }; camadas?: { ativa: boolean; abrir: () => void } }) {
  const rot = !temRegiao ? 'Ajustar' : tudo ? 'Região' : 'Tudo'
  return (
    <div className="v-zoom">
      <button type="button" onClick={mais} aria-label="Aproximar" title="Aproximar"><Icone nome="mais" tam={18} /></button>
      <button type="button" onClick={menos} aria-label="Afastar" title="Afastar"><Icone nome="menos" tam={18} /></button>
      <button type="button" className="v-zoom-tudo" onClick={ajustar ?? alternar} aria-label="Ajustar à tela" title="Mostrar a radiografia inteira">
        <Icone nome="ajustar" tam={16} /><small>Ajustar</small>
      </button>
      {temRegiao && <button type="button" className="v-zoom-tudo" onClick={alternar} aria-label={tudo ? 'Enquadrar a região do passo' : 'Ver a radiografia inteira'} title={tudo ? 'Enquadrar a região do passo' : 'Ver a radiografia inteira'} aria-pressed={!tudo}>
        <Icone nome={tudo ? 'recolher' : 'ajustar'} tam={16} /><small>{rot}</small>
      </button>}
      {camadas && <button type="button" className={camadas.ativa ? 'on' : ''} onClick={camadas.abrir} aria-label="Camadas" title="Camadas (L)" data-painel-visor><Icone nome="camadas" tam={18} /></button>}
      {lupa && <button type="button" className={lupa.ativa ? 'on' : ''} onClick={lupa.mudar} aria-pressed={lupa.ativa} aria-label="Lupa de precisão" title="Lupa de precisão (Z)"><Icone nome="busca" tam={18} /></button>}
      {janela && <button type="button" className={janela.ativa ? 'on' : ''} onClick={janela.abrir} aria-label="Brilho e contraste" title="Brilho e contraste (J)" data-painel-visor><Icone nome="contraste" tam={18} /></button>}
      {soRx && <button type="button" className={soRx.ativo ? 'on' : ''} aria-label="Segure para ver só a radiografia" title="Segure para ver só a radiografia (O)"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); soRx.mudar(true) }} onPointerUp={() => soRx.mudar(false)} onPointerCancel={() => soRx.mudar(false)} onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); soRx.mudar(true) } }} onKeyUp={() => soRx.mudar(false)}><Icone nome="olho" tam={18} /></button>}
    </div>
  )
}

/**
 * "Fantasma" do molde: o tamanho anterior e o próximo, em contorno tracejado bem fino por trás do escolhido.
 * Liga e desliga em qualquer módulo com tamanhos (guardado na sessão, igual em todos).
 */
const CHAVE_FANTASMA = 'oq-v2-fantasma'
// um valor só para o módulo e o controle de camadas do visor (os dois ligam e desligam o mesmo fantasma)
let fantasmaLigado = (() => { try { return sessionStorage.getItem(CHAVE_FANTASMA) !== '0' } catch { return true } })()
const ouvintesFantasma = new Set<() => void>()
const mudarFantasma = (v: boolean) => { fantasmaLigado = v; try { sessionStorage.setItem(CHAVE_FANTASMA, v ? '1' : '0') } catch { /* sem sessão */ } ouvintesFantasma.forEach((f) => f()) }
export function useFantasma(): [boolean, (v: boolean) => void] {
  const v = useSyncExternalStore((f) => { ouvintesFantasma.add(f); return () => ouvintesFantasma.delete(f) }, () => fantasmaLigado, () => true)
  return [v, mudarFantasma]
}
/** O fantasma em SVG: o mesmo desenho do molde, só que tracejado, fino, sem preenchimento e sem rótulos (CSS .v-fantasma). */
export const Fantasma = ({ children }: { children: ReactNode }) => <g className="v-fantasma" aria-hidden="true">{children}</g>

/** Camadas do desenho no visor SVG: cada uma é uma classe das peças comuns (Marco, Traco, Molde, Etiqueta e texto). */
export type CamadaSvg = 'marcos' | 'medidas' | 'implante' | 'rotulos'
const SELETOR_CAMADA: Record<CamadaSvg, string> = { marcos: '.v-marco', medidas: '.c-med', implante: '.c-impl', rotulos: 'text' }
const NOME_CAMADA: Record<CamadaSvg, string> = { marcos: 'Marcos', medidas: 'Linhas de medida', implante: 'Implante', rotulos: 'Rótulos' }
/** Camadas escondidas deste módulo (pela rota), guardadas na sessão. */
export function useCamadas(): [CamadaSvg[], (c: CamadaSvg[]) => void] {
  const chave = `oq-v2-camadas:${typeof location === 'undefined' ? '' : location.hash.replace(/^#\/?/, '').split('?')[0]}`
  const [v, setV] = useState<CamadaSvg[]>(() => { try { return JSON.parse(sessionStorage.getItem(chave) ?? '[]') } catch { return [] } })
  useEffect(() => { try { sessionStorage.setItem(chave, JSON.stringify(v)) } catch { /* sem sessão */ } }, [chave, v])
  return [v, setV]
}
/** Painel compacto das camadas: um botão por camada que o visor tem agora (ligada = com o visto). */
export function PainelCamadas({ itens, fechar }: { itens: { id: string; rot: string; on: boolean; mudar: () => void }[]; fechar: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFecharFora(ref, fechar)
  return (
    <div ref={ref} className="v-janela v-camadas" role="group" aria-label="Camadas" onPointerDown={(e) => e.stopPropagation()}>
      {itens.length ? itens.map((x) => <button key={x.id} type="button" className={x.on ? 'on' : ''} aria-pressed={x.on} onClick={x.mudar}><i aria-hidden="true">{x.on && <Icone nome="check" tam={13} larg={2.6} />}</i>{x.rot}</button>)
        : <p>Nada desenhado neste passo.</p>}
      <button type="button" className="v-janela-x" onClick={fechar} aria-label="Fechar"><Icone nome="fechar" tam={16} /></button>
    </div>
  )
}
