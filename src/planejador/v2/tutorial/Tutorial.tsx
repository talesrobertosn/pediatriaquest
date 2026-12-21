/**
 * Tutorial "Como marcar" (DIRETOR, seção 4; pacote P3). Sempre sobre a radiografia real do caso pronto:
 *  - Ver: ponto por ponto, a bolinha pulsando no lugar, o nome, UMA frase de como achar e a miniatura ampliada.
 *  - Praticar: a pessoa toca; o app mostra a distância ao ponto do exemplo (mm, ou % sem escala), "bom", "quase" ou
 *    "refaça" com a dica, e no fim a nota, os pontos a melhorar e o efeito nas medidas (diferencasMedidas, do
 *    modo prova).
 *  - Guia: na radiografia da própria pessoa, o "Eu marco" vira um cartão no painel com a miniatura da radiografia
 *    de referência e a bolinha do ponto da etapa atual (nunca cobre a radiografia).
 * Teclado: T abre e fecha; ← → trocam de ponto; no Praticar, as setas movem a mira e Enter marca.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as RKE, type ReactNode } from 'react'
import { vec, type Vec } from '../../nucleo/geometria'
import { diferencasMedidas } from '../ensino/porMarco'
import { COR_GABARITO, PontoGabarito } from '../ensino/Prova'
import { ComTermos } from '../laudo/Termo'
import { Icone } from '../icones'
import type { Regiao } from '../VisorSvg'
import { avaliarToque, f1, LIMITES, nota, ROT_VEREDITO, type Toque, type Veredito } from './avaliar'
import { vistaDe } from './fontes'
import { dentroDaVista, enquadrar, nomeDaVista } from './enquadramento'
import { FiguraPerfilRD } from './figuraPerfilRD'
import type { FonteTutorial, PontoTut } from './tipos'
import './tutorial.css'

const OURO = '#f4cf7c'
/** nomes vêm em minúscula dos rótulos dos marcos ("cabeça, borda 1"): no título, com maiúscula */
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const CHAVE_VISTO = (f: string) => `oq-tutorial-visto:${f}`
export const jaViu = (f: string) => { try { return localStorage.getItem(CHAVE_VISTO(f)) === '1' } catch { return true } }
const marcarVisto = (f: string) => { try { localStorage.setItem(CHAVE_VISTO(f), '1') } catch { /* sem armazenamento */ } }

/** fator imagem ÷ tela de um SVG com viewBox `r` (meet): para traços e raios em pixels de tela */
function useEscala(r: Regiao) {
  const ref = useRef<SVGSVGElement>(null)
  const [k, setK] = useState(Math.max(r.w, r.h) / 600)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const medir = () => { const b = el.getBoundingClientRect(); if (b.width > 0 && b.height > 0) setK(Math.max(r.w / b.width, r.h / b.height)) }
    medir()
    const ro = new ResizeObserver(medir); ro.observe(el)
    return () => ro.disconnect()
  }, [r.w, r.h])
  return { ref, k }
}

const vb = (r: Regiao) => `${r.x} ${r.y} ${r.w} ${r.h}`
const Imagens = ({ f }: { f: FonteTutorial }) => <>{f.imagens.map((im) => <image key={im.url} href={im.url} x={im.x} y={0} width={im.w} height={im.h} transform={f.espelho ? `translate(${2 * im.x + im.w} 0) scale(-1 1)` : undefined} />)}</>

/** a mesma fonte espelhada na horizontal (radiografia própria do lado oposto ao do exemplo): imagem e pontos */
export function espelharFonte(f: FonteTutorial): FonteTutorial {
  const x = (q: Vec) => { const im = f.imagens.find((i) => q.x >= i.x && q.x <= i.x + i.w) ?? f.imagens[0]; return vec(2 * im.x + im.w - q.x, q.y) }
  return {
    ...f, espelho: !f.espelho,
    pontos: f.pontos.map((q) => ({ ...q, p: x(q.p), regiao: { ...q.regiao, x: x(vec(q.regiao.x + q.regiao.w, 0)).x },
      livre: q.livre ? (q.livre.tipo === 'reta' ? { tipo: 'reta' as const, a: x(q.livre.a), b: x(q.livre.b) } : { ...q.livre, c: x(q.livre.c) }) : undefined })),
    gabarito: Object.fromEntries(Object.entries(f.gabarito).map(([k, v]) => [k, x(v)])),
  }
}

/** Centro exposto para ver a cortical. O número fica deslocado para dentro do quadro. */
function Alvo({ p, k, n, reg, cor = OURO }: { p: Vec; k: number; n: number; reg: Regiao; cor?: string }) {
  const dx = (p.x < reg.x + reg.w / 2 ? 1 : -1) * 24
  const dy = (p.y < reg.y + reg.h / 2 ? 1 : -1) * 21
  return <g style={{ pointerEvents: 'none' }} transform={`translate(${p.x} ${p.y}) scale(${k})`}>
    <circle className="tu-pulso" r={11} fill="none" stroke={cor} strokeWidth={2} />
    <path d={`M${dx / 3},${dy / 3} L${dx},${dy}`} stroke="#101515" strokeWidth={4} />
    <path d={`M${dx / 3},${dy / 3} L${dx},${dy}`} stroke={cor} strokeWidth={2} />
    <circle r={10} stroke="#101515" strokeWidth={5} fill="none" />
    <circle r={10} stroke={cor} strokeWidth={2.5} fill="none" />
    <circle r={2} stroke="#101515" strokeWidth={1} fill={cor} />
    <circle cx={dx} cy={dy} r={12} fill="#101515" stroke={cor} strokeWidth={2} />
    <text x={dx} y={dy + 4} textAnchor="middle" fontSize={12} fontWeight={800} fill="white">{n}</text>
  </g>
}

function Bolinha({ p, k, apagada, cor = OURO }: { p: Vec; k: number; apagada?: boolean; cor?: string }) {
  return <circle cx={p.x} cy={p.y} r={6.5 * k} fill="rgba(18,24,26,.72)" stroke={cor} strokeWidth={1.6 * k} opacity={apagada ? 0.55 : 1} />
}

/** Só os marcos da mesma medida dão contexto ao ponto ativo. */
function Vizinhos({ f, pt, k }: { f: FonteTutorial; pt: PontoTut; k: number }) {
  const grupo = f.pontos.filter(q => q.grupo === pt.grupo && q.vista === pt.vista)
  return <>
    {grupo.length === 2 && !pt.livre && <line x1={grupo[0].p.x} y1={grupo[0].p.y} x2={grupo[1].p.x} y2={grupo[1].p.y}
      stroke="#5fd0c0" strokeWidth={1.5 * k} strokeDasharray={`${5 * k} ${4 * k}`} />}
    {grupo.filter(q => q !== pt).map(q => <g key={q.id} transform={`translate(${q.p.x} ${q.p.y}) scale(${k})`} opacity={0.8}>
      <circle r={8} fill="#101515" stroke="#fff" />
      <text y={3.5} fontSize={10} fill="#fff" textAnchor="middle">{f.pontos.indexOf(q) + 1}</text>
    </g>)}
  </>
}

/** a "liberdade" do ponto: a reta do eixo ou o contorno da cabeça, tracejados */
function Livre({ pt, k, cor }: { pt: PontoTut; k: number; cor: string }) {
  if (!pt.livre) return null
  const s = { fill: 'none', stroke: cor, strokeWidth: 1.6 * k, strokeDasharray: `${6 * k} ${5 * k}`, opacity: 0.9, style: { pointerEvents: 'none' as const } }
  return pt.livre.tipo === 'reta' ? <line x1={pt.livre.a.x} y1={pt.livre.a.y} x2={pt.livre.b.x} y2={pt.livre.b.y} {...s} /> : <circle cx={pt.livre.c.x} cy={pt.livre.c.y} r={pt.livre.r} {...s} />
}

/** O SVG externo ajusta a escala. O interno impede que a incidência ao lado apareça nas margens. */
function Quadro({ f, r, children }: { f: FonteTutorial; r: Regiao; children: ReactNode }) {
  return <svg x={r.x} y={r.y} width={r.w} height={r.h} viewBox={vb(r)} overflow="hidden">
    <Imagens f={f} />{children}
  </svg>
}

/** mini-mapa num canto: a radiografia inteira (da vista do ponto) com o retângulo de onde fica o recorte */
export function MiniMapa({ f, vista, r }: { f: FonteTutorial; vista: Regiao; r: Regiao }) {
  const e = Math.max(vista.w, vista.h) / 90
  return <svg className="tu-minimapa" viewBox={vb(vista)} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <rect x={vista.x} y={vista.y} width={vista.w} height={vista.h} fill="#0d1112" />
    <Imagens f={f} />
    <rect x={r.x} y={r.y} width={r.w} height={r.h} fill="rgba(244,207,124,.16)" stroke={OURO} strokeWidth={2.4 * e} />
    <rect x={vista.x} y={vista.y} width={vista.w} height={vista.h} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth={1.2 * e} />
  </svg>
}

function Miniatura({ f, r, children, rotulo }: { f: FonteTutorial; r: Regiao; children: (k: number) => ReactNode; rotulo: string }) {
  const { ref, k } = useEscala(r)
  const vista = vistaDe(f.imagens, { x: r.x + r.w / 2, y: r.y + r.h / 2 }, f.altura)
  return <div className="tu-mini" role="img" aria-label={rotulo}>
    <svg ref={ref} className="tu-mini-svg" viewBox={vb(r)} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <Quadro f={f} r={r}>{children(k)}</Quadro>
    </svg>
    {(r.w < vista.w || r.h < vista.h) && <MiniMapa f={f} vista={vista} r={r} />}
  </div>
}

function AlternarDetalhe({ detalhe, mudar }: { detalhe: boolean; mudar: () => void }) {
  return <button type="button" className="tu-detalhe" onClick={mudar}>
    <Icone nome="ajustar" tam={16} />{detalhe ? 'Ver imagem inteira' : 'Ver detalhe'}
  </button>
}

function Tecnica({ f, pt }: { f: FonteTutorial; pt: PontoTut }) {
  const rota = f.ferramenta.split(':')[0]
  if (rota !== 'radio-distal' && rota !== 'quadril') return null
  return <details className="tu-tecnica">
    <summary>Como conferir a radiografia</summary>
    {rota === 'quadril' ? <>
      <p>Na AP da pelve, confira se aparecem os dois acetábulos e os fêmures proximais. Localize as duas lágrimas antes de traçar a referência da pelve.</p>
      <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10791152/" target="_blank" rel="noreferrer">Posicionamento da pelve</a>
      {' · '}<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC4511692/" target="_blank" rel="noreferrer">Referências na ATQ</a>
    </> : <>
      <p>{pt.vista === 'perfil'
        ? 'Confira se vê as bordas palmar e dorsal da superfície articular do rádio. A rotação do antebraço pode alterar a inclinação medida.'
        : 'Na PA, identifique o rádio do lado do polegar. Use o centro da diáfise em duas alturas para traçar o eixo do rádio.'}</p>
      <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8017069/" target="_blank" rel="noreferrer">Técnica de medição do punho</a>
    </>}
  </details>
}

type Modo = 'ver' | 'praticar'
interface Tentativa { primeira: Toque; ultima: Toque; /** o toque atual (NaN depois de "Tentar de novo") */ p: Vec; /** o primeiro toque */ p1: Vec }

/** O tutorial inteiro (Ver e Praticar), numa camada sobre a tela; Esc ou T fecham. */
export function DialogoTutorial({ f, modo: modo0 = 'ver', inicio = 0, fechar, aoMedir, rotMedir = 'Agora marque sozinho' }: {
  f: FonteTutorial; modo?: Modo; inicio?: number; fechar: () => void; aoMedir?: () => void; rotMedir?: string
}) {
  const [modo, setModo] = useState<Modo>(modo0)
  const [i, setI] = useState(Math.min(inicio, f.pontos.length - 1))
  // praticar: a lista de pontos da rodada (todos ou só os a melhorar), o toque de cada um e a mira do teclado
  const [rodada, setRodada] = useState<number[]>(() => f.pontos.map((_, j) => j))
  const [j, setJ] = useState(0)
  const [tent, setTent] = useState<Record<string, Tentativa>>({})
  const [fim, setFim] = useState(false)
  const [mira, setMira] = useState<Vec | null>(null)
  const caixa = useRef<HTMLDivElement>(null)
  const antes = useRef<Element | null>(null)
  useEffect(() => { antes.current = document.activeElement; caixa.current?.focus(); marcarVisto(f.ferramenta); return () => { (antes.current as HTMLElement | null)?.focus?.() } }, [f.ferramenta])

  const idx = modo === 'ver' ? i : rodada[Math.min(j, rodada.length - 1)]
  const pt = f.pontos[idx]
  const vista = vistaDe(f.imagens, pt.p, f.altura)
  const refPx = Math.max(vista.w, vista.h)
  const t = tent[pt.id]
  // no fim: a radiografia com todos os pontos (os da pessoa em dourado, os do exemplo em lilás)
  const [detalhe, setDetalhe] = useState(false)
  const reg = fim ? { x: 0, y: 0, w: f.largura, h: f.altura } : enquadrar(f, pt.p, detalhe)
  const regMini = enquadrar(f, modo === 'praticar' && t ? t.ultima.alvo : pt.p, !detalhe)
  const { ref, k } = useEscala(reg)

  const irVer = (n: number) => { setDetalhe(false); setI(Math.max(0, Math.min(f.pontos.length - 1, n))) }
  const comecarPratica = (lista?: number[]) => {
    const l = lista ?? f.pontos.map((_, x) => x)
    setModo('praticar'); setDetalhe(false); setRodada(l); setJ(0); setFim(false); setMira(null)
    setTent((v) => (lista ? Object.fromEntries(Object.entries(v).filter(([id]) => !l.some((x) => f.pontos[x].id === id))) : {}))
  }
  const marcar = useCallback((p: Vec) => {
    if (modo !== 'praticar' || fim || !dentroDaVista(p, reg)) return
    const r = avaliarToque(p, pt, f.mmPorPx, refPx)
    setTent((v) => ({ ...v, [pt.id]: { primeira: v[pt.id]?.primeira ?? r, p1: v[pt.id]?.p1 ?? p, ultima: r, p } }))
  }, [modo, fim, pt, f.mmPorPx, refPx, reg])
  const deNovo = () => setTent((v) => { const n = { ...v }; if (n[pt.id]) n[pt.id] = { ...n[pt.id], p: vec(NaN, NaN) }; return n })
  const tocado = !!t && Number.isFinite(t.p.x)
  const seguir = () => { setMira(null); setDetalhe(false); if (j >= rodada.length - 1) setFim(true); else setJ(j + 1) }

  // clique ou toque na radiografia → coordenada da imagem
  const aoClicar = (e: React.PointerEvent<SVGSVGElement>) => {
    if (modo !== 'praticar' || fim || tocado) return
    const svg = ref.current, m = svg?.getScreenCTM()
    if (!svg || !m) return
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    marcar(vec(q.x, q.y))
  }
  // teclado no visor (Praticar): setas movem a mira, Shift = 10×, Enter marca
  const aoTeclarVisor = (e: RKE<SVGSVGElement>) => {
    if (modo !== 'praticar' || fim || tocado) return
    const passo = (e.shiftKey ? 10 : 1.5) * k * 6
    const m = mira ?? vec(reg.x + reg.w / 2, reg.y + reg.h / 2)
    const d: Record<string, Vec> = { ArrowLeft: vec(-passo, 0), ArrowRight: vec(passo, 0), ArrowUp: vec(0, -passo), ArrowDown: vec(0, passo) }
    if (d[e.key]) { e.preventDefault(); e.stopPropagation(); setMira(vec(Math.max(reg.x, Math.min(reg.x + reg.w, m.x + d[e.key].x)), Math.max(reg.y, Math.min(reg.y + reg.h, m.y + d[e.key].y)))) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); marcar(m) }
  }
  // teclas do diálogo: Esc fecha; ← → trocam de ponto no Ver
  const aoTeclar = (e: RKE<HTMLDivElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); fechar(); return }
    if (modo === 'ver' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !(e.target as Element).closest('svg')) { e.preventDefault(); irVer(i + (e.key === 'ArrowRight' ? 1 : -1)) }
  }

  // ---- fim da prática: nota, pontos a melhorar e o efeito nas medidas
  const resumoFim = useMemo(() => {
    if (!fim) return null
    const feitos = rodada.map((x) => f.pontos[x]).filter((q) => tent[q.id])
    const vs: Veredito[] = feitos.map((q) => tent[q.id].primeira.veredito)
    const melhorar = feitos.filter((q) => tent[q.id].primeira.veredito !== 'bom').sort((a, b) => tent[b.id].primeira.dist - tent[a.id].primeira.dist)
    // as medidas com os pontos da primeira tentativa, contra as do exemplo
    const primeiras = { ...f.gabarito, ...Object.fromEntries(feitos.map((q) => [q.id, tent[q.id].p1])) }
    const difs = f.medidas ? diferencasMedidas(f.medidas(primeiras), f.medidas(f.gabarito)).filter((d) => Math.abs(d.delta) >= 0.1).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 3) : []
    return { n: nota(vs), bons: vs.filter((v) => v === 'bom').length, total: vs.length, melhorar, difs }
  }, [fim]) // eslint-disable-line react-hooks/exhaustive-deps

  const un = f.mmPorPx ? 'mm' : '%'
  const lim = f.mmPorPx ? LIMITES.mm : LIMITES.pct
  const num = idx + 1
  const cena = (kk: number) => {
    if (modo === 'ver') return <>
      <Vizinhos f={f} pt={pt} k={kk} /><Livre pt={pt} k={kk} cor={OURO} />
      <Alvo p={pt.p} k={kk} n={num} reg={reg} />
    </>
    return <>
      {/* pontos já praticados nesta rodada: só os da pessoa, discretos */}
      {rodada.slice(0, j).map((x) => { const q = f.pontos[x], tt = tent[q.id]; return tt && Number.isFinite(tt.p.x) ? <Bolinha key={q.id} p={tt.p} k={kk} apagada /> : null })}
      {tocado && <>
        {t!.ultima.veredito !== 'bom' && <Livre pt={pt} k={kk} cor={COR_GABARITO} />}
        <PontoGabarito g={t!.ultima.alvo} sua={t!.p} k={kk} />
        <Bolinha p={t!.p} k={kk} cor={OURO} />
      </>}
      {!tocado && mira && <g style={{ pointerEvents: 'none' }}><circle cx={mira.x} cy={mira.y} r={10 * kk} fill="none" stroke={OURO} strokeWidth={2 * kk} />
        <line x1={mira.x - 16 * kk} y1={mira.y} x2={mira.x + 16 * kk} y2={mira.y} stroke={OURO} strokeWidth={1.4 * kk} /><line x1={mira.x} y1={mira.y - 16 * kk} x2={mira.x} y2={mira.y + 16 * kk} stroke={OURO} strokeWidth={1.4 * kk} /></g>}
    </>
  }

  const chip = (v: Veredito) => <span className={`tu-chip ${v}`}>{ROT_VEREDITO[v]}</span>

  let lado: ReactNode
  if (modo === 'praticar' && fim && resumoFim) lado = <div className="tu-fim">
    <div className="tu-nota"><b>{f1(resumoFim.n)}</b><span>de 10<small>{resumoFim.bons} de {resumoFim.total} pontos bons</small></span></div>
    {resumoFim.melhorar.length > 0 ? <>
      <h3>Para melhorar</h3>
      <ul className="tu-melhorar">{resumoFim.melhorar.slice(0, 5).map((q) => { const tt = tent[q.id].primeira; return <li key={q.id}>
        <button type="button" onClick={() => comecarPratica([f.pontos.indexOf(q)])}>{chip(tt.veredito)}<span><b>{cap(q.nome)}</b> · a {f1(tt.dist)} {tt.un}<small>{q.frase}</small></span></button></li> })}</ul>
    </> : <p className="tu-texto">Todos os pontos perto do exemplo. Muito bom.</p>}
    {resumoFim.difs.length > 0 && <>
      <h3>Efeito nas medidas</h3>
      <ul className="tu-difs">{resumoFim.difs.map((d) => <li key={d.rot}><ComTermos texto={d.rot} ids={f.termos} />: você {f1(d.sua)}{d.un === '°' || d.un === '%' ? d.un : ` ${d.un}`} · exemplo {f1(d.gabarito)}{d.un === '°' || d.un === '%' ? d.un : ` ${d.un}`}</li>)}</ul>
    </>}
    <p className="tu-nota-rodape">Bom: menos de {lim.bom} {un} · quase: menos de {lim.quase} {un}. Critério do app{f.escalaExemplo && f.mmPorPx ? '; mm na escala de exemplo' : ''}. O gabarito é a marcação do exemplo.</p>
  </div>
  else lado = <>
    <div className="tu-progresso" aria-hidden="true">{(modo === 'ver' ? f.pontos.map((_, x) => x) : rodada).map((x, y) => {
      const q = f.pontos[x], tt = tent[q.id]
      const cls = modo === 'ver' ? (x === i ? 'atual' : x < i ? 'feito' : '') : y === j ? 'atual' : tt ? tt.primeira.veredito : ''
      return <i key={q.id} className={cls} />
    })}</div>
    <p className="tu-grupo">{modo === 'ver' ? `Ponto ${num} de ${f.pontos.length}` : `Praticar · ${j + 1} de ${rodada.length}`} · {pt.grupo}</p>
    <div className="tu-controles"><b>{nomeDaVista(f, pt)}</b>
      <AlternarDetalhe detalhe={detalhe} mudar={() => { setDetalhe(!detalhe); setMira(null) }} />
    </div>
    <div className="tu-ponto">
      {(modo === 'ver' || tocado) && <Miniatura f={f} r={regMini} rotulo={`${detalhe ? 'Imagem inteira' : 'Detalhe'} de ${pt.nome}`}>
        {(kk) => modo === 'ver' ? <><Livre pt={pt} k={kk} cor="rgba(244,207,124,.8)" /><Alvo p={pt.p} k={kk} n={num} reg={regMini} /></>
          : <><PontoGabarito g={t!.ultima.alvo} sua={t!.p} k={kk} /><Bolinha p={t!.p} k={kk} /></>}
      </Miniatura>}
      <div>
        <h2><span className="tu-n">{num}</span>{cap(pt.nome)}</h2>
        <p className="tu-texto"><ComTermos texto={cap(pt.frase)} ids={f.termos} /></p>
      </div>
    </div>
    <Tecnica f={f} pt={pt} />
    {pt.figura && (modo === 'ver' || tocado) && <FiguraPerfilRD qual={pt.figura} numeros={numerosFigura(f, pt)} />}
    {modo === 'praticar' && !tocado && <p className="tu-dica-toque" role="status">Toque na radiografia onde fica este ponto.</p>}
    {modo === 'praticar' && tocado && <div className={`tu-resultado ${t!.ultima.veredito}`} role="status">
      {chip(t!.ultima.veredito)}<b>a {f1(t!.ultima.dist)} {t!.ultima.un}</b>
      {t!.ultima.dica && <span>{t!.ultima.dica}</span>}
    </div>}
  </>

  const rodape = modo === 'ver'
    ? <>
      <button type="button" className="v-btn borda" disabled={i === 0} onClick={() => irVer(i - 1)} aria-label="Ponto anterior"><Icone nome="voltar" tam={18} /></button>
      {i < f.pontos.length - 1
        ? <button type="button" className="v-btn primario" onClick={() => irVer(i + 1)}>Próximo ponto<Icone nome="seta" tam={18} /></button>
        : <button type="button" className="v-btn primario" onClick={() => comecarPratica()}><Icone nome="mao" tam={18} />Praticar</button>}
    </>
    : fim ? <>
      <button type="button" className="v-btn borda" onClick={() => comecarPratica()}>Praticar de novo</button>
      {aoMedir ? <button type="button" className="v-btn primario" onClick={() => { fechar(); aoMedir() }}>{rotMedir}<Icone nome="seta" tam={18} /></button>
        : <button type="button" className="v-btn primario" onClick={fechar}>Fechar</button>}
    </>
    : tocado ? <>
      {t!.ultima.veredito !== 'bom' ? <button type="button" className="v-btn borda" onClick={deNovo}>Tentar de novo</button> : <span />}
      <button type="button" className="v-btn primario" onClick={seguir}>{j >= rodada.length - 1 ? 'Ver a nota' : 'Próximo'}<Icone nome="seta" tam={18} /></button>
    </>
    : <>
      <button type="button" className="v-btn borda" onClick={seguir}>Pular</button>
      <button type="button" className="v-btn borda" onClick={() => { setModo('ver'); setI(idx) }}><Icone nome="olho" tam={18} />Mostrar</button>
    </>

  return <div className="tu-fundo" onPointerDown={(e) => { if (e.target === e.currentTarget) fechar() }}>
    <div ref={caixa} className="tu-caixa" role="dialog" aria-modal="true" aria-label={`Como marcar: ${f.titulo}`} tabIndex={-1} onKeyDown={aoTeclar}>
      <header className="tu-topo">
        <div className="tu-titulo"><small>Como marcar</small><b>{f.titulo}</b></div>
        <div className="tu-abas" role="tablist" aria-label="Modo">
          <button type="button" role="tab" aria-selected={modo === 'ver'} className={modo === 'ver' ? 'on' : ''} onClick={() => setModo('ver')}><Icone nome="olho" tam={16} />Ver</button>
          <button type="button" role="tab" aria-selected={modo === 'praticar'} className={modo === 'praticar' ? 'on' : ''} onClick={() => { if (modo !== 'praticar') comecarPratica() }}><Icone nome="mao" tam={16} />Praticar</button>
        </div>
        <button type="button" className="v-btn icone" onClick={fechar} aria-label="Fechar o tutorial (Esc)"><Icone nome="fechar" /></button>
      </header>
      <div className="tu-corpo">
        <div className={`tu-visor${modo === 'praticar' && !tocado && !fim ? ' tocavel' : ''}`}>
          <svg ref={ref} viewBox={vb(reg)} preserveAspectRatio="xMidYMid meet" onPointerDown={aoClicar} onKeyDown={aoTeclarVisor}
            tabIndex={modo === 'praticar' && !fim ? 0 : -1} role="img" aria-label={modo === 'praticar' ? `Radiografia: toque onde fica ${pt.nome} (setas movem a mira, Enter marca)` : `Radiografia com o ponto ${num}: ${pt.nome}`}>
            <Quadro f={f} r={reg}>{fim ? rodada.map((x) => { const q = f.pontos[x], tt = tent[q.id]; return tt ? <g key={q.id}><PontoGabarito g={tt.primeira.alvo} sua={tt.p1} k={k} /><Bolinha p={tt.p1} k={k} /></g> : null }) : cena(k)}</Quadro>
          </svg>
          {f.credito && <span className="tu-credito">{f.credito}</span>}
        </div>
        <aside className="tu-lado">
          <div className="tu-lado-rola">{lado}</div>
          <div className="tu-rodape">{rodape}</div>
        </aside>
      </div>
    </div>
  </div>
}

/**
 * Guia ao lado na radiografia da própria pessoa: miniatura da radiografia de referência com a bolinha do ponto da
 * etapa atual, o nome e a frase. Fica no painel (nunca sobre a radiografia).
 */

/** o número (na radiografia) dos dois pontos que o esquema do ponto mostra */
function numerosFigura(f: FonteTutorial, pt: PontoTut): [number, number] {
  const ids = f.pontos.map((q, x) => ({ q, n: x + 1 })).filter((o) => o.q.figura && o.q.figura === pt.figura)
  return [ids[0]?.n ?? 1, ids[1]?.n ?? 2]
}

const CHAVE_RECOLHIDO = 'oq-guia-marcar-recolhido'
function usePrefRecolhido(): [boolean, (v: boolean) => void] {
  const [v, setV] = useState(() => { try { return localStorage.getItem(CHAVE_RECOLHIDO) === '1' } catch { return false } })
  return [v, (n: boolean) => { setV(n); try { localStorage.setItem(CHAVE_RECOLHIDO, n ? '1' : '0') } catch { /* sem armazenamento */ } }]
}

export function GuiaMarcar({ f: f0, ids, fechar, abrir, intro, corDe, recolhido: recolhidoDado, aoRecolher }: { f: FonteTutorial; ids?: string[]; /** só no guia que a pessoa abre (Medir sozinho): mostra o X */ fechar?: () => void; abrir: (i: number) => void; intro?: string; /** cor da medida de cada ponto (a mesma da bolinha na radiografia) */ corDe?: (id: string) => string | undefined
  /** recolhido: controlado de fora (useTutorial); sem isto, o guia guarda a escolha sozinho */ recolhido?: boolean; aoRecolher?: (v: boolean) => void }) {
  const [recProprio, setRecProprio] = usePrefRecolhido()
  const recolhido = recolhidoDado ?? recProprio
  const recolher = (v: boolean) => { setRecProprio(v); aoRecolher?.(v) }
  const [espelhado, setEspelhado] = useState(false)
  const f = useMemo(() => (espelhado ? espelharFonte(f0) : f0), [f0, espelhado])
  const lista = useMemo(() => { const l = ids?.length ? f.pontos.filter((q) => ids.includes(q.id)) : []; return l.length ? l : f.pontos }, [f, ids])
  const [s, setS] = useState(0)
  const [detalhe, setDetalhe] = useState(false)
  const etapa = lista.map(q => q.id).join('|')
  useEffect(() => { setS(0); setDetalhe(false) }, [etapa])
  // Mostra o exemplo logo abaixo da instrução fixa, sem deslocar a página ou o visor.
  const caixaGuia = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const guia = caixaGuia.current
    const painel = guia?.closest('.v-painel-rola')
    if (!guia || !painel || !fechar || recolhido) return
    const cabeca = painel.querySelector(':scope > .v-instrucao')
    const topo = cabeca?.getBoundingClientRect().bottom ?? painel.getBoundingClientRect().top
    const deslocamento = guia.getBoundingClientRect().top - topo - 8
    painel.scrollTop += deslocamento
  }, [etapa, recolhido, !!fechar])
  const [grande, setGrande] = useState(false)
  useEffect(() => {
    if (!grande) return
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setGrande(false) } }
    addEventListener('keydown', esc, true); return () => removeEventListener('keydown', esc, true)
  }, [grande])
  const pt = lista[Math.min(s, lista.length - 1)]
  if (!pt) return <section className="tu-guia">
    <div className="tu-guia-topo"><b>Sem exemplo para esta etapa</b>
      {fechar && <button type="button" className="tu-guia-x" onClick={fechar} aria-label="Fechar o guia"><Icone nome="fechar" tam={15} /></button>}
    </div>
  </section>
  const n = f.pontos.indexOf(pt) + 1
  const reg = enquadrar(f, pt.p, detalhe)
  const cor = corDe?.(pt.id) ?? OURO
  const marcas = (k: number) => <><Vizinhos f={f} pt={pt} k={k} /><Livre pt={pt} k={k} cor={cor} /><Alvo p={pt.p} k={k} n={n} reg={reg} cor={cor} /></>
  const controles = <div className="tu-controles"><b>{nomeDaVista(f, pt)}</b>
    <AlternarDetalhe detalhe={detalhe} mudar={() => setDetalhe(!detalhe)} />
  </div>
  const nav = lista.length > 1 && <div className="tu-guia-nav" role="group" aria-label="Pontos desta etapa">
    {lista.map((q, x) => <button key={q.id} type="button" className={x === s ? 'on' : ''} aria-pressed={x === s} onClick={() => { setS(x); setDetalhe(false) }} aria-label={q.nome}>{f.pontos.indexOf(q) + 1}</button>)}
  </div>
  return <section ref={caixaGuia} className="tu-guia" aria-label="Como marcar: guia">
    <div className="tu-guia-topo"><b><Icone nome="ponto" tam={15} />Como marcar{recolhido && <span className="tu-guia-ponto"> · {n}. {cap(pt.nome)}</span>}</b>
      <span className="tu-guia-acoes">
        {!recolhido && <button type="button" className={`tu-guia-esp${espelhado ? ' on' : ''}`} onClick={() => setEspelhado((v) => !v)} aria-pressed={espelhado} title="Sua radiografia é do outro lado? Espelhe o exemplo.">Espelhar</button>}
        <button type="button" className="tu-guia-rec" onClick={() => recolher(!recolhido)} aria-expanded={!recolhido} aria-label={recolhido ? 'Mostrar o guia' : 'Recolher o guia'}>{recolhido ? 'Mostrar' : 'Recolher'}</button>
        {fechar && <button type="button" className="tu-guia-x" onClick={fechar} aria-label="Fechar o guia"><Icone nome="fechar" tam={15} /></button>}
      </span></div>
    {!recolhido && intro && <p className="tu-texto" style={{ margin: 0 }}>{intro}</p>}
    {!recolhido && controles}
    {!recolhido && <div className="tu-guia-corpo">
      <button type="button" className="tu-guia-mini" onClick={() => setGrande(true)} aria-label={`Ampliar a referência do ponto ${n}`} title="Toque para ampliar">
        <Miniatura f={f} r={reg} rotulo={`Referência: ${pt.nome}`}>{marcas}</Miniatura>
        <span className="tu-guia-lupa" aria-hidden="true"><Icone nome="ajustar" tam={15} />Ampliar</span>
      </button>
      <div className="tu-guia-txt">
        <p className="tu-guia-nome"><span className="tu-n">{n}</span>{cap(pt.nome)}</p>
        <p className="tu-texto"><ComTermos texto={cap(pt.frase)} ids={f.termos} /></p>
        {pt.figura && <FiguraPerfilRD qual={pt.figura} numeros={numerosFigura(f, pt)} />}
        {nav}
        <Tecnica f={f} pt={pt} />
      </div>
    </div>}
    {grande && <div className="tu-ampliada" role="dialog" aria-modal="true" aria-label={`Referência ampliada: ponto ${n}, ${pt.nome}`} onClick={() => setGrande(false)}>
      <div className="tu-ampliada-caixa" onClick={(e) => e.stopPropagation()}>
        <div className="tu-ampliada-topo">
          <p className="tu-guia-nome"><span className="tu-n">{n}</span>{cap(pt.nome)}</p>
          <button type="button" className="tu-guia-x" onClick={() => setGrande(false)} aria-label="Fechar" autoFocus><Icone nome="fechar" tam={18} /></button>
        </div>
        {controles}
        <Miniatura f={f} r={reg} rotulo={`Referência ampliada: ${pt.nome}`}>{marcas}</Miniatura>
        <p className="tu-texto"><ComTermos texto={cap(pt.frase)} ids={f.termos} /></p>
        {pt.figura && <FiguraPerfilRD qual={pt.figura} numeros={numerosFigura(f, pt)} />}
        <div className="tu-ampliada-pe">{nav}<button type="button" className="v-btn borda" onClick={() => { setGrande(false); abrir(n - 1) }}>Abrir o tutorial neste ponto</button></div>
      </div>
    </div>}
  </section>
}

/** Primeira vez na ferramenta: um cartão pequeno no topo do painel (não é modal). */
export function CartaoPrimeiraVez({ f, ver }: { f: FonteTutorial; ver: () => void }) {
  const [fora, setFora] = useState(() => jaViu(f.ferramenta))
  // Guardar só depois de exibir o cartão. Ao mudar de passo ele desmonta.
  useEffect(() => { if (!fora) marcarVisto(f.ferramenta) }, [f.ferramenta, fora])
  if (fora) return null
  const seg = Math.max(20, Math.round((f.pontos.length * 3.5) / 10) * 10)
  return <div className="tu-primeira" role="note">
    <span className="tu-primeira-ico" aria-hidden="true"><IconeComoMarcar /></span>
    <p>Primeira vez aqui? Veja como marcar <small>{seg} s</small></p>
    <button type="button" className="v-btn verde" onClick={() => { setFora(true); ver() }}>Ver</button>
    <button type="button" className="tu-guia-x" onClick={() => { marcarVisto(f.ferramenta); setFora(true) }} aria-label="Agora não" title="Agora não"><Icone nome="fechar" tam={15} /></button>
  </div>
}

/** ícone do "Como marcar": um ponto-alvo com interrogação */
export function IconeComoMarcar({ tam = 18 }: { tam?: number }) {
  return <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="9" cy="14" r="5.5" /><circle cx="9" cy="14" r="1.6" fill="currentColor" /><path d="M15.2 4.6a2.6 2.6 0 1 1 3.4 2.5c-.7.3-1 .8-1 1.5v.6" /><path d="M17.6 12h.01" />
  </svg>
}

/** botão do cabeçalho (slot `acoesExtras` da Tela) */
export function BotaoComoMarcar({ abrir, ativo }: { abrir: () => void; ativo?: boolean }) {
  return <button type="button" className={`v-btn borda tu-botao${ativo ? ' on' : ''}`} onClick={abrir} aria-label="Como marcar (T)" title="Como marcar (T)"><IconeComoMarcar /><span className="rot">Como marcar</span></button>
}

/**
 * Tudo de uma ferramenta: o botão do cabeçalho, o diálogo, o cartão de primeira vez e o guia da radiografia própria.
 * O "Eu marco" do Medir sozinho (evento `planejador:eu-marco`) abre o guia na radiografia própria e o tutorial no
 * caso pronto.
 */
export function useTutorial(f: FonteTutorial | null, { passo, propria, ids, aoMedir, rotMedir, corDe }: { passo: number; propria: boolean; ids?: string[]; aoMedir?: () => void; rotMedir?: string; corDe?: (id: string) => string | undefined }) {
  const [aberto, setAberto] = useState<{ modo: Modo; i: number } | null>(null)
  const [recolhido, setRecolhido] = usePrefRecolhido()
  const abrir = useCallback((i = 0, modo: Modo = 'ver') => setAberto({ modo, i }), [])
  const propriaRef = useRef(propria); propriaRef.current = propria
  useEffect(() => {
    const ouvir = () => { if (propriaRef.current) setRecolhido(false); else setAberto({ modo: 'ver', i: 0 }) }
    addEventListener('planejador:eu-marco', ouvir)
    return () => removeEventListener('planejador:eu-marco', ouvir)
  }, [])
  if (!f) return { botao: null, dialogo: null, guia: null, cartao: null, alternar: undefined, abrir, guiaLigado: false, ligarGuia: () => undefined }
  const alternar = () => setAberto((v) => (v ? null : { modo: 'ver', i: 0 }))
  return {
    botao: <BotaoComoMarcar abrir={() => (propria ? setRecolhido(!recolhido) : abrir())} ativo={(propria && !recolhido) || !!aberto} />,
    dialogo: aberto && <DialogoTutorial key={`${aberto.modo}-${aberto.i}`} f={f} modo={aberto.modo} inicio={aberto.i} fechar={() => setAberto(null)} aoMedir={aoMedir} rotMedir={rotMedir} />,
    // sempre no passo Marcar (radiografia própria ou caso pronto): a radiografia de exemplo com o ponto atual; recolhe e lembra
    guia: <GuiaMarcar f={f} ids={ids} corDe={corDe} recolhido={recolhido} aoRecolher={setRecolhido} abrir={(i) => abrir(i)} />,
    cartao: !propria && !aberto ? <CartaoPrimeiraVez key={`${f.ferramenta}:${passo}`} f={f} ver={() => abrir()} /> : null,
    alternar,
    abrir,
    guiaLigado: !recolhido,
    ligarGuia: () => setRecolhido(false),
  }
}
