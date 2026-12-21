import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Vec } from '../nucleo/geometria'
import { Icone } from './icones'
import { PREFIXO } from './salvos'

/**
 * Registro do pós-operatório real sobre o pré (plano) por dois pontos anatômicos correspondentes: semelhança
 * (translação, giro e escala, sem deformar). Os dois pares iniciais foram postos olhando as duas imagens; no modo
 * Alinhar a pessoa leva os pinos do pré até o mesmo ponto do osso no pós (que fica por cima, em ciano).
 * Só a tela: nenhuma medida, nenhum marco e nenhum cálculo do plano usa este registro.
 */
export interface ParesAlinhar {
  /** os dois pontos no pré-operatório (coordenadas da imagem do plano) */
  pre: [Vec, Vec]
  /** os mesmos dois pontos no pós-operatório (coordenadas da imagem do pós) */
  pos: [Vec, Vec]
  /** nome anatômico de cada par, curto */
  nomes: [string, string]
}
export interface PosAlinhavel { url: string; w: number; h: number; alinhar?: ParesAlinhar }

/** Matriz SVG (a b c d e f) que leva o pós ao pré, com a escala e o giro (graus) da semelhança. */
export function semelhanca(p: Pick<ParesAlinhar, 'pre' | 'pos'>) {
  const [a1, a2] = p.pre, [b1, b2] = p.pos
  const dbx = b2.x - b1.x, dby = b2.y - b1.y, dax = a2.x - a1.x, day = a2.y - a1.y
  const d2 = dbx * dbx + dby * dby || 1
  // m = (a2 − a1) / (b2 − b1) em números complexos
  const mr = (dax * dbx + day * dby) / d2, mi = (day * dbx - dax * dby) / d2
  const tx = a1.x - (mr * b1.x - mi * b1.y), ty = a1.y - (mi * b1.x + mr * b1.y)
  return { m: [mr, mi, -mi, mr, tx, ty] as const, escala: Math.hypot(mr, mi), giro: (Math.atan2(mi, mr) * 180) / Math.PI }
}

/** Registro crível: escala perto de 1 (a mesma pessoa, a mesma incidência) e os dois pontos bem separados. */
export const ESCALA_CRIVEL: [number, number] = [0.6, 1.6]
export function credivel(p: Pick<ParesAlinhar, 'pre' | 'pos'>) {
  const { escala } = semelhanca(p)
  const sep = Math.min(Math.hypot(p.pre[1].x - p.pre[0].x, p.pre[1].y - p.pre[0].y), Math.hypot(p.pos[1].x - p.pos[0].x, p.pos[1].y - p.pos[0].y))
  return Number.isFinite(escala) && escala >= ESCALA_CRIVEL[0] && escala <= ESCALA_CRIVEL[1] && sep >= 120
}

/** Os pares do caso, com os pinos do pré ajustados pela pessoa (guardados na sessão). */
export function useAlinhamento(chave: string, inicial?: ParesAlinhar) {
  const ch = `${PREFIXO}alinhar:${chave}` // entra no plano salvo e no link (é estado da tela)
  const [pre, setPre] = useState<[Vec, Vec] | null>(() => { try { const v = JSON.parse(sessionStorage.getItem(ch) ?? 'null'); return Array.isArray(v) && v.length === 2 ? v as [Vec, Vec] : null } catch { return null } })
  useEffect(() => { try { if (pre) sessionStorage.setItem(ch, JSON.stringify(pre)); else sessionStorage.removeItem(ch) } catch { /* sem sessão */ } }, [ch, pre])
  if (!inicial) return null
  const pares: ParesAlinhar = { ...inicial, pre: pre ?? inicial.pre }
  return {
    pares,
    mudou: !!pre,
    /** move o pino i do pré; recusa o que deixaria o registro inverossímil */
    mover: (i: 0 | 1, v: Vec) => { const n: [Vec, Vec] = [...pares.pre] as [Vec, Vec]; n[i] = v; if (credivel({ pre: n, pos: pares.pos })) setPre(n) },
    restaurar: () => setPre(null),
  }
}

/** O pós-operatório nas coordenadas do pré (lado B da cortina e camada do modo Alinhar). */
export function PosAlinhado({ img, pares, tinta }: { img: PosAlinhavel; pares?: ParesAlinhar; tinta?: boolean }) {
  const m = pares ? semelhanca(pares).m : null
  const imagem = <image href={img.url} x={0} y={0} width={img.w} height={img.h} />
  return (
    <g transform={m ? `matrix(${m.join(' ')})` : undefined} style={tinta ? { mixBlendMode: 'screen' } : undefined}>
      {tinta ? <g filter="url(#v-alinhar-ciano)">{imagem}</g> : imagem}
    </g>
  )
}

/** Cena do modo Alinhar: o pré em vermelho, o pós alinhado em ciano por cima (onde coincidem, fica branco) e os dois pinos. */
export function CenaAlinhar({ pre, img, pares, k, mover }: { pre: ReactNode; img: PosAlinhavel; pares: ParesAlinhar; k: number; mover: (i: 0 | 1, v: Vec) => void }) {
  return <>
    <defs>
      <filter id="v-alinhar-ciano" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0  .3 .59 .11 0 0  .3 .59 .11 0 0  0 0 0 1 0" /></filter>
      <filter id="v-alinhar-verm" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values=".3 .59 .11 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" /></filter>
    </defs>
    <rect x={-1e5} y={-1e5} width={2e5} height={2e5} fill="#000" />
    <g filter="url(#v-alinhar-verm)">{pre}</g>
    <PosAlinhado img={img} pares={pares} tinta />
    {/* o nome de cada pino vai para o lado do outro pino (para dentro da imagem, longe da borda e dos botões) */}
    {pares.pre.map((p, i) => <Pino key={i} p={p} k={k} n={i + 1} nome={pares.nomes[i]} esq={p.x > pares.pre[1 - i].x} mover={(v) => mover(i as 0 | 1, v)} />)}
  </>
}

/** Pino arrastável do modo Alinhar: mira fina com número, área de toque grande, setas do teclado. */
function Pino({ p, k, n, nome, esq, mover }: { p: Vec; k: number; n: number; nome: string; esq: boolean; mover: (v: Vec) => void }) {
  const ini = useRef<{ dx: number; dy: number } | null>(null)
  const ponto = (e: React.PointerEvent<SVGGElement>) => {
    const m = e.currentTarget.ownerSVGElement?.getScreenCTM()
    return m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : null
  }
  const r = 9 * k
  return (
    <g className="v-pino" tabIndex={0} role="button" aria-label={`Par ${n}: ${nome}. Arraste até o mesmo ponto do osso no pós-operatório`} style={{ cursor: 'move' }}
      onPointerDown={(e) => { e.stopPropagation(); const q = ponto(e); if (!q) return; e.currentTarget.setPointerCapture(e.pointerId); ini.current = { dx: p.x - q.x, dy: p.y - q.y } }}
      onPointerMove={(e) => { if (!ini.current) return; e.stopPropagation(); const q = ponto(e); if (q) mover({ x: q.x + ini.current.dx, y: q.y + ini.current.dy }) }}
      onPointerUp={(e) => { e.stopPropagation(); ini.current = null }} onPointerCancel={() => { ini.current = null }}
      onKeyDown={(e) => {
        const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]
        if (d) { e.preventDefault(); e.stopPropagation(); const s = (e.shiftKey ? 10 : 1) * k; mover({ x: p.x + d[0] * s, y: p.y + d[1] * s }) }
      }}>
      <circle cx={p.x} cy={p.y} r={22 * k} fill="transparent" />
      <circle cx={p.x} cy={p.y} r={r} fill="none" stroke="#0b0c0d" strokeOpacity={0.7} strokeWidth={3.2 * k} />
      <circle cx={p.x} cy={p.y} r={r} fill="none" stroke="#ffd166" strokeWidth={1.6 * k} />
      <path d={`M${p.x - r * 1.7} ${p.y}h${r * 1.1}M${p.x + r * 0.6} ${p.y}h${r * 1.1}M${p.x} ${p.y - r * 1.7}v${r * 1.1}M${p.x} ${p.y + r * 0.6}v${r * 1.1}`} stroke="#ffd166" strokeWidth={1.4 * k} />
      {/* só o número (o nome está no painel): nada cortado na borda, nada cobrindo o osso */}
      <circle cx={p.x + (esq ? -15 : 15) * k} cy={p.y - 15 * k} r={8.5 * k} fill="#2a2006" stroke="#ffd166" strokeWidth={1.2 * k} style={{ pointerEvents: 'none' }} />
      <text x={p.x + (esq ? -15 : 15) * k} y={p.y - 15 * k} dy=".35em" textAnchor="middle" fontSize={11 * k} fill="#ffd166" fontWeight={800} fontFamily="system-ui, -apple-system, Segoe UI, Roboto, sans-serif" style={{ pointerEvents: 'none' }}>{n}</text>
    </g>
  )
}

/** Controle do painel: abre e fecha o modo Alinhar; aberto, diz o que fazer, a escala e o giro, e volta ao inicial. */
export function PainelAlinhar({ ativo, pares, mudou, alternar, restaurar }: { ativo: boolean; pares: ParesAlinhar; mudou: boolean; alternar: () => void; restaurar: () => void }) {
  const { escala, giro } = semelhanca(pares)
  return (
    <div className={`v-alinhar${ativo ? ' on' : ''}`}>
      <button type="button" className={`v-btn ${ativo ? 'primario' : 'borda'} largo`} aria-pressed={ativo} onClick={alternar}>
        <Icone nome={ativo ? 'check' : 'ponto'} tam={18} />{ativo ? 'Pronto' : 'Alinhar o pós ao plano'}</button>
      {ativo ? <>
        <p className="v-nota">Leve cada pino ao mesmo ponto do osso nas duas imagens. <b className="v-alinhar-pre">Vermelho</b>: plano · <b className="v-alinhar-pos">ciano</b>: pós; onde coincidem, fica branco.</p>
        <ol className="v-alinhar-pares">{pares.nomes.map((n, i) => <li key={n}><i>{i + 1}</i>{n}</li>)}</ol>
        <p className="v-nota v-alinhar-num">Escala {escala.toFixed(2).replace('.', ',')}× · giro {giro > 0 ? '+' : giro < 0 ? '−' : ''}{Math.abs(Math.round(giro))}°{mudou && <button type="button" className="v-link" onClick={restaurar}>Voltar ao inicial</button>}</p>
      </> : <p className="v-nota">Alinhado por 2 pontos: {pares.nomes[0]} e {pares.nomes[1]}. Só a imagem; nenhuma medida muda.</p>}
    </div>
  )
}
