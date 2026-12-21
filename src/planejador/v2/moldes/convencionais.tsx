/**
 * Desenho plano (nunca 3D) dos implantes convencionais, em milímetros, a partir do catálogo com fonte
 * (nucleo/implantes/convencionais). Vista de frente, de perfil e o corte, na MESMA escala.
 *
 * O que vem da fonte: comprimento, largura, espessura, espaçamento dos furos e, na DCP e LC-DCP, o comprimento do
 * furo oval. O que é esquemático (as fontes não cotam): a largura do furo (desenhada com o diâmetro da rosca do
 * parafuso da placa), a profundidade dos recortes da placa de reconstrução e dos rebaixos da LC-DCP.
 */
import { centrosFuros, parafusoConv, type ParafusoConv, type PlacaConv } from '../../nucleo/implantes/convencionais'

export const AVISO_DESENHO = 'Comprimento, largura, espessura e espaçamento com fonte. A largura dos furos e a profundidade dos recortes são esquemáticas (não publicadas).'

/** Diâmetro da rosca do parafuso principal da placa (largura esquemática do furo). */
const roscaDaPlaca = (p: PlacaConv) => parafusoConv(p.parafusos[0].id).roscaMm.valor ?? 3.5

export interface GeoPlaca {
  L: number; w: number; t: number; centros: number[]
  /** comprimento do furo oval (mm) */
  furoL: number; furoW: number
  /** deslocamento lateral de cada furo (zigue-zague da larga) */
  desvio: number[]
  medidasCompletas: boolean
}

/**
 * A geometria em mm da placa com `n` furos. Sem comprimento publicado, usa o vão entre o primeiro e o último furo mais
 * um espaçamento (e marca `medidasCompletas: false`, para a tela dizer "comprimento não publicado").
 */
export function geoPlaca(p: PlacaConv, n: number): GeoPlaca | null {
  const esp = p.espacamentoMm.valor, w = p.larguraMm.valor, t = p.espessuraMm.valor
  if (esp == null || w == null || t == null) return null
  const Lp = p.comprimento(n).valor
  const centros = centrosFuros(p, n, Lp ?? undefined)
  if (!centros) return null
  const L = Lp ?? (centros[n - 1] - centros[0]) + esp
  const furoW = roscaDaPlaca(p) * 1.05
  const furoL = p.furoMm?.valor ?? (p.forma === 'tubo' ? furoW * 1.35 : p.forma === 'reconstrucao' ? furoW * 1.3 : furoW * 1.5)
  const desvio = centros.map((_, i) => (p.zigueZague ? (i % 2 ? 1 : -1) * w * 0.12 : 0))
  return { L, w, t, centros, furoL, furoW, desvio, medidasCompletas: Lp != null }
}

const f = (x: number) => Math.round(x * 100) / 100
/** Ranhura (furo oval) centrada em (cx, cy), comprimento `l` ao longo da placa e largura `h`. */
const oval = (cx: number, cy: number, l: number, h: number) => {
  const r = h / 2, a = Math.max(0, l / 2 - r)
  return `M${f(cx - a)},${f(cy - r)}H${f(cx + a)}A${f(r)},${f(r)} 0 0 1 ${f(cx + a)},${f(cy + r)}H${f(cx - a)}A${f(r)},${f(r)} 0 0 1 ${f(cx - a)},${f(cy - r)}Z`
}

/** Contorno da vista de frente (y = 0 no eixo), com os furos como subcaminhos (fill-rule evenodd). */
export function caminhoFrente(p: PlacaConv, g: GeoPlaca, y0 = 0): string {
  const { L, w, centros, furoL, furoW, desvio } = g, h = w / 2
  let borda: string
  if (p.forma === 'reconstrucao') {
    // recortes entre os furos: a borda estreita entre um furo e outro (AO: "deep notches on the edge")
    const prof = w * 0.18, cima: string[] = [], baixo: string[] = []
    const meios = centros.slice(0, -1).map((c, i) => (c + centros[i + 1]) / 2)
    const rc = Math.min((centros[1] ?? L) - centros[0], 12) * 0.28
    cima.push(`M${f(centros[0] - furoL / 2 - 1.5)},${f(y0 - h)}`)
    for (const m of meios) cima.push(`L${f(m - rc)},${f(y0 - h)}Q${f(m)},${f(y0 - h + 2 * prof)} ${f(m + rc)},${f(y0 - h)}`)
    cima.push(`L${f(centros[centros.length - 1] + furoL / 2 + 1.5)},${f(y0 - h)}`)
    const fimX = centros[centros.length - 1] + furoL / 2 + 1.5, iniX = centros[0] - furoL / 2 - 1.5
    cima.push(`A${f(h)},${f(h)} 0 0 1 ${f(fimX)},${f(y0 + h)}`)
    for (const m of [...meios].reverse()) baixo.push(`L${f(m + rc)},${f(y0 + h)}Q${f(m)},${f(y0 + h - 2 * prof)} ${f(m - rc)},${f(y0 + h)}`)
    baixo.push(`L${f(iniX)},${f(y0 + h)}A${f(h)},${f(h)} 0 0 1 ${f(iniX)},${f(y0 - h)}Z`)
    borda = cima.join('') + baixo.join('')
  } else {
    const r = p.forma === 'tubo' ? h * 0.9 : p.forma === 'lcdcp' ? Math.min(h, 3) : Math.min(h, 2)
    borda = `M${f(r)},${f(y0 - h)}H${f(L - r)}A${f(r)},${f(r)} 0 0 1 ${f(L)},${f(y0 - h + r)}V${f(y0 + h - r)}A${f(r)},${f(r)} 0 0 1 ${f(L - r)},${f(y0 + h)}H${f(r)}A${f(r)},${f(r)} 0 0 1 0,${f(y0 + h - r)}V${f(y0 - h + r)}A${f(r)},${f(r)} 0 0 1 ${f(r)},${f(y0 - h)}Z`
  }
  const furos = centros.map((c, i) => oval(c, y0 + desvio[i], furoL, furoW)).join('')
  return borda + furos
}

/** Tubo: um terço de tubo cobre 120° do círculo; o semitubular, 180°. Com a largura (corda) com fonte, o raio sai da conta. */
export function arcoTubo(p: PlacaConv, g: GeoPlaca) {
  const ang = p.id === 'semitubular45' ? Math.PI : (2 * Math.PI) / 3
  const R = g.w / 2 / Math.sin(ang / 2)
  return { ang, R, flecha: R * (1 - Math.cos(ang / 2)) }
}

/** Vista de perfil (de lado): a espessura ao longo do comprimento. LC-DCP: rebaixos entre os furos na face do osso. */
export function caminhoPerfil(p: PlacaConv, g: GeoPlaca, y0 = 0): string {
  const { L, t, centros } = g
  if (p.forma === 'tubo') {
    // de lado, o tubo mostra a altura do arco (flecha) mais a espessura; a linha interna da crista fica tracejada à parte
    const h = arcoTubo(p, g).flecha + t
    return `M0,${f(y0)}H${f(L)}V${f(y0 + h)}H0Z`
  }
  if (p.forma !== 'lcdcp') return `M0,${f(y0)}H${f(L)}V${f(y0 + t)}H0Z`
  const meios = centros.slice(0, -1).map((c, i) => (c + centros[i + 1]) / 2)
  const prof = t * 0.3, rc = ((centros[1] ?? L) - centros[0]) * 0.22
  let d = `M0,${f(y0)}H${f(L)}V${f(y0 + t)}`
  for (const m of [...meios].reverse()) d += `L${f(m + rc)},${f(y0 + t)}Q${f(m)},${f(y0 + t - 2 * prof)} ${f(m - rc)},${f(y0 + t)}`
  return d + `L0,${f(y0 + t)}Z`
}

/** Corte transversal (de ponta): retângulo, trapézio (LC-DCP) ou arco de tubo (1/3 de cano: 120°; semitubular: 180°). */
export function caminhoCorte(p: PlacaConv, g: GeoPlaca, cx = 0, y0 = 0): string {
  const { w, t } = g, h = w / 2
  if (p.forma === 'tubo') {
    const { ang, R } = arcoTubo(p, g), Ri = R - t
    const cy = y0 + R // centro do tubo abaixo: a face côncava fica para o osso
    const pt = (r: number, a: number) => `${f(cx + r * Math.sin(a))},${f(cy - r * Math.cos(a))}`
    const a = ang / 2, grande = ang > Math.PI ? 1 : 0
    return `M${pt(R, -a)}A${f(R)},${f(R)} 0 ${grande} 1 ${pt(R, a)}L${pt(Ri, a)}A${f(Ri)},${f(Ri)} 0 ${grande} 0 ${pt(Ri, -a)}Z`
  }
  if (p.forma === 'lcdcp') { const b = h * 0.78; return `M${f(cx - h)},${f(y0)}H${f(cx + h)}L${f(cx + b)},${f(y0 + t)}H${f(cx - b)}Z` }
  return `M${f(cx - h)},${f(y0)}H${f(cx + h)}V${f(y0 + t)}H${f(cx - h)}Z`
}

/** Vista de cima para o painel da clavícula (mesmo quadro do catálogo Medartis: viewBox 0..L × 0..28, eixo em y = 14). */
export function contornoTopo(p: PlacaConv, n: number): string | null {
  const g = geoPlaca(p, n)
  return g ? caminhoFrente(p, g, 14) : null
}

const COR = { linha: '#164665', fundo: '#99d5ed', cota: '#475569', furo: '#ffffff' }

function Cota({ x1, x2, y, texto }: { x1: number; x2: number; y: number; texto: string }) {
  return <g stroke={COR.cota} strokeWidth={0.25} fill="none">
    <line x1={x1} y1={y} x2={x2} y2={y} />
    <line x1={x1} y1={y - 1.2} x2={x1} y2={y + 1.2} /><line x1={x2} y1={y - 1.2} x2={x2} y2={y + 1.2} />
    <text x={(x1 + x2) / 2} y={y - 1} fontSize={3.2} textAnchor="middle" fill={COR.cota} stroke="none">{texto}</text>
  </g>
}

const mm = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',')

/**
 * As três vistas na mesma escala (`pxPorMm` igual para todas e para todas as placas, para comparar tamanhos).
 * O corte é ampliado 3× e diz isso.
 */
export function DesenhoPlaca({ placa, furos, pxPorMm = 4.2 }: { placa: PlacaConv; furos: number; pxPorMm?: number }) {
  const g = geoPlaca(placa, furos)
  if (!g) return <p className="v-nota">Sem desenho: largura, espessura ou espaçamento não publicados para esta placa.</p>
  const M = 8, yF = 14 + g.w / 2, yP = yF + g.w / 2 + 16, Lx = g.L + 2 * M
  const amp = 3, corteX = M + 18 + (g.w / 2) * amp, yC = yP + (placa.forma === 'tubo' ? arcoTubo(placa, g).flecha + g.t : g.t) + 14
  const tubo = placa.forma === 'tubo' ? arcoTubo(placa, g) : null
  const altPerfil = tubo ? tubo.flecha + g.t : g.t
  const H = yC + altPerfil * amp + 10
  const W = Math.max(Lx, corteX + g.w * amp + 40, 120)
  const curva = placa.curva ? ` rotate(0)` : ''
  return <svg role="img" aria-label={`${placa.nome}, ${furos} furos, vista de frente, de perfil e corte`} viewBox={`0 0 ${f(W)} ${f(H)}`}
    width={f(W * pxPorMm)} height={f(H * pxPorMm)} style={{ maxWidth: 'none', display: 'block' }}>
    <text x={M} y={6} fontSize={3.4} fill={COR.cota} fontWeight={600}>Frente{placa.curva ? ' (curvatura aproximada: raio não publicado)' : ''}</text>
    <g transform={`translate(${M} 0)${curva}`}>
      {placa.curva
        ? <g transform={`translate(0 ${yF}) rotate(-6) translate(0 ${-yF})`}><path d={caminhoFrente(placa, g, yF)} fill={COR.fundo} fillOpacity={0.55} stroke={COR.linha} strokeWidth={0.35} fillRule="evenodd" /></g>
        : <path d={caminhoFrente(placa, g, yF)} fill={COR.fundo} fillOpacity={0.55} stroke={COR.linha} strokeWidth={0.35} fillRule="evenodd" />}
      {!placa.curva && (g.medidasCompletas
        ? <Cota x1={0} x2={g.L} y={yF - g.w / 2 - 3.5} texto={`${mm(g.L)} mm`} />
        : <Cota x1={g.centros[0]} x2={g.centros[g.centros.length - 1]} y={yF - g.w / 2 - 3.5} texto={`1º ao último furo: ${mm(g.centros[g.centros.length - 1] - g.centros[0])} mm · comprimento não publicado`} />)}
      {!placa.curva && g.centros.length > 1 && <Cota x1={g.centros[0]} x2={g.centros[1]} y={yF + g.w / 2 + 4} texto={`${mm(g.centros[1] - g.centros[0])} mm`} />}
    </g>
    <text x={M} y={yP - 3} fontSize={3.4} fill={COR.cota} fontWeight={600}>Perfil · espessura {mm(g.t)} mm{tubo ? ` · arco ≈ ${mm(tubo.flecha + g.t)} mm (conta)` : ''}</text>
    <g transform={`translate(${M} 0)`}>
      <path d={caminhoPerfil(placa, g, yP)} fill={COR.fundo} fillOpacity={0.55} stroke={COR.linha} strokeWidth={0.35} />
      {tubo && <line x1={0} x2={g.L} y1={yP + g.t} y2={yP + g.t} stroke={COR.linha} strokeWidth={0.2} strokeDasharray="1 0.7" />}
      {g.centros.map((c, i) => <line key={i} x1={c} x2={c} y1={yP - 0.8} y2={yP + g.t + 0.8} stroke={COR.linha} strokeWidth={0.2} strokeDasharray="0.8 0.6" />)}
    </g>
    <text x={M} y={yC - 3} fontSize={3.4} fill={COR.cota} fontWeight={600}>Corte (3×)</text>
    <g transform={`translate(${corteX} ${yC}) scale(${amp}) translate(0 0)`}>
      <path d={caminhoCorte(placa, g, 0, 0)} fill={COR.fundo} fillOpacity={0.55} stroke={COR.linha} strokeWidth={0.35 / amp} />
    </g>
    <text x={corteX + (g.w / 2) * amp + 4} y={yC + 3} fontSize={3} fill={COR.cota}>largura {mm(g.w)} mm</text>
    <text x={corteX + (g.w / 2) * amp + 4} y={yC + 7} fontSize={3} fill={COR.cota}>{placa.forma === 'tubo' ? 'face côncava para o osso' : placa.forma === 'lcdcp' ? 'trapézio: contato limitado' : 'face plana'}</text>
  </svg>
}

/**
 * Parafuso de lado, plano, todos na mesma escala entre si. Rosca e alma com fonte quando há; sem fonte, a alma e o
 * passo são esquemáticos (a tela diz isso). Rosca parcial: só a rosca com fonte (16 ou 32 mm); sem ela, rosca total.
 */
export function DesenhoParafuso({ s, comprimentoMm, pxPorMm = 6 }: { s: ParafusoConv; comprimentoMm: number; pxPorMm?: number }) {
  const d = s.roscaMm.valor ?? 0, h = d / 2
  const raiz = (s.almaMm.valor && s.grupo !== 'canulado' ? s.almaMm.valor : d * (s.grupo === 'grandes fragmentos' && s.id === 'esponjoso65' ? 0.5 : 0.68)) / 2
  const rosca = Math.min(comprimentoMm, s.roscaParcialMm?.valor?.[0] ?? comprimentoMm)
  const haste = rosca < comprimentoMm ? (s.grupo === 'canulado' && s.almaMm.valor ? s.almaMm.valor / 2 : raiz * 1.1) : raiz
  const passo = s.passoMm.valor ?? (s.id.startsWith('esponjoso') || s.id === 'canulado65' || s.id === 'canulado70' || s.id === 'canulado73' ? 2.75 : 1.25)
  const cab = d * 1.7, alt = d * 0.55, M = 3
  const W = comprimentoMm + alt + 2 * M, H = cab + 4, cy = H / 2, x0 = M + alt, xf = x0 + comprimentoMm, xr = xf - rosca
  // contorno: cabeça em domo, haste lisa, rosca em dente de serra até a ponta
  const cima: string[] = [`M${f(x0)},${f(cy - haste)}`, `L${f(xr)},${f(cy - haste)}`]
  const baixo: string[] = []
  for (let x = xr; x < xf - passo; x += passo) { cima.push(`L${f(x + passo * 0.25)},${f(cy - h)}L${f(x + passo)},${f(cy - raiz)}`); baixo.push(`${f(x + passo * 0.75)},${f(cy + h)} ${f(x + passo)},${f(cy + raiz)}`) }
  const corpo = cima.join('') + `L${f(xf)},${f(cy)}` + baixo.reverse().map((q) => { const [a, b] = q.split(' '); return `L${b}L${a}` }).join('') + `L${f(xr)},${f(cy + haste)}L${f(x0)},${f(cy + haste)}Z`
  return <svg role="img" aria-label={`${s.nome}, ${comprimentoMm} mm`} viewBox={`0 0 ${f(W)} ${f(H)}`} width={f(W * pxPorMm)} height={f(H * pxPorMm)} style={{ display: 'block' }}>
    <path d={corpo} fill={COR.fundo} fillOpacity={0.55} stroke={COR.linha} strokeWidth={0.18} strokeLinejoin="round" />
    <path d={`M${f(x0)},${f(cy - cab / 2)}C${f(x0 - alt * 1.3)},${f(cy - cab / 2)} ${f(x0 - alt * 1.3)},${f(cy + cab / 2)} ${f(x0)},${f(cy + cab / 2)}Z`} fill={COR.fundo} stroke={COR.linha} strokeWidth={0.2} />
    {s.grupo === 'canulado' && <line x1={x0 - alt} x2={xf} y1={cy} y2={cy} stroke={COR.linha} strokeWidth={0.15} strokeDasharray="0.8 0.6" />}
    <line x1={x0} x2={xf} y1={H - 0.6} y2={H - 0.6} stroke={COR.cota} strokeWidth={0.12} />
    <text x={(x0 + xf) / 2} y={H - 1} fontSize={1.6} textAnchor="middle" fill={COR.cota}>{comprimentoMm} mm{rosca < comprimentoMm ? ` · rosca ${rosca} mm` : ''}</text>
  </svg>
}
