/**
 * Visor da avaliação da redução: a radiografia (original ou realçada), zoom pela roda, arraste para mover, toque para
 * pôr o próximo ponto e arraste dos pontos. O desenho por cima mostra só o valor curto de cada medida.
 */
import { useEffect, useRef, useState, type PointerEvent as RPE, type ReactNode } from 'react'
import type { Vec } from '../../nucleo/geometria'
import type { IdPonto, PontoMarcado } from '../../nucleo/reducaoRadio'

export interface Caixa { x: number; y: number; w: number; h: number }
export interface Janela { brilho: number; contraste: number; inv: boolean }

export function FiltroJanela({ id, j }: { id: string; j: Janela }) {
  const b = String(j.contraste), c = String(0.5 * (1 - j.contraste) + j.brilho)
  return (
    <filter id={id} colorInterpolationFilters="sRGB">
      <feComponentTransfer><feFuncR type="linear" slope={b} intercept={c} /><feFuncG type="linear" slope={b} intercept={c} /><feFuncB type="linear" slope={b} intercept={c} /></feComponentTransfer>
      {j.inv && <feComponentTransfer><feFuncR type="table" tableValues="1 0" /><feFuncG type="table" tableValues="1 0" /><feFuncB type="table" tableValues="1 0" /></feComponentTransfer>}
    </filter>
  )
}

export const COR_PONTO = '#f4cf7c'
export const COR_EIXO = '#5fd0c0'
export const COR_LINHA = '#8fd3ff'
export const COR_CAL = '#7fd3ff'

let seq = 0
export function Visor({ url, w, h, pontos, ordem, numero, cor, proximo, aoPor, aoMover, janela, desenho, enquadrar, rotulo }: {
  url: string; w: number; h: number
  pontos: Partial<Record<IdPonto, PontoMarcado>>
  /** pontos desenhados (os da imagem inteira) */
  ordem: IdPonto[]
  numero: (id: IdPonto) => string
  cor: (id: IdPonto) => string
  /** o ponto que o próximo toque põe (null: o toque move a imagem) */
  proximo: IdPonto | null
  aoPor: (id: IdPonto, p: Vec) => void
  aoMover: (id: IdPonto, p: Vec) => void
  janela: Janela
  /** linhas e valores curtos, em coordenadas da imagem; `k` = 1 px da tela em unidades da imagem */
  desenho: (k: number) => ReactNode
  /** região para enquadrar quando muda (chave nova) */
  enquadrar?: { chave: string; caixa?: Caixa }
  rotulo?: string
}) {
  const svg = useRef<SVGSVGElement>(null)
  const [vb, setVb] = useState<Caixa>({ x: 0, y: 0, w, h })
  const [tela, setTela] = useState({ w: 800, h: 800 })
  const [arrasta, setArrasta] = useState<{ tipo: 'ponto'; id: IdPonto } | { tipo: 'mover'; ini: Vec; vb0: Caixa } | null>(null)
  const [idFiltro] = useState(() => `rr-janela-${++seq}`)

  // enquadra a imagem inteira (ou a região pedida) ao trocar de imagem ou de etapa
  const chaveEnq = `${url}|${enquadrar?.chave ?? ''}`
  useEffect(() => {
    const c = enquadrar?.caixa
    if (!c) { setVb({ x: 0, y: 0, w, h }); return }
    setVb(c)
  }, [chaveEnq]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = svg.current
    if (!el) return
    const ro = new ResizeObserver(() => setTela({ w: el.clientWidth || 800, h: el.clientHeight || 800 }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // a roda aproxima e afasta em volta do cursor (passiva: false, para não rolar a página)
  useEffect(() => {
    const el = svg.current
    if (!el) return
    const roda = (e: WheelEvent) => {
      e.preventDefault()
      const m = el.getScreenCTM()
      if (!m) return
      const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
      const f = Math.exp(e.deltaY * 0.0015)
      setVb((v) => {
        const nw = Math.min(Math.max(v.w * f, w * 0.04), w * 3), nh = (nw / v.w) * v.h
        return { x: q.x - ((q.x - v.x) * nw) / v.w, y: q.y - ((q.y - v.y) * nh) / v.h, w: nw, h: nh }
      })
    }
    el.addEventListener('wheel', roda, { passive: false })
    return () => el.removeEventListener('wheel', roda)
  }, [w])

  const local = (e: { clientX: number; clientY: number }): Vec | null => {
    const m = svg.current?.getScreenCTM()
    if (!m) return null
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    return { x: q.x, y: q.y }
  }
  const dentro = (p: Vec): Vec => ({ x: Math.min(w, Math.max(0, p.x)), y: Math.min(h, Math.max(0, p.y)) })
  // "meet": manda a dimensão que aperta. Numa radiografia alta e estreita é a altura
  const k = Math.max(vb.w / Math.max(200, tela.w), vb.h / Math.max(200, tela.h))

  const aoBaixar = (e: RPE<SVGSVGElement>) => {
    if (e.button !== 0 && e.button !== 1) return
    const q = local(e)
    if (!q) return
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    if (proximo && e.button === 0 && !e.shiftKey) {
      aoPor(proximo, dentro(q))
      setArrasta({ tipo: 'ponto', id: proximo })
    } else setArrasta({ tipo: 'mover', ini: { x: e.clientX, y: e.clientY }, vb0: vb })
  }
  const aoMoverPonteiro = (e: RPE<SVGSVGElement>) => {
    if (!arrasta) return
    if (arrasta.tipo === 'ponto') { const q = local(e); if (q) aoMover(arrasta.id, dentro(q)); return }
    const el = svg.current
    if (!el) return
    const esc = Math.max(arrasta.vb0.w / Math.max(1, el.clientWidth), arrasta.vb0.h / Math.max(1, el.clientHeight))
    setVb({ ...arrasta.vb0, x: arrasta.vb0.x - (e.clientX - arrasta.ini.x) * esc, y: arrasta.vb0.y - (e.clientY - arrasta.ini.y) * esc })
  }
  const soltar = () => setArrasta(null)
  const zoom = (f: number) => setVb((v) => { const nw = Math.min(Math.max(v.w * f, w * 0.04), w * 3), nh = (nw / v.w) * v.h; return { x: v.x + (v.w - nw) / 2, y: v.y + (v.h - nh) / 2, w: nw, h: nh } })

  return (
    <div className="rr-visor">
      <svg ref={svg} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={rotulo ?? 'Radiografia'}
        style={{ cursor: arrasta?.tipo === 'mover' ? 'grabbing' : proximo ? 'crosshair' : 'grab', touchAction: 'none' }}
        onPointerDown={aoBaixar} onPointerMove={aoMoverPonteiro} onPointerUp={soltar} onPointerCancel={soltar}>
        <defs><FiltroJanela id={idFiltro} j={janela} /></defs>
        <image href={url} x={0} y={0} width={w} height={h} filter={`url(#${idFiltro})`} preserveAspectRatio="none" />
        {desenho(k)}
        {ordem.map((id) => {
          const m = pontos[id]
          if (!m?.p || m.estado === 'invisivel') return null
          const c = cor(id)
          return (
            <g key={id} onPointerDown={(e) => { if (e.button !== 0) return; e.stopPropagation(); (svg.current as Element | null)?.setPointerCapture(e.pointerId); setArrasta({ tipo: 'ponto', id }) }} style={{ cursor: 'grab' }}>
              {m.estado === 'incerto' && (m.raio ?? 0) > 0 && <circle cx={m.p.x} cy={m.p.y} r={m.raio} fill="rgba(244,207,124,.12)" stroke={c} strokeWidth={1.2 * k} strokeDasharray={`${4 * k} ${3 * k}`} />}
              <circle cx={m.p.x} cy={m.p.y} r={9 * k} fill="transparent" />
              <circle cx={m.p.x} cy={m.p.y} r={5 * k} fill="none" stroke="#000" strokeWidth={3.5 * k} opacity={0.55} />
              <circle cx={m.p.x} cy={m.p.y} r={5 * k} fill="none" stroke={c} strokeWidth={2 * k} />
              <circle cx={m.p.x} cy={m.p.y} r={1.2 * k} fill={c} />
              <text x={m.p.x + 8 * k} y={m.p.y - 7 * k} fontSize={12 * k} fontWeight={800} fill={c} stroke="#000" strokeWidth={3 * k} paintOrder="stroke">{numero(id)}{m.estado === 'incerto' ? '?' : ''}</text>
            </g>
          )
        })}
      </svg>
      <div className="rr-zoom" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => zoom(0.8)} aria-label="Aproximar" title="Aproximar">+</button>
        <button type="button" onClick={() => zoom(1.25)} aria-label="Afastar" title="Afastar">−</button>
        <button type="button" onClick={() => setVb({ x: 0, y: 0, w, h })} title="Ver a radiografia inteira">Inteira</button>
        {enquadrar?.caixa && <button type="button" onClick={() => setVb(enquadrar.caixa!)} title="Enquadrar a região desta medida">Região</button>}
      </div>
    </div>
  )
}

/** Caixa em volta de pontos, com folga, na proporção pedida e dentro da imagem. */
export function caixaDe(pts: Vec[], w: number, h: number, folga = 0.5, minimo = 0.22, proporcao?: number): Caixa | undefined {
  if (!pts.length) return undefined
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y)
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const lado = Math.max(x1 - x0, y1 - y0, Math.max(w, h) * minimo) * (1 + folga)
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  let cw = lado, ch = lado
  if (proporcao) { if (proporcao > 1) cw = ch * proporcao; else ch = cw / proporcao }
  x0 = cx - cw / 2; y0 = cy - ch / 2; x1 = x0 + cw; y1 = y0 + ch
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}
