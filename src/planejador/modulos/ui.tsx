import { createContext, useContext, useEffect, useId, useLayoutEffect, useReducer, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { dist, vec, type Vec } from '../nucleo/geometria'
import { anexoAoDesfazer, anexoAoRefazer, historicoComPostos, iniciarMarcos, pontosAlterados, type Anexo } from '../nucleo/historicoMarcos'
import { fatorZoom, lerVB, pinca, textoVB, vbDaVista, zoomEm, type VB } from '../nucleo/pinca'

import { COR_MOLDE, type ModoImplante } from './PlacaSVG'
import { GLOSSARIO } from '../casca/verbetes'
import { legendaPorExtenso, posicionarRotulos } from '../ui/rotulos'
export { legendaPorExtenso, posicionarRotulos }

export const f1 = (x: number) => x.toFixed(1).replace('.', ',')
/** área de desenho de um contêiner sem o recheio (padding): a faixa dos botões do celular fica fora do canvas */
export function areaUtil(el: HTMLElement) {
  const cs = getComputedStyle(el)
  const n = (v: string) => parseFloat(v) || 0
  return { w: Math.max(1, el.clientWidth - n(cs.paddingLeft) - n(cs.paddingRight)), h: Math.max(1, el.clientHeight - n(cs.paddingTop) - n(cs.paddingBottom)) }
}
export const pts = (ps: Vec[]) => ps.map((p) => `${p.x},${p.y}`).join(' ')

// ------------------------------------------------------------------ arraste
/** Alça mais próxima do ponto tocado (coordenadas do SVG); no mouse, a própria alça clicada. */
export function alcaMaisProxima<T extends string>(k: T, q: Vec | null, pontos: Record<T, Vec>): T {
  if (!q) return k
  let melhor = k, d0 = dist(q, pontos[k])
  for (const j of Object.keys(pontos) as T[]) { const d = dist(q, pontos[j]); if (d < d0) { d0 = d; melhor = j } }
  return melhor
}
function maisPerto<T extends string>(k: T, e: PointerEvent, pontos: Record<T, Vec>, visiveis?: ReadonlySet<T>): T {
  if (e.pointerType === 'mouse') return k
  const s = (e.target as SVGElement).ownerSVGElement; const m = s?.getScreenCTM()
  if (!s || !m) return k
  const pt = s.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY
  const q = pt.matrixTransform(m.inverse())
  const candidatos = visiveis ? Object.fromEntries(Object.entries(pontos).filter(([id]) => visiveis.has(id as T))) as Record<T, Vec> : pontos
  return alcaMaisProxima(k, vec(q.x, q.y), candidatos)
}
const PREFIXO_SESSAO = 'oq-sp-marcos:'

/** Lê marcos guardados na sessão, só com as chaves do exemplo e só números válidos. */
export function lerMarcos<T extends string>(chave: string, inicial: Record<T, Vec>): Record<T, Vec> {
  try {
    const bruto = typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(PREFIXO_SESSAO + chave)
    if (!bruto) return inicial
    const salvo = JSON.parse(bruto) as Record<string, Vec>
    const r = { ...inicial }
    for (const k of Object.keys(inicial) as T[]) {
      const v = salvo[k]
      if (v && Number.isFinite(v.x) && Number.isFinite(v.y)) r[k] = vec(v.x, v.y)
    }
    return r
  } catch { return inicial }
}

/**
 * Marcos arrastáveis de um módulo, com desfazer/refazer (botões, Ctrl+Z, Ctrl+Y ou Ctrl+Shift+Z) e,
 * quando há `chave`, guardados na sessão do navegador: trocar de aba e voltar não perde o trabalho.
 * A chave deve incluir o caso e o lado, para um caso nunca herdar os marcos de outro.
 */
export function useArraste<T extends string>(inicial: Record<T, Vec>, chave?: string, sugestao?: boolean | readonly T[], permite?: (id: T, q: Vec) => boolean) {
  // radiografia própria: os pontos de partida são só sugestão; um marco vale quando a pessoa o toca, arrasta
  // ou aplica (Medir sozinho, plano). Sem `sugestao`, todos valem desde o início (caso de exemplo).
  const postosIniciais = () => new Set<T>(sugestao === true ? [] : Array.isArray(sugestao) ? sugestao : (Object.keys(inicial) as T[]))
  const [h, despachar] = useReducer(historicoComPostos<Record<T, Vec>, T>, undefined, () =>
    iniciarMarcos({ pontos: chave ? lerMarcos(chave, inicial) : inicial, postos: postosIniciais() as ReadonlySet<T> }))
  const { pontos: p, postos } = h.p
  const mudados = (n: Record<T, Vec>) => (Object.keys(n) as T[]).filter((k) => { const a = atual.current[k], b = n[k]; return !!b && (!a || a.x !== b.x || a.y !== b.y) })
  const hRef = useRef(h); hRef.current = h
  // quem aplica os anexos (escala, parâmetros, opções) quando desfazer/refazer passa por um plano aberto
  const aoAnexo = useRef<((v: unknown) => void) | null>(null)
  const svg = useRef<SVGSVGElement>(null)
  const ativo = useRef<T | null>(null)
  const atual = useRef(p); atual.current = p
  useEffect(() => {
    if (!chave || typeof sessionStorage === 'undefined') return
    try { sessionStorage.setItem(PREFIXO_SESSAO + chave, JSON.stringify(p)) } catch { /* armazenamento cheio ou bloqueado: segue sem guardar */ }
  }, [chave, p])
  // Voltar ponto: o ponto que o último passo mexeu vira o ponto ATIVO (o próximo toque na imagem o recoloca) e
  // `desfeito` conta os desfazeres, com os pontos devolvidos, para o aviso "Ponto 7 desfeito" (qualquer caminho: botão, Ctrl+Z).
  const [alvo, setAlvo] = useState<T | null>(null)
  const [desfeito, setDesfeito] = useState<{ ids: T[]; n: number } | null>(null)
  const desfazer = () => {
    const hh = hRef.current, x = anexoAoDesfazer(hh)
    if (!hh.passado.length) return
    const alt = pontosAlterados<T>(hh.passado[hh.passado.length - 1], hh.p)
    despachar({ tipo: 'desfazer' }); if (x !== undefined) aoAnexo.current?.(x)
    setDesfeito((d) => ({ ids: alt, n: (d?.n ?? 0) + 1 })); setAlvo(alt.length === 1 ? alt[0] : null)
  }
  const refazer = () => { const x = anexoAoRefazer(hRef.current); despachar({ tipo: 'refazer' }); if (x !== undefined) aoAnexo.current?.(x); setAlvo(null) }
  const restaurar = () => { setAlvo(null); despachar({ tipo: 'restaurar', inicial, confirmar: [...postosIniciais()] }) }
  /** Remarcar um ponto da lista: ele deixa de ser posto (as linhas que dependem dele somem) e vira o ponto ativo. Um passo de desfazer. */
  const remarcar = (k: T) => { despachar({ tipo: 'substituir', p: atual.current, desconfirmar: [k] }); setAlvo(k) }
  // a pinça começou com um dedo arrastando um marco: tudo volta ao estado de antes do toque
  // (o marco, o desfazer e o refazer)
  const cancelar = () => { if (ativo.current === null) return; ativo.current = null; despachar({ tipo: 'cancelar' }) }
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null
      if (alvo && /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName)) return
      if (e.key === 'Escape' && alvoRef.current) { setAlvo(null); return }
      if (!(e.ctrlKey || e.metaKey)) return
      const k = e.key.toLowerCase()
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); desfazer() }
      else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); refazer() }
    }
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla)
  })
  const alvoRef = useRef(alvo); alvoRef.current = alvo
  const paraSvg = (e: PointerEvent) => {
    const s = (e.currentTarget as SVGSVGElement) ?? svg.current!
    const pt = s.createSVGPoint()
    pt.x = e.clientX; pt.y = e.clientY
    const q = pt.matrixTransform(s.getScreenCTM()!.inverse())
    return vec(q.x, q.y)
  }
  return {
    p, setP: (n: Record<T, Vec> | ((o: Record<T, Vec>) => Record<T, Vec>)) => { const v = typeof n === 'function' ? n(atual.current) : n; despachar({ tipo: 'definir', p: v, confirmar: mudados(v) }) }, svg, desfazer, refazer, restaurar, cancelar,
    substituir: (n: Record<T, Vec>, anexo?: Anexo) => { despachar({ tipo: 'substituir', p: n, anexo, confirmar: mudados(n) }) },
    /** marcos que a pessoa já pôs ou confirmou (na radiografia própria); no exemplo, todos */
    postos,
    /** dos `ids`, os que ainda são só sugestão */
    faltam: (ids: readonly T[]) => ids.filter((k) => !postos.has(k)),
    registrarAnexo: (f: ((v: unknown) => void) | null) => { aoAnexo.current = f },
    podeDesfazer: h.passado.length > 0, podeRefazer: h.futuro.length > 0,
    /** ponto ativo (depois de Voltar ponto ou Remarcar): o próximo toque na imagem o põe; Esc ou arrastar o solta */
    alvo, remarcar, desfeito, limparAlvo: () => setAlvo(null),
    /** o toque na imagem recoloca o ponto ativo (um passo de desfazer); devolve o ponto, ou undefined se não havia */
    colocarAlvo: (q: Vec, lim?: { largura: number; altura: number }): T | undefined => {
      const k = alvoRef.current
      if (!k) return undefined
      // toque na margem fora da radiografia: não confirma o ponto e mantém o alvo ativo
      if (lim && (q.x < 0 || q.y < 0 || q.x > lim.largura || q.y > lim.altura)) return undefined
      setAlvo(null); despachar({ tipo: 'substituir', p: { ...atual.current, [k]: vec(q.x, q.y) }, confirmar: [k] })
      return k
    },
    /**
     * `exibidos`: onde cada marco aparece na tela, quando não é `p` (o alvo na sugestão do Medir sozinho). Pegar um
     * marco ali o põe naquela posição (um toque sem arraste aceita a sugestão), num passo só de desfazer.
     */
    pegar: (k: T, visiveis?: ReadonlySet<T>, exibidos?: Record<T, Vec>) => (e: PointerEvent) => {
      // No toque, as áreas invisíveis ampliadas podem se sobrepor: vence a alça mais perto do dedo.
      const k2 = maisPerto(k, e, exibidos ?? atual.current, visiveis); ativo.current = k2; if (alvoRef.current === k2) setAlvo(null); (e.target as Element).setPointerCapture(e.pointerId)
      despachar({ tipo: 'pegar', confirmar: [k2] })
      const q = exibidos?.[k2], o = atual.current[k2]
      if (q && (!o || q.x !== o.x || q.y !== o.y)) despachar({ tipo: 'mover', p: { ...atual.current, [k2]: q } })
    },
    /** Move um marco pelo teclado (setas): um passo de desfazer por tecla, como um arraste curto. */
    teclar: (k: T, exibidos?: Record<T, Vec>) => (d: Vec) => {
      const o = exibidos?.[k] ?? atual.current[k]
      if (permite && !permite(k, vec(o.x + d.x, o.y + d.y))) return
      despachar({ tipo: 'pegar', confirmar: [k] })
      despachar({ tipo: 'mover', p: { ...atual.current, [k]: vec(o.x + d.x, o.y + d.y) } })
      despachar({ tipo: 'soltar' })
    },
    /** Põe marcos onde a pessoa tocou ou aceitou (conta como posto por ela), num passo só de desfazer. */
    por: (novos: Partial<Record<T, Vec>>) => {
      const ids = Object.keys(novos) as T[]
      if (!ids.length) return
      despachar({ tipo: 'substituir', p: { ...atual.current, ...novos }, confirmar: ids })
    },
    mover: (e: PointerEvent) => { if (ativo.current) { const k = ativo.current; const q = paraSvg(e); if (permite && !permite(k, q)) return; despachar({ tipo: 'mover', p: { ...atual.current, [k]: q } }) } },
    soltar: () => { ativo.current = null; despachar({ tipo: 'soltar' }) },
  }
}

/**
 * Número guardado na sessão (escala, ângulo de valgo…): trocar de aba e voltar não perde o valor.
 * A chave deve incluir o caso, para nunca herdar a calibração de outro caso.
 */
export function useNumeroSessao(chave: string | undefined, inicial: number): [number, (n: number) => void] {
  const ler = () => { if (!chave) return inicial; try { const v = Number(sessionStorage.getItem(PREFIXO_SESSAO + chave)); return sessionStorage.getItem(PREFIXO_SESSAO + chave) !== null && Number.isFinite(v) ? v : inicial } catch { return inicial } }
  const [v, setV] = useState(ler)
  const definir = (n: number) => { setV(n); if (!chave) return; try { sessionStorage.setItem(PREFIXO_SESSAO + chave, String(n)) } catch { /* sem armazenamento: só na memória */ } }
  return [v, definir]
}

/** Desfazer, refazer e voltar ao exemplo, para qualquer módulo que use useArraste. */
export function BarraDesfazer({ a, objeto = 'marcos' }: { a: { desfazer: () => void; refazer: () => void; restaurar: () => void; podeDesfazer: boolean; podeRefazer: boolean }; objeto?: 'marcos' | 'valores' }) {
  return (
    <div className="barra-desfazer" role="group" aria-label={`Histórico dos ${objeto}`}>
      <button type="button" onClick={a.desfazer} disabled={!a.podeDesfazer} title="Desfazer (Ctrl+Z)" aria-label={objeto === 'marcos' ? 'Desfazer o último arraste' : 'Desfazer a última mudança'}>↶ Desfazer</button>
      <button type="button" onClick={a.refazer} disabled={!a.podeRefazer} title="Refazer (Ctrl+Y)" aria-label="Refazer">↷ Refazer</button>
      <button type="button" onClick={a.restaurar} title={`Volta os ${objeto} ao exemplo (dá para desfazer)`}>Restaurar exemplo</button>
    </div>
  )
}

const TOQUE_MIN_PX = 22 // raio mínimo da área de toque (44 px de diâmetro) no dedo
/** Qual das duas vistas recebe o Tab dos pontos: a inteira (que mostra todos), ou a ampliada quando só ela aparece. */
export const VistaComTeclado = createContext(true)

export function Alca({ p, cor = 'var(--ouro)', rotulo, onDown, k = 1, nome, aoTeclado, ladoRotulo }: { p: Vec; cor?: string; rotulo?: string; onDown: (e: PointerEvent) => void; k?: number
  /** posição preferida da legenda em px de tela (dx, dy) e se ela termina no ponto (texto à esquerda) */
  ladoRotulo?: { dx: number; dy: number; fim?: boolean }
  /** nome do ponto para o leitor de tela; com `aoTeclado`, a alça recebe foco (Tab) e anda com as setas */
  nome?: string; aoTeclado?: (d: Vec) => void }) {
  // No toque, a área invisível da alça cresce até ~44 px na tela, qualquer que seja a escala da imagem;
  // o ponto desenhado continua pequeno. No mouse nada muda.
  const toque = useRef<SVGCircleElement>(null)
  const comTeclado = useContext(VistaComTeclado)
  useEffect(() => {
    const c = toque.current, s = c?.ownerSVGElement
    if (!c || !s || typeof matchMedia === 'undefined' || !matchMedia('(pointer: coarse)').matches) return
    const ajustar = () => {
      const m = s.getScreenCTM(); const escala = m ? Math.hypot(m.a, m.b) : 0
      if (escala > 0) c.setAttribute('r', String(Math.max(9 * k, TOQUE_MIN_PX / escala)))
    }
    ajustar()
    const ro = new ResizeObserver(ajustar); ro.observe(s)
    const mo = new MutationObserver(ajustar); mo.observe(s, { attributes: true, attributeFilter: ['viewBox'] })
    return () => { ro.disconnect(); mo.disconnect() }
  }, [k])
  return (
    <g className="alca" onPointerDown={onDown} {...(aoTeclado ? {
      tabIndex: comTeclado ? 0 : -1, role: 'button', 'aria-label': `${nome ?? 'ponto'}: setas movem 1 px, com Shift 10 px`,
      onKeyDown: (e: React.KeyboardEvent<SVGGElement>) => {
        const passo = e.shiftKey ? 10 : 1
        const d = { ArrowLeft: vec(-passo, 0), ArrowRight: vec(passo, 0), ArrowUp: vec(0, -passo), ArrowDown: vec(0, passo) }[e.key]
        if (d) { e.preventDefault(); e.stopPropagation(); aoTeclado(d) }
      },
    } : {})}>
      <circle ref={toque} cx={p.x} cy={p.y} r={9 * k} fill="transparent" />
      <circle cx={p.x} cy={p.y} r={4.5 * k} fill={cor} stroke="#000" strokeWidth={k} />
      {rotulo && <Rotulo ancora={p} {...ladoRotulo}>{rotulo}</Rotulo>}
    </g>
  )
}


/* ---------- legendas legíveis ----------
 * Toda legenda da imagem é um <text class="rot"> com o ponto a que se refere (data-ax, data-ay) e o
 * deslocamento preferido em px de tela (data-dx, data-dy). posicionarRotulos dá a cada uma 12 px de
 * tela, qualquer que seja o zoom ou a vista, e procura uma posição perto do ponto que não cubra outra
 * legenda nem um marco. Vistas pequenas demais para ler (miniatura < 150 px) escondem as legendas;
 * a lista "Legendas da imagem" no painel traz as mesmas, por extenso, para leitor de tela e teclado.
 * Só muda o desenho: nenhum marco, medida ou cálculo depende disso.
 */
export function Rotulo({ ancora, dx = 8, dy = -7, fim = false, children }: { ancora: Vec; dx?: number; dy?: number; fim?: boolean; children: React.ReactNode }) {
  // a linha-guia só aparece quando a legenda precisou se afastar do ponto (posicionarRotulos a liga)
  return <g className="rot-grupo"><line className="rot-guia" data-oculta="" /><text className="rot" x={ancora.x} y={ancora.y} textAnchor={fim ? 'end' : undefined} data-ax={ancora.x} data-ay={ancora.y} data-dx={dx} data-dy={dy}>{children}</text></g>
}

/** Mantém as legendas legíveis em todos os SVGs dentro do contêiner (a cada desenho e ao mudar de tamanho). */
export function useRotulos(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => { ref.current?.querySelectorAll('svg').forEach((s) => posicionarRotulos(s)) })
  useEffect(() => {
    const el = ref.current; if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => el.querySelectorAll('svg').forEach((s) => posicionarRotulos(s)))
    el.querySelectorAll('svg').forEach((s) => ro.observe(s))
    return () => ro.disconnect()
  }, [ref])
}

/**
 * Lista das legendas da imagem no painel: as mesmas palavras, valores e unidades, por extenso, para
 * quem não lê o desenho (leitor de tela, vista pequena, texto ampliado). Lê as vistas do módulo (a geral e a ampliada).
 */
export function LegendasDaImagem() {
  const ref = useRef<HTMLDetailsElement>(null)
  const [itens, setItens] = useState<string[]>([])
  useEffect(() => {
    const mod = ref.current?.closest('.modulo'); if (!mod) return
    const ler = () => {
      const novos = [...new Set([...mod.querySelectorAll('.vista-pinca svg text.rot')].map((t) => legendaPorExtenso((t.textContent ?? '').trim())).filter(Boolean))]
      setItens((v) => (v.join('|') === novos.join('|') ? v : novos))
    }
    ler()
    const mo = new MutationObserver(ler); mo.observe(mod, { subtree: true, childList: true, characterData: true })
    return () => mo.disconnect()
  }, [])
  return (
    <details ref={ref} className="legendas-imagem">
      <summary>Legendas da imagem ({itens.length})</summary>
      {itens.length ? <ul>{itens.map((t) => <li key={t}>{t}</li>)}</ul> : <p>Nenhuma legenda nesta vista.</p>}
    </details>
  )
}

export function Painel({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return <section><h3>{titulo}</h3>{children}</section>
}
/** Siglas com o nome por extenso, do glossário (mais as de procedimento, sem conteúdo clínico novo). */
const SIGLAS: Record<string, string> = {
  ...Object.fromEntries(GLOSSARIO.filter((g) => g.sigla).map((g) => [g.sigla!, g.termo])),
  CPAK: 'Classificação coronal do joelho artrósico (MacDessi 2021)',
  ATJ: 'Artroplastia total do joelho', ATQ: 'Artroplastia total do quadril', HTO: 'Osteotomia tibial alta', RX: 'Radiografia',
}

/**
 * Troca cada sigla conhecida do texto por <abbr> focável: o nome por extenso aparece ao passar o
 * mouse, ao tocar (o toque dá foco) e ao chegar pelo teclado (Tab).
 */
export function ComSiglas({ texto }: { texto: string }) {
  const partes = texto.split(/(\b[A-Za-z]{2,6}\b)/)
  return <>{partes.map((t, i) => (SIGLAS[t]
    ? <abbr key={i} className="sigla" tabIndex={0} title={SIGLAS[t]} data-def={SIGLAS[t]} aria-label={`${t}: ${SIGLAS[t]}`}>{t}</abbr>
    : t))}</>
}

export function Linha({ k, v, nota, estimada }: { k: string; v: string; nota?: string; estimada?: boolean }) {
  return (
    <div className="linha">
      <span><ComSiglas texto={k} /></span>
      <b>{v}{estimada && <em className="estimada" title="Depende da escala estimada (sem marcador de calibração)">estimada</em>}</b>
      {nota && <small><ComSiglas texto={nota} /></small>}
    </div>
  )
}


export type FocoVistas = 'duas' | 'geral' | 'zoom'
const FOCOS: FocoVistas[] = ['duas', 'geral', 'zoom']
/** foco das vistas guardado na sessão (só interface: os marcos e o zoom de cada vista não mudam) */
export function lerFocoVistas(texto: string | null): FocoVistas { return FOCOS.includes(texto as FocoVistas) ? texto as FocoVistas : 'duas' }

/**
 * Duas vistas da mesma cena: membro inteiro e joelho ampliado (ambas arrastáveis e com pinça).
 * Uma barra fora da radiografia diz o próximo passo (para o R1) e deixa ampliar uma vista ou voltar às
 * duas. As duas vistas ficam sempre montadas (a escondida só sai da tela), então trocar de vista não
 * perde marcos, desfazer nem zoom, e o PNG sai igual em qualquer vista.
 */
export function DuasVistas({ cena, mover, soltar, cancelar, joelho, geral = '120 20 420 920', meia = 80, kZoom = 0.22, chave, proximo, nomeGeral = 'Membro inteiro', nomeZoom = 'Joelho ampliado', curtoGeral = 'Inteiro', curtoZoom = 'Joelho', cabecalhoZoom, cabecalhoZoomCurto, nomeZoomAcessivel, selo, rodape }: { cena: (k: number) => React.ReactNode; mover: (e: PointerEvent) => void; soltar: () => void; cancelar?: () => void; joelho: Vec; geral?: string; meia?: number; kZoom?: number; chave: string; proximo: React.ReactNode; nomeGeral?: string; nomeZoom?: string; curtoGeral?: string; curtoZoom?: string
  /** cabeçalho da vista ampliada (fora da imagem e no nome acessível), quando difere do rótulo do seletor */
  cabecalhoZoom?: string; cabecalhoZoomCurto?: string; nomeZoomAcessivel?: string
  /** identificação curta fora do desenho (ex.: "Sintético"), sempre visível: fica no início da barra, nunca é cortada nem cobre a imagem */
  selo?: { curto: string; longo: string }
  /** linha sob as duas vistas (ex.: crédito da radiografia), sempre visível e fora da imagem */
  rodape?: React.ReactNode }) {
  const g = usePinca(geral, cancelar)
  const z = usePinca(`${joelho.x - meia} ${joelho.y - meia * 0.875} ${2 * meia} ${1.875 * meia}`, cancelar)
  const chaveFoco = `oq-sp-vistas:${chave}`
  const [foco, setFocoEstado] = useState<FocoVistas>(() => { try { return lerFocoVistas(sessionStorage.getItem(chaveFoco)) } catch { return 'duas' } })
  const setFoco = (f: FocoVistas) => { setFocoEstado(f); try { sessionStorage.setItem(chaveFoco, f) } catch { /* sem sessão */ } }
  const refG = useRef<HTMLDivElement>(null), refZ = useRef<HTMLDivElement>(null)
  const refVistas = useRef<HTMLDivElement>(null)
  useRotulos(refVistas)
  // a vista escondida não recebe foco nem toque (inert), mas continua desenhada para a exportação
  useEffect(() => {
    const marcar = (el: HTMLDivElement | null, oculta: boolean) => { if (!el) return; if (oculta) { el.setAttribute('inert', ''); el.setAttribute('aria-hidden', 'true') } else { el.removeAttribute('inert'); el.removeAttribute('aria-hidden') } }
    marcar(refG.current, foco === 'zoom'); marcar(refZ.current, foco === 'geral')
  }, [foco])
  const [passoAberto, setPassoAberto] = useState(false)
  const botao = (f: FocoVistas, icone: string, curto: string, longo: string) => (
    <button type="button" aria-pressed={foco === f} className={foco === f ? 'on' : ''} onClick={() => setFoco(f)} title={longo}>
      <span aria-hidden="true"><span className="icone-vista">{foco === f ? '◉' : icone} </span>{curto}</span><span className="so-leitor">{longo}</span>
    </button>
  )
  return (
    <div className="vistas" data-foco={foco} ref={refVistas}>
      <div className="vistas-barra">
        {selo && <span className="selo-vista" role="note" aria-label={`${selo.curto}: ${selo.longo}`} title={selo.longo}>{selo.curto}</span>}
        <p className="proximo-passo" data-aberto={passoAberto ? '1' : '0'}><b>Próximo passo:</b> {proximo}</p>
        <button type="button" className="ler-passo" aria-expanded={passoAberto} onClick={() => setPassoAberto((v) => !v)}>{passoAberto ? 'Menos' : 'Ler tudo'}</button>
        <div className="vistas-botoes" role="group" aria-label="Escolher a vista (os pontos e o trabalho não mudam)">
          {botao('geral', '⤢', curtoGeral, `Ampliar a vista: ${nomeGeral.toLowerCase()}`)}
          {botao('zoom', '⤢', curtoZoom, `Ampliar a vista: ${nomeZoom.toLowerCase()}`)}
          {botao('duas', '◫', 'As duas', 'Voltar às duas vistas lado a lado')}
        </div>
      </div>
      <div className="vista-pinca vista-geral" ref={refG}>
        <svg {...g.props} role="img" aria-label={`${nomeGeral} com os eixos; arraste os pontos para ajustar; dois dedos aproximam`} onPointerMove={(e) => { g.props.onPointerMove(e); if (!g.emPinca()) mover(e) }} onPointerUp={(e) => { g.props.onPointerUp(e); soltar() }}><VistaComTeclado.Provider value={foco !== 'zoom'}>{cena(1)}</VistaComTeclado.Provider></svg>
        <ControleZoom p={g}><span className="nome-vista" aria-hidden="true"><span className="nv-longo">{nomeGeral}</span><span className="nv-curto">{curtoGeral}</span></span></ControleZoom>
      </div>
      <div className="vista-pinca vista-zoom" ref={refZ}>
        <svg {...z.props} className="ampliada" role="img" aria-label={`${nomeZoomAcessivel ?? cabecalhoZoom ?? nomeZoom}; dois dedos aproximam`} onPointerMove={(e) => { z.props.onPointerMove(e); if (!z.emPinca()) mover(e) }} onPointerUp={(e) => { z.props.onPointerUp(e); soltar() }}><VistaComTeclado.Provider value={foco === 'zoom'}>{cena(kZoom)}</VistaComTeclado.Provider></svg>
        <ControleZoom p={z}><span className="nome-vista" aria-hidden="true"><span className="nv-longo">{cabecalhoZoom ?? nomeZoom}</span><span className="nv-curto">{cabecalhoZoomCurto ?? curtoZoom}</span></span></ControleZoom>
      </div>
      {rodape && <div className="vistas-rodape">{rodape}</div>}
    </div>
  )
}

/**
 * Pinça de dois dedos num SVG: aproxima e desloca mudando só o viewBox (a escala em mm/px e os
 * marcos não mudam). O segundo dedo é tratado na fase de captura, antes da alça: cancela o arraste
 * que o primeiro dedo tinha começado (o marco volta) e nunca pega outra alça. Teclado (com o SVG em
 * foco): + aproxima, − afasta, 0 ajusta à tela.
 */
export function usePinca(base: string, aoIniciar?: () => void) {
  const vbBase = lerVB(base)
  // o zoom vale para um enquadramento: se a cena muda (ex.: Comparar), a vista volta ao inteiro
  const [estadoVb, setEstadoVb] = useState<{ base: string; vb: VB } | null>(null)
  // mudou a cena (Comparar ligado ou desligado, outro caso): o zoom antigo é descartado, não volta depois
  if (estadoVb && estadoVb.base !== base) setEstadoVb(null)
  const vista = vbDaVista(estadoVb, base)
  const setVb = (v: VB | null) => setEstadoVb(v ? { base, vb: v } : null)
  const dedos = useRef(new Map<number, { x: number; y: number }>())
  const inicio = useRef<{ vb: VB; a: { x: number; y: number }; b: { x: number; y: number }; ids: number[] } | null>(null)
  const atual = vista
  const tela = (e: { currentTarget: Element }) => e.currentTarget.getBoundingClientRect()
  const ajustar = () => setVb(null)
  const passo = (f: number, el?: Element | null) => {
    const t = el?.getBoundingClientRect() ?? { left: 0, top: 0, width: vbBase.w, height: vbBase.h }
    const m = { x: t.left + t.width / 2, y: t.top + t.height / 2 }
    const n = zoomEm(atual, vbBase, t, m, m, f)
    setVb(n.w >= vbBase.w - 1e-6 ? null : n)
  }
  return {
    zoom: fatorZoom(atual, vbBase),
    ajustar, passo,
    emPinca: () => inicio.current !== null,
    props: {
      viewBox: textoVB(atual),
      // enquadramento geral, para a exportação sair igual com ou sem zoom
      'data-vb-base': textoVB(vbBase),
      tabIndex: 0,
      onPointerDownCapture: (e: PointerEvent<SVGSVGElement>) => {
        if (e.pointerType === 'mouse') return
        dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (dedos.current.size === 2) {
          const [[ia, a], [ib, b]] = [...dedos.current.entries()]
          inicio.current = { vb: atual, a, b, ids: [ia, ib] }
          aoIniciar?.()
          e.stopPropagation() // o segundo dedo não pega alça
        } else if (dedos.current.size > 2) e.stopPropagation()
      },
      onPointerMove: (e: PointerEvent<SVGSVGElement>) => {
        if (!dedos.current.has(e.pointerId)) return
        dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        const ini = inicio.current
        if (!ini) return
        const a1 = dedos.current.get(ini.ids[0]), b1 = dedos.current.get(ini.ids[1])
        if (!a1 || !b1) return
        const n = pinca(ini.vb, vbBase, tela(e), ini.a, ini.b, a1, b1)
        setVb(n.w >= vbBase.w - 1e-6 && Math.abs(n.x - vbBase.x) < 1e-6 && Math.abs(n.y - vbBase.y) < 1e-6 ? null : n)
      },
      onPointerUp: (e: PointerEvent<SVGSVGElement>) => {
        dedos.current.delete(e.pointerId)
        if (dedos.current.size < 2) inicio.current = null
      },
      onPointerCancel: (e: PointerEvent<SVGSVGElement>) => { dedos.current.delete(e.pointerId); if (dedos.current.size < 2) inicio.current = null },
      onKeyDown: (e: React.KeyboardEvent<SVGSVGElement>) => {
        if (e.key === '+' || e.key === '=') { e.preventDefault(); passo(1 / 1.25, e.currentTarget) }
        else if (e.key === '-' || e.key === '_') { e.preventDefault(); passo(1.25, e.currentTarget) }
        else if (e.key === '0') { e.preventDefault(); ajustar() }
      },
    },
  }
}

/**
 * Faixa própria acima do desenho, sempre do mesmo tamanho: o nome da vista e, com zoom, o fator e
 * "Ajustar à tela" (volta à tela inteira; marcos e escala não mudam). Fica fora da imagem, então não
 * cobre marco nem legenda em nenhum zoom, e a imagem não muda de tamanho quando o botão aparece.
 */
export function ControleZoom({ p, children }: { p: ReturnType<typeof usePinca>; children?: ReactNode }) {
  return (
    <div className="vista-topo">
      {children}
      {p.zoom >= 1.01 && (
        // o botão some ao ajustar: o foco vai para a própria imagem, não se perde
        <button type="button" className="ajustar-tela" onClick={(e) => { const svg = e.currentTarget.closest('.vista-pinca')?.querySelector<SVGSVGElement>(':scope > svg'); p.ajustar(); svg?.focus() }} title="Ajustar à tela (tecla 0)" aria-label={`Ajustar à tela (zoom ${p.zoom.toFixed(1).replace('.', ',')}×)`}>
          {p.zoom.toFixed(1).replace('.', ',')}×<span className="aj-longo"> · Ajustar à tela</span>
        </button>
      )}
    </div>
  )
}


/**
 * Parafuso desenhado (só exibição): núcleo, rosca em dente de serra, ponta e cabeça.
 * Medidas didáticas: rosca ≈ diâmetro nominal, núcleo ≈ 70% dele, passo ≈ 1,25 mm (cortical) ou 2,75 mm (esponjoso).
 * `roscaMm` limita a rosca ao trecho distal (esponjoso de rosca parcial).
 */
export function ParafusoSVG({ entrada, ponta, diametroMm, mmPorPx, tipo, roscaMm, modo = 'molde' }: {
  entrada: Vec; ponta: Vec; diametroMm: number; mmPorPx: number; tipo: 'cortical' | 'esponjoso' | 'bloqueado'; roscaMm?: number; modo?: ModoImplante
}) {
  const id = useId()
  const distancia = dist(entrada, ponta)
  if (distancia < 1) return null
  const comprimento = distancia * mmPorPx
  const angulo = Math.atan2(ponta.y - entrada.y, ponta.x - entrada.x) * 180 / Math.PI
  const raio = diametroMm / 2, nucleo = raio * .7
  const esponjoso = tipo === 'esponjoso', bloqueado = tipo === 'bloqueado'
  const passo = esponjoso ? 2.75 : 1.25
  const fim = Math.max(0, comprimento - raio * 1.1)
  const inicio = Math.min(fim, roscaMm === undefined ? raio * 1.2 : Math.max(0, comprimento - roscaMm))
  const lado = (sinal: number) => {
    const linha = [vec(0, sinal * nucleo)]
    for (let x = inicio; x + passo <= fim; x += passo) {
      const fase = sinal > 0 ? .34 : 0
      linha.push(vec(x, sinal * nucleo), vec(x + passo * (.17 + fase), sinal * raio),
        vec(x + passo * (.34 + fase), sinal * raio), vec(x + passo, sinal * nucleo))
    }
    return [...linha, vec(fim, sinal * nucleo)]
  }
  const perfil = [...lado(-1), vec(comprimento, 0), ...lado(1).reverse()]
  const cab = esponjoso ? 4 : 3
  const transf = `translate(${entrada.x} ${entrada.y}) rotate(${angulo}) scale(${1 / mmPorPx})`
  // molde: só o contorno fino (rosca, cabeça), como a transparência do fabricante; sem volume nem brilho
  if (modo === 'molde') return <g aria-hidden="true" className={`parafuso-svg molde ${tipo}`} transform={transf}>
    <polygon points={pts([vec(0, -raio), vec(fim, -raio), vec(comprimento, 0), vec(fim, raio), vec(0, raio)])} fill="none" stroke={COR_MOLDE} strokeWidth={Math.max(.12, .6 * mmPorPx)} strokeLinejoin="round" />
    {!esponjoso || roscaMm === undefined ? null : <line x1={Math.max(0, comprimento - roscaMm)} y1={-raio} x2={Math.max(0, comprimento - roscaMm)} y2={raio} stroke={COR_MOLDE} strokeWidth={Math.max(.1, .4 * mmPorPx)} />}
    <rect x={-2} y={-cab * .9} width={2} height={cab * 1.8} rx=".4" fill="none" stroke={COR_MOLDE} strokeWidth={Math.max(.12, .6 * mmPorPx)} />
  </g>
  const rx = modo === 'radiografico'
  const metal = rx ? '#fafaf9' : `url(#${id}-metal)`
  const sulco = rx ? '#bfc2c2' : '#55616a'
  const raioDaFace = cab * (bloqueado ? .85 : .7)
  const face = bloqueado ? -2.1 : -1.85
  const encaixe = Array.from({ length: 72 }, (_, i) => {
    const a = i * Math.PI / 36
    const r = .73 + .16 * Math.cos(6 * a)
    return vec(face + .45 * r * Math.cos(a), raioDaFace * .77 * r * Math.sin(a))
  })
  const helices = []
  for (let x = inicio; x + passo <= fim; x += passo) {
    helices.push(`M ${x + .26 * passo} ${-raio} l ${passo * .34} ${2 * raio}`)
  }
  return <g aria-hidden="true" className={`parafuso-svg ${tipo}`} transform={transf}>
    <defs>
      <linearGradient id={`${id}-metal`} x2="0" y2="1">
        <stop stopColor="#65717a"/><stop offset=".24" stopColor="#cbd0cf"/><stop offset=".39" stopColor="#faf8eb"/>
        <stop offset=".64" stopColor="#b9bfbe"/><stop offset="1" stopColor="#626b73"/>
      </linearGradient>
      <clipPath id={`${id}-corpo`}><polygon points={pts(perfil)}/></clipPath>
    </defs>
    <g clipPath={`url(#${id}-corpo)`}>
      <path d={`M0 ${-raio} H${comprimento} V${raio} H0Z`} fill={metal}/>
      <path d={helices.join(' ')} stroke={sulco} strokeWidth={esponjoso ? '.33' : '.18'} fill="none"/>
      <path d={`M${fim} ${nucleo} q ${raio * .25} ${-nucleo * 1.2} ${comprimento - fim} ${-nucleo} Z`} fill={sulco}/>
    </g>
    <path d={bloqueado
      ? `M${face} ${-raioDaFace} L0 ${-cab * .7} V${cab * .7} L${face} ${raioDaFace} Z`
      : `M${face} ${-raioDaFace} Q-.9 ${-cab * 1.15} 0 ${-cab * .9} V${cab * .9} Q-.9 ${cab * 1.15} ${face} ${raioDaFace} Z`} fill={metal}/>
    {bloqueado && [-1.6, -1.04, -.48].map(x => <path key={x}
      d={`M${x} ${-(cab * .7 - .15 * x)} l .42 ${2 * (cab * .7 - .15 * x) - .07}`} stroke={sulco} strokeWidth=".16"/>)}
    <ellipse cx={face} rx=".5" ry={raioDaFace} fill={metal} stroke={sulco} strokeWidth=".11"/>
    <path d={`M${pts(encaixe)}Z`} fill={rx ? '#c3c5c5' : '#424c54'}/>
  </g>
}
