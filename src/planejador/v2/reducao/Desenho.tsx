/** Linhas e valores curtos sobre a radiografia (só exibição; os valores vêm de nucleo/reducaoRadio, que usa radioDistal). */
import type { ReactNode } from 'react'
import type { Vec } from '../../nucleo/geometria'
import { fmt, textoValor, type IdMedida, type IdPonto, type PontoMarcado, type ValorMedida, type Vista } from '../../nucleo/reducaoRadio'
import { COR_CAL, COR_EIXO, COR_LINHA } from './Visor'

type Pts = Partial<Record<IdPonto, PontoMarcado>>
const vis = (p: Pts, id: IdPonto): Vec | undefined => (p[id]?.estado !== 'invisivel' ? p[id]?.p : undefined)

function Linha({ a, b, cor, k, tracejada, larg = 2 }: { a: Vec; b: Vec; cor: string; k: number; tracejada?: boolean; larg?: number }) {
  return <>
    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#000" strokeOpacity={0.45} strokeWidth={(larg + 2) * k} strokeLinecap="round" />
    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={cor} strokeWidth={larg * k} strokeLinecap="round" strokeDasharray={tracejada ? `${6 * k} ${4 * k}` : undefined} />
  </>
}
export function Valor({ p, texto, k, cor = '#fff', fim }: { p: Vec; texto: string; k: number; cor?: string; fim?: boolean }) {
  return <text x={p.x} y={p.y} fontSize={13 * k} fontWeight={800} fill={cor} stroke="#000" strokeWidth={3.2 * k} paintOrder="stroke" textAnchor={fim ? 'end' : 'start'}>{texto}</text>
}

/** Segmento perpendicular ao eixo passando por `p`, com meio-comprimento `m`. */
function perpendicular(eA: Vec, eB: Vec, p: Vec, m: number): [Vec, Vec] {
  const dx = eB.x - eA.x, dy = eB.y - eA.y, n = Math.hypot(dx, dy) || 1
  const ux = -dy / n, uy = dx / n
  return [{ x: p.x - ux * m, y: p.y - uy * m }, { x: p.x + ux * m, y: p.y + uy * m }]
}

export function desenhoVista(vista: Vista, pts: Pts, val: Partial<Record<IdMedida, ValorMedida>>, k: number): ReactNode {
  const out: ReactNode[] = []
  const v = (id: IdMedida) => { const x = val[id]; return x?.situacao === 'ok' && x.valor !== undefined ? x.valor : undefined }
  const cA = vis(pts, 'calA'), cB = vis(pts, 'calB')
  if (cA && cB) out.push(<Linha key="cal" a={cA} b={cB} cor={COR_CAL} k={k} />)
  const lA = vis(pts, 'larA'), lB = vis(pts, 'larB')
  if (lA && lB) out.push(<Linha key="lar" a={lA} b={lB} cor="#d9e2e0" k={k} larg={1.5} />)
  const eA = vis(pts, vista === 'PA' ? 'eixoA' : 'eixoLA'), eB = vis(pts, vista === 'PA' ? 'eixoB' : 'eixoLB')
  if (eA && eB) {
    const d = { x: eB.x - eA.x, y: eB.y - eA.y }
    out.push(<Linha key="eixo" a={eA} b={{ x: eB.x + d.x * 0.35, y: eB.y + d.y * 0.35 }} cor={COR_EIXO} k={k} tracejada larg={1.6} />)
  }
  if (vista === 'PA') {
    const est = vis(pts, 'estiloide'), can = vis(pts, 'cantoUlnar'), ul = vis(pts, 'cabecaUlna')
    if (est && can) {
      out.push(<Linha key="art" a={can} b={est} cor={COR_LINHA} k={k} />)
      const m = Math.hypot(est.x - can.x, est.y - can.y) / 2
      if (eA && eB) { const [p, q] = perpendicular(eA, eB, can, m); out.push(<Linha key="perp" a={p} b={q} cor="#ffffff" k={k} tracejada larg={1} />) }
      const i = v('inclinacao')
      if (i !== undefined) out.push(<Valor key="vi" p={{ x: est.x + 10 * k, y: est.y - 10 * k }} texto={textoValor('inclinacao', i)} k={k} cor={COR_LINHA} />)
    }
    if (ul && eA && eB) {
      const [p, q] = perpendicular(eA, eB, ul, 26 * k)
      out.push(<Linha key="ul" a={p} b={q} cor="#ff8f8f" k={k} larg={1.5} />)
      const vu = v('variancia')
      if (vu !== undefined) out.push(<Valor key="vu" p={{ x: ul.x - 10 * k, y: ul.y + 22 * k }} texto={`variância ${textoValor('variancia', vu, true)}`} k={k} cor="#ffb3b3" fim />)
    }
    const dA = vis(pts, 'degA'), dB = vis(pts, 'degB')
    if (dA && dB) {
      out.push(<Linha key="deg" a={dA} b={dB} cor="#ffb347" k={k} larg={1.6} />)
      const dg = v('degrau')
      if (dg !== undefined) out.push(<Valor key="vd" p={{ x: Math.max(dA.x, dB.x) + 10 * k, y: Math.max(dA.y, dB.y) + 18 * k }} texto={`degrau ${fmt(dg, 1)} mm`} k={k} cor="#ffcf8f" />)
    }
  } else {
    const vo = vis(pts, 'bordaVolar'), dor = vis(pts, 'bordaDorsal')
    if (vo && dor) {
      out.push(<Linha key="bordas" a={vo} b={dor} cor={COR_LINHA} k={k} />)
      if (eA && eB) { const m = Math.hypot(vo.x - dor.x, vo.y - dor.y) / 2; const [p, q] = perpendicular(eA, eB, vo, m); out.push(<Linha key="perp" a={p} b={q} cor="#ffffff" k={k} tracejada larg={1} />) }
      const t = v('tilt')
      // o valor fica fora do osso, do lado volar (o ponto mais à frente da linha)
      const dir = vo.x >= dor.x ? 1 : -1
      if (t !== undefined) out.push(<Valor key="vt" p={{ x: vo.x + dir * 14 * k, y: vo.y - 8 * k }} texto={textoValor('tilt', t)} k={k} cor={COR_LINHA} fim={dir < 0} />)
    }
  }
  return <>{out}</>
}
