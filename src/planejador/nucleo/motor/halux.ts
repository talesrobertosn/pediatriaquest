/**
 * Motor do hálux (pé AP com carga) do "Medir sozinho", sem atlas: acha os eixos dos ossos longos e finos do antepé
 * (1º e 2º metatarsos, falange proximal do hálux; 4º e 5º metatarsos quando dá) pelo contorno das corticais.
 *
 * Por que outro motor: o motor por atlas registra a imagem inteira a um caso modelo; no pé AP os enquadramentos
 * (antepé ampliado, pé inteiro, pé esquerdo ou direito) e as deformidades variam tanto que o encaixe falhava e o botão
 * não punha ponto nenhum (queixa do Tales, 15/12/2026, numa radiografia de pé inteiro com hálux valgo).
 *
 * Como funciona (puro, sem DOM: roda no WebWorker e nos testes do Node):
 *   1. reduz a imagem, normaliza e realça estruturas claras da largura de uma diáfise (diferença de gaussianas);
 *   2. em cada linha da imagem acha os picos (o meio de cada osso que cruza a linha) e liga os picos de linha em
 *      linha em cadeias: cada metatarso e cada falange vira uma cadeia mais ou menos reta;
 *   3. escolhe o grupo dos metatarsos (cadeias longas, quase paralelas, lado a lado) e, dentro dele, o 1º (o mais
 *      medial e o mais largo) e o 2º; a falange proximal é a cadeia que começa logo além da cabeça do 1º;
 *   4. refina cada eixo pelo perfil de intensidade transversal: em vários cortes ao longo do osso, a borda medial e a
 *      lateral da cortical (os degraus mais fortes do perfil) dão o meio da diáfise; a reta pelos meios (só onde o
 *      osso é estreito, a diáfise) é o eixo. Os dois pontos saem perto das pontas da diáfise.
 * O lado do hálux (pé direito ou esquerdo) é decidido pela anatomia: o 1º metatarso é o mais largo da fileira.
 * Supõe os dedos para cima (como as radiografias de pé AP são mostradas); de cabeça para baixo, abstém-se.
 *
 * Cada ponto sai com a confiança (a qualidade das bordas, a retidão do eixo e a plausibilidade anatômica); abaixo
 * de 0,45 o ponto não é posto (fica para a pessoa).
 */
import type { Vec } from '../geometria'
import type { MarcoSugerido, ResultadoMotor } from './contrato'
import { reduzir, type Cinza } from './cinza'

export const VERSAO_MOTOR_HALUX = 'halux-1'
/** Marcos que este motor pode propor (os demais do pé AP ficam para a pessoa) */
export const IDS_HALUX = ['m1A', 'm1B', 'f1A', 'f1B', 'm2A', 'm2B', 'm4A', 'm4B', 'm5A', 'm5B'] as const

/** largura do pé (px) na imagem de trabalho e o maior lado admitido */
const PE_ALVO = 150, LADO_MAX = 760

/** normalização pelos quantis 1% e 99,5% */
function normalizar(d: Float32Array): Float32Array {
  const lo = quantil(d, 0.01), hi = quantil(d, 0.995), o = new Float32Array(d.length)
  for (let i = 0; i < d.length; i++) o[i] = Math.max(0, Math.min(1, (d[i] - lo) / Math.max(1e-6, hi - lo)))
  return o
}
/** o pé (partes moles e osso) contra o fundo, pelo limiar de Otsu, e a largura mediana dele nas linhas do meio */
function larguraDoPe(I0: Float32Array, w: number, h: number) {
  const B2 = desfocar(I0, w, h, 2), lp = otsu(B2), pe = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) pe[i] = B2[i] > lp * 0.8 ? 1 : 0
  const largs: number[] = []
  for (let y = Math.floor(h * 0.15); y < h * 0.85; y++) { let n = 0; for (let x = 0; x < w; x++) n += pe[y * w + x]; if (n > w * 0.05) largs.push(n) }
  return { pe, F: largs.length ? quantil(largs, 0.5) : w * 0.6 }
}

/* ---------------------------------------------------------------- imagem */

function gauss1(s: number): Float32Array {
  const r = Math.max(1, Math.ceil(3 * s)), k = new Float32Array(2 * r + 1)
  let t = 0
  for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-(i * i) / (2 * s * s)); t += k[i + r] }
  for (let i = 0; i < k.length; i++) k[i] /= t
  return k
}
/** Desfoque gaussiano separável (borda replicada). */
export function desfocar(d: Float32Array, w: number, h: number, s: number): Float32Array {
  if (s < 0.3) return d.slice()
  const k = gauss1(s), r = (k.length - 1) / 2, tmp = new Float32Array(w * h), out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const o = y * w
    for (let x = 0; x < w; x++) {
      let a = 0
      for (let i = -r; i <= r; i++) { const xx = x + i < 0 ? 0 : x + i >= w ? w - 1 : x + i; a += k[i + r] * d[o + xx] }
      tmp[o + x] = a
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 0
    for (let i = -r; i <= r; i++) { const yy = y + i < 0 ? 0 : y + i >= h ? h - 1 : y + i; a += k[i + r] * tmp[yy * w + x] }
    out[y * w + x] = a
  }
  return out
}
const espelharX = (d: Float32Array, w: number, h: number) => {
  const o = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = d[y * w + (w - 1 - x)]
  return o
}
function quantil(v: ArrayLike<number>, q: number): number {
  const s = Array.from(v).sort((a, b) => a - b)
  return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.floor(q * s.length)))] : NaN
}
/** Limiar de Otsu num vetor de 0 a 1. */
function otsu(v: Float32Array): number {
  const n = 128, hist = new Float64Array(n)
  for (let i = 0; i < v.length; i++) hist[Math.max(0, Math.min(n - 1, Math.floor(v[i] * n)))]++
  let tot = 0, soma = 0
  for (let i = 0; i < n; i++) { tot += hist[i]; soma += i * hist[i] }
  let wb = 0, sb = 0, melhor = 0, lim = 0
  for (let i = 0; i < n; i++) {
    wb += hist[i]; if (!wb) continue
    const wf = tot - wb; if (!wf) break
    sb += i * hist[i]
    const mb = sb / wb, mf = (soma - sb) / wf, v2 = wb * wf * (mb - mf) ** 2
    if (v2 > melhor) { melhor = v2; lim = i }
  }
  return (lim + 0.5) / n
}

/* ---------------------------------------------------------------- eixo pelas corticais */

export interface Eixo {
  /** pontos do eixo nas pontas da diáfise (proximal = A, distal = B), px da imagem de trabalho */
  A: Vec; B: Vec
  /** largura mediana da diáfise (px) e a fração de cortes com as duas bordas nítidas */
  largura: number; validos: number
  /** desvio dos meios em relação à reta (px) e o contraste médio das bordas */
  res: number; contraste: number
  meios: Vec[]
}

/**
 * Eixo de um osso pelo perfil transversal. `c` e `u` são o centro e a direção (para distal) de um trecho seguro da
 * diáfise, de comprimento `L` (a barra achada); `meia` limita a busca das bordas para cada lado. Em cada corte
 * perpendicular, a borda medial é o degrau de entrada (escuro → claro) mais forte e a lateral o de saída mais forte; o
 * meio das duas é um ponto do eixo. A partir do trecho seguro, o eixo cresce para as duas pontas enquanto as duas
 * corticais seguem nítidas e o osso não alarga além de `tol` vezes a largura do trecho seguro (o fim da diáfise:
 * a cabeça e a base alargam, a articulação apaga as bordas). A reta pelos meios (com rejeição dos que fogem) é o eixo.
 */
export function eixoPelasCorticais(I: Float32Array, w: number, h: number, c: Vec, u: Vec, L: number, ext: number, larg0: number, tol: number, ruido: number): Eixo | null {
  if (L < 6) return null
  const n = { x: -u.y, y: u.x }
  const val = (x: number, y: number) => {
    if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return NaN
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(x0 + 1, w - 1), y1 = Math.min(y0 + 1, h - 1), fx = x - x0, fy = y - y0
    const a = I[y0 * w + x0], b = I[y0 * w + x1], cc = I[y1 * w + x0], d = I[y1 * w + x1]
    return a + (b - a) * fx + (cc - a) * fy + (a - b - cc + d) * fx * fy
  }
  const R = Math.max(4, larg0 * 1.15)
  type Corte = { t: number; c: Vec; larg: number; ctr: number; om: number }
  const corte = (t: number, centro: number): Corte | null => {
    const base = { x: c.x + u.x * t, y: c.y + u.y * t }
    const N = Math.round((2 * R) / 0.5) + 1, prof = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      const o = centro - R + i * 0.5, v = val(base.x + n.x * o, base.y + n.y * o)
      if (!Number.isFinite(v)) return null
      prof[i] = v
    }
    // derivada (entrada positiva, saída negativa) e o melhor par de bordas com a largura esperada
    const der = new Float32Array(N)
    for (let i = 2; i < N - 2; i++) der[i] = (prof[i + 2] - prof[i - 2]) / 2
    const wMin = Math.round((larg0 * 0.65) / 0.5), wMax = Math.round((larg0 * 1.45) / 0.5), meio = (N - 1) / 2
    let iE = -1, iD = -1, vE = 0, vD = 0, melhor = 0
    for (let i = 2; i < N - 2; i++) {
      if (der[i] <= 0 || i > meio + wMin / 2) continue
      for (let j = i + wMin; j <= Math.min(N - 3, i + wMax); j++) {
        if (der[j] >= 0) continue
        // o meio do par perto do centro atual (até 35% da largura esperada)
        if (Math.abs((i + j) / 2 - meio) * 0.5 > larg0 * 0.35) continue
        const v = Math.min(der[i], -der[j])
        if (v > melhor) { melhor = v; iE = i; iD = j; vE = der[i]; vD = -der[j] }
      }
    }
    const oE = centro - R + iE * 0.5, oD = centro - R + iD * 0.5, om = (oE + oD) / 2
    return { t, c: { x: base.x + n.x * om, y: base.y + n.y * om }, larg: oD - oE, ctr: Math.min(vE, vD) / Math.max(1e-6, ruido), om }
  }
  const passo = Math.max(1, L / 24)
  // o trecho seguro (a barra)
  const nucleo: Corte[] = []
  let centro = 0
  for (let t = -L / 2; t <= L / 2; t += passo) { const k = corte(t, centro); if (k) { nucleo.push(k); if (k.ctr > 2) centro = 0.6 * centro + 0.4 * k.om } }
  const bonsN = nucleo.filter((k) => k.ctr > 2)
  if (bonsN.length < Math.max(4, nucleo.length * 0.5)) return null
  const lref = quantil(bonsN.map((k) => k.larg), 0.5)
  const aceito = (k: Corte | null) => !!k && k.ctr > 2 && k.larg <= tol * lref && k.larg >= 0.6 * lref
  const sel = bonsN.filter((k) => k.larg <= tol * lref && k.larg >= 0.6 * lref)
  let total = nucleo.length, validos = bonsN.length
  // cresce para as duas pontas (até duas faltas seguidas)
  for (const sentido of [1, -1]) {
    const ref = sentido > 0 ? bonsN[bonsN.length - 1] : bonsN[0]
    let cen = ref.om, faltas = 0
    for (let t = ref.t + sentido * passo; Math.abs(t) <= L / 2 + ext; t += sentido * passo) {
      const k = corte(t, cen)
      total++
      if (aceito(k)) { sel.push(k!); validos++; cen = 0.6 * cen + 0.4 * k!.om; faltas = 0 } else if (++faltas > 2) break
    }
  }
  if (sel.length < 4) return null
  let pts = sel.map((k) => k.c), reta = retaPorPontos(pts, u)
  for (let it = 0; it < 2; it++) {
    const d = pts.map((p) => Math.abs((p.x - reta.p.x) * reta.n.x + (p.y - reta.p.y) * reta.n.y))
    const lim = Math.max(1.2, quantil(d, 0.7) * 2)
    const f = pts.filter((_, i) => d[i] <= lim)
    if (f.length < 4) break
    pts = f; reta = retaPorPontos(pts, u)
  }
  const ts = pts.map((p) => (p.x - reta.p.x) * reta.u.x + (p.y - reta.p.y) * reta.u.y)
  const t0 = Math.min(...ts), t1 = Math.max(...ts)
  const res = Math.sqrt(pts.reduce((a, p) => a + ((p.x - reta.p.x) * reta.n.x + (p.y - reta.p.y) * reta.n.y) ** 2, 0) / pts.length)
  return {
    A: { x: reta.p.x + reta.u.x * t0, y: reta.p.y + reta.u.y * t0 }, B: { x: reta.p.x + reta.u.x * t1, y: reta.p.y + reta.u.y * t1 },
    largura: lref, validos: validos / Math.max(1, total), res, contraste: bonsN.reduce((a, k) => a + k.ctr, 0) / bonsN.length, meios: pts,
  }
}

/** Reta por mínimos quadrados (direção principal), orientada como `ref`. */
function retaPorPontos(pts: Vec[], ref: Vec) {
  const n = pts.length
  const mx = pts.reduce((a, p) => a + p.x, 0) / n, my = pts.reduce((a, p) => a + p.y, 0) / n
  let sxx = 0, syy = 0, sxy = 0
  for (const p of pts) { sxx += (p.x - mx) ** 2; syy += (p.y - my) ** 2; sxy += (p.x - mx) * (p.y - my) }
  const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy)
  let u = { x: Math.cos(ang), y: Math.sin(ang) }
  if (u.x * ref.x + u.y * ref.y < 0) u = { x: -u.x, y: -u.y }
  return { p: { x: mx, y: my }, u, n: { x: -u.y, y: u.x } }
}

/* ---------------------------------------------------------------- barras (diáfises retas) */

/** Uma diáfise reta achada pelas bordas: o centro, a direção (para distal), a largura entre as corticais e o escore. */
export interface Barra { c: Vec; u: Vec; L: number; W: number; escore: number }

/**
 * Detector de diáfises pelas duas corticais: para cada inclinação (de -45° a +45° em relação à vertical), amostra a
 * imagem em faixas paralelas; em cada corte transversal, um osso de largura W centrado em `a` tem a borda de entrada
 * (escuro → claro) em a − W/2 e a de saída (claro → escuro) em a + W/2: o escore do corte é a menor das duas. Ao
 * longo de uma janela de comprimento L, a média menos 0,6 desvio desse escore (uma diáfise dá bordas fortes e
 * constantes; a janela que cruza uma articulação, não). Máximos locais viram barras; o meio do osso tem de ser mais
 * claro que as partes moles ao lado (tira o "osso" falso que junta dois vizinhos); a supressão tira as repetidas.
 */
export function barras(G: Float32Array, w: number, h: number, L: number, larguras: number[], s: number, mascara: Uint8Array, lim: number): Barra[] {
  const cx = w / 2, cy = h / 2, R = Math.ceil(Math.hypot(w, h) / 2), N = 2 * R + 1, Lh = Math.max(2, Math.round(L / 2)), JW = 2 * Lh + 1
  const cand: Barra[] = []
  const amostra = new Float32Array(N * N), dentro = new Uint8Array(N * N), E = new Float32Array(N * N), mapa = new Float32Array(N * N)
  for (let gd = -45; gd <= 45; gd += 3) {
    const th = (gd * Math.PI) / 180, u = { x: Math.sin(th), y: -Math.cos(th) }, n = { x: Math.cos(th), y: Math.sin(th) }
    // amostra[ia*N+ib]: ia ao longo da normal (largura), ib ao longo do osso
    let a0 = N, a1 = -1
    for (let ia = 0; ia < N; ia++) for (let ib = 0; ib < N; ib++) {
      const a = ia - R, b = ib - R, x = Math.round(cx + a * n.x + b * u.x), y = Math.round(cy + a * n.y + b * u.y)
      const ok = x >= 0 && y >= 0 && x < w && y < h
      amostra[ia * N + ib] = ok ? G[y * w + x] : 0
      dentro[ia * N + ib] = ok && mascara[y * w + x] ? 1 : 0
      if (ok) { if (ia < a0) a0 = ia; if (ia > a1) a1 = ia }
    }
    E.fill(0)
    for (let ia = Math.max(1, a0); ia < Math.min(N - 1, a1); ia++) for (let ib = 0; ib < N; ib++) E[ia * N + ib] = (amostra[(ia + 1) * N + ib] - amostra[(ia - 1) * N + ib]) / 2
    for (const W of larguras) {
      const hw = Math.round(W / 2)
      mapa.fill(-Infinity)
      for (let ia = Math.max(a0, hw + 1); ia < Math.min(a1, N - hw - 1); ia++) {
        let s1 = 0, s2 = 0, nd = 0
        const oE = (ia - hw) * N, oD = (ia + hw) * N, oC = ia * N
        for (let ib = 0; ib < N; ib++) {
          const v = Math.min(E[oE + ib], -E[oD + ib]), dd = dentro[oC + ib]
          s1 += v; s2 += v * v; nd += dd
          if (ib >= JW) { const o = ib - JW, vo = Math.min(E[oE + o], -E[oD + o]); s1 -= vo; s2 -= vo * vo; nd -= dentro[oC + o] }
          if (ib >= JW - 1 && nd === JW) { const m = s1 / JW; mapa[oC + ib - Lh] = m - 0.6 * Math.sqrt(Math.max(0, s2 / JW - m * m)) }
        }
      }
      const ra = Math.max(1, Math.round(W / 3)), rb = Math.max(1, Math.round(L / 4)), pb = Math.max(1, Math.floor(rb / 3))
      for (let ia = Math.max(a0, ra); ia < Math.min(a1, N - ra); ia++) for (let ib = rb; ib < N - rb; ib++) {
        const v = mapa[ia * N + ib]
        if (!(v > lim)) continue
        let max = true
        for (let da = -ra; da <= ra && max; da++) for (let db = -rb; db <= rb; db += pb) if ((da || db) && mapa[(ia + da) * N + ib + db] > v) { max = false; break }
        if (!max) continue
        // o meio do osso mais claro que as partes moles logo fora das duas bordas (em 5 cortes ao longo da janela)
        let bons = 0
        for (let q = -2; q <= 2; q++) {
          const jb = ib + Math.round((q * Lh) / 2.5)
          if (jb < 0 || jb >= N) continue
          let mn = Infinity
          for (let k = ia - hw + 2; k <= ia + hw - 2; k++) mn = Math.min(mn, amostra[k * N + jb])
          const fora = Math.max(amostra[Math.max(0, ia - hw - 2) * N + jb], amostra[Math.min(N - 1, ia + hw + 2) * N + jb])
          if (mn > fora) bons++
        }
        if (bons < 3) continue
        const a = ia - R, b = ib - R
        cand.push({ c: { x: cx + a * n.x + b * u.x, y: cy + a * n.y + b * u.y }, u, L, W, escore: v })
      }
    }
  }
  // supressão: a mesma faixa de osso (perto na largura e sobreposta no comprimento) fica com a melhor
  cand.sort((p, q) => q.escore - p.escore)
  const fica: Barra[] = []
  for (const b of cand) {
    const rep = fica.some((f) => {
      const d = { x: b.c.x - f.c.x, y: b.c.y - f.c.y }
      const perp = Math.abs(d.x * f.u.y - d.y * f.u.x), ao = Math.abs(d.x * f.u.x + d.y * f.u.y)
      return perp < Math.max(1.5 * s, 0.5 * Math.max(f.W, b.W)) && ao < 0.9 * L
    })
    if (!rep) fica.push(b)
    if (fica.length >= 80) break
  }
  return fica
}

/* ---------------------------------------------------------------- análise de um lado */

export interface AnaliseHalux {
  espelho: boolean
  escore: number
  s: number
  barras: Barra[]
  /** as barras dos raios 1 a 5 (metatarsos) e da falange proximal do hálux */
  raios: (Barra | null)[]
  falange: Barra | null
  curtas: Barra[]
  eixos: Record<string, Eixo | null>
  conf: Record<string, number>
  motivo: Record<string, string>
}

const ang = (a: Vec, b: Vec) => Math.atan2(b.x - a.x, -(b.y - a.y)) // 0 = para cima; positivo = para a direita
const graus = (r: number) => (r * 180) / Math.PI
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const angU = (u: Vec) => Math.atan2(u.x, -u.y)

/** O grupo dos metatarsos: barras longas lado a lado, quase paralelas, na mesma altura. */
function grupoMetatarsos(bs: Barra[], s: number) {
  let melhor: { g: Barra[]; escore: number } = { g: [], escore: 0 }
  for (const ancora of bs) {
    const n = { x: -ancora.u.y, y: ancora.u.x }
    const viz = bs.filter((b) => {
      const d = { x: b.c.x - ancora.c.x, y: b.c.y - ancora.c.y }
      return Math.abs(d.x * ancora.u.x + d.y * ancora.u.y) < 0.75 * ancora.L && Math.abs(angU(b.u) - angU(ancora.u)) < 0.5
    }).map((b) => ({ b, t: (b.c.x - ancora.c.x) * n.x + (b.c.y - ancora.c.y) * n.y })).sort((p, q) => p.t - q.t)
    // espaçamento mínimo entre raios vizinhos: no mesmo raio só fica a barra mais forte
    const sel: { b: Barra; t: number }[] = []
    for (const v of viz) {
      const ult = sel[sel.length - 1]
      if (ult && v.t - ult.t < Math.max(2.2 * s, 0.55 * (v.b.W + ult.b.W))) { if (v.b.escore > ult.b.escore) sel[sel.length - 1] = v; continue }
      sel.push(v)
    }
    // corta onde o espaço entre vizinhos é grande demais (outro osso fora da fileira)
    let ini = 0, fim = sel.length - 1
    const ia = sel.findIndex((v) => v.b === ancora)
    if (ia < 0) continue
    const longe = (p: { b: Barra; t: number }, q: { b: Barra; t: number }) => q.t - p.t - (p.b.W + q.b.W) / 2 > 11 * s
    for (let i = ia; i > 0; i--) if (longe(sel[i - 1], sel[i])) { ini = i; break }
    for (let i = ia; i < sel.length - 1; i++) if (longe(sel[i], sel[i + 1])) { fim = i; break }
    let g = sel.slice(ini, fim + 1).map((v) => v.b)
    // no máximo 5: fica a janela de 5 de maior soma
    if (g.length > 5) {
      let mi = 0, ms = -Infinity
      for (let i = 0; i + 5 <= g.length; i++) { const sm = g.slice(i, i + 5).reduce((a, b) => a + b.escore, 0); if (sm > ms) { ms = sm; mi = i } }
      g = g.slice(mi, mi + 5)
    }
    const esc = g.reduce((a, b) => a + b.escore, 0) * (g.length >= 3 ? 1 : 0.3)
    if (esc > melhor.escore) melhor = { g, escore: esc }
  }
  return melhor
}

function analisar(I: Float32Array, w: number, h: number, s: number, ruido: number, espelho: boolean, bsLongas: Barra[], bsCurtas: Barra[]): AnaliseHalux {
  const out: AnaliseHalux = { espelho, escore: 0, s, barras: bsLongas, raios: [null, null, null, null, null], falange: null, curtas: bsCurtas, eixos: {}, conf: {}, motivo: {} }
  const grupo = grupoMetatarsos(bsLongas, s).g
  if (grupo.length < 2) return out
  // medial = esquerda (a imagem já vem espelhada quando o hálux está à direita)
  grupo.sort((p, q) => p.c.x - q.c.x)
  // no hálux valgo grave o 1º metatarso abre muito (IMA alto) e fica longe da fileira: procura, do lado medial, uma
  // diáfise mais larga que a do raio vizinho, que diverge para medial e cuja base converge para a base do vizinho
  if (!(grupo.length >= 2 && grupo[0].W >= 1.3 * grupo[1].W)) {
    const g0 = grupo[0], n0 = { x: -g0.u.y, y: g0.u.x }
    let m1: Barra | null = null
    for (const b of bsLongas) {
      if (grupo.includes(b) || b.c.x >= g0.c.x || b.W < 1.2 * g0.W) continue
      const dv = graus(angU(b.u) - angU(g0.u))
      if (dv > -3 || dv < -40) continue
      const d = { x: b.c.x - g0.c.x, y: b.c.y - g0.c.y }
      if (Math.hypot(d.x, d.y) > 30 * s) continue
      // a base do candidato (prolongada para proximal) chega perto da reta do vizinho
      const base = { x: b.c.x - b.u.x * (b.L / 2 + 8 * s), y: b.c.y - b.u.y * (b.L / 2 + 8 * s) }
      const dist = Math.abs((base.x - g0.c.x) * n0.x + (base.y - g0.c.y) * n0.y)
      if (dist > 1.2 * (b.W + g0.W)) continue
      if (!m1 || b.escore > m1.escore) m1 = b
    }
    if (m1) { grupo.unshift(m1); if (grupo.length > 5) grupo.pop() }
  }
  grupo.forEach((b, k) => { out.raios[k] = b })
  // a busca das bordas vai até a largura da barra (e a largura esperada vem dela)
  const eixoDe = (b: Barra) => eixoPelasCorticais(I, w, h, b.c, b.u, b.L, 12 * s, b.W, 1.3, ruido)
  const e1 = eixoDe(grupo[0]), e2 = eixoDe(grupo[1])
  out.eixos.m1 = e1; out.eixos.m2 = e2
  if (grupo.length === 5) { out.eixos.m4 = eixoDe(grupo[3]); out.eixos.m5 = eixoDe(grupo[4]) }
  const eN = grupo.length >= 3 ? eixoDe(grupo[grupo.length - 1]) : null
  // a falange proximal do hálux: barra curta além da cabeça do 1º, desviada para lateral ou não
  if (e1) {
    const u1 = { x: e1.B.x - e1.A.x, y: e1.B.y - e1.A.y }, L1 = Math.hypot(u1.x, u1.y)
    const uu = { x: u1.x / L1, y: u1.y / L1 }, nn = { x: -uu.y, y: uu.x }
    let mf: Barra | null = null, me = -Infinity
    const W1 = Math.max(e1.largura, grupo[0].W * 0.8)
    for (const b of bsCurtas) {
      const d = { x: b.c.x - e1.B.x, y: b.c.y - e1.B.y }
      const ao = d.x * uu.x + d.y * uu.y, la = d.x * nn.x + d.y * nn.y
      const dv = graus(angU(b.u) - angU(uu))
      // além da cabeça do 1º (a diáfise acaba em B; a cabeça tem mais ou menos a largura do osso)
      if (ao < Math.max(6 * s, 0.9 * W1 + 2 * s) || ao > 32 * s || la < -6 * s || la > 16 * s || dv < -25 || dv > 60) continue
      // a falange gira em torno da cabeça: o centro dela fica ao lado da reta que sai da cabeça com o ângulo dela
      const laPrev = (ao - 0.9 * W1 - s) * Math.tan((dv * Math.PI) / 180)
      const geo = Math.exp(-(((la - laPrev) / (4 * s)) ** 2) / 2)
      const rl = b.W / W1, larg = rl > 0.55 && rl < 1.3 ? 1 : 0.4
      const e = b.escore * geo * larg
      if (e > me) { me = e; mf = b }
    }
    if (mf) {
      out.falange = mf
      out.eixos.f1 = eixoPelasCorticais(I, w, h, mf.c, mf.u, mf.L, 3 * s, mf.W, 1.45, ruido)
    }
  }
  const confEixo = (e: Eixo | null | undefined, lmin: number) => {
    if (!e) return 0
    const L = Math.hypot(e.B.x - e.A.x, e.B.y - e.A.y)
    return clamp01((e.validos - 0.35) / 0.5) * clamp01((e.contraste - 2) / 4) * clamp01(1.6 - e.res / Math.max(0.3, e.largura * 0.04)) * clamp01(L / lmin)
  }
  out.conf.m1 = confEixo(e1, 5 * s); out.conf.m2 = confEixo(e2, 5 * s); out.conf.f1 = confEixo(out.eixos.f1, 2.5 * s)
  out.conf.m4 = confEixo(out.eixos.m4, 5 * s); out.conf.m5 = confEixo(out.eixos.m5, 5 * s)
  if (e1 && e2) {
    const r = e1.largura / Math.max(1, e2.largura), rN = eN ? e1.largura / Math.max(1, eN.largura) : r
    out.motivo.lado = `1º/2º largura ${r.toFixed(2)}, 1º/último ${rN.toFixed(2)}`
    const fLado = clamp01((Math.min(r, rN) - 1.05) / 0.3)
    out.conf.m1 *= 0.4 + 0.6 * fLado; out.conf.m2 *= 0.4 + 0.6 * fLado
    const ima = graus(ang(e2.A, e2.B) - ang(e1.A, e1.B))
    out.motivo.ima = `IMA ${ima.toFixed(1)}`
    if (ima < -6 || ima > 30) { out.conf.m1 *= 0.4; out.conf.m2 *= 0.4 }
    if (out.eixos.f1) {
      const f = out.eixos.f1, hva = graus(ang(f.A, f.B) - ang(e1.A, e1.B))
      out.motivo.hva = `HVA ${hva.toFixed(1)}`
      if (hva < -20 || hva > 70) out.conf.f1 *= 0.3
    }
    out.escore = (0.5 + Math.min(r, rN)) * (1 + out.conf.m1 + out.conf.m2 + out.conf.f1) * grupo.length
  }
  return out
}

/* ---------------------------------------------------------------- entrada */

export interface ResultadoHalux extends ResultadoMotor { analise?: AnaliseHalux; k: number; realce?: { w: number; h: number; D: Float32Array } }


export function detectarHalux(im: Cinza, opcoes: { diagnostico?: boolean } = {}): ResultadoHalux {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now()
  // escala de trabalho pela largura do pé (não pelo maior lado): numa imagem alta e estreita, o antepé não some
  const g0 = reduzir(im, 360), F0 = larguraDoPe(normalizar(g0.d), g0.w, g0.h).F
  const lado = Math.max(360, Math.min(LADO_MAX, Math.round((360 * PE_ALVO) / Math.max(20, F0))))
  const g = reduzir(im, lado), k = g.w / im.w, { w, h } = g
  const I0 = normalizar(g.d)
  const { pe, F } = larguraDoPe(I0, w, h)
  const s = Math.max(1.5, F / 40)
  const I = desfocar(I0, w, h, Math.max(0.6, s * 0.25))
  // ruído do perfil (a mediana do módulo da derivada fina dentro do pé) e o limiar das barras (quantil 60%)
  const ders: number[] = []
  for (let y = 2; y < h - 2; y += 3) for (let x = 2; x < w - 2; x += 3) if (pe[y * w + x]) ders.push(Math.abs(I[y * w + x + 1] - I[y * w + x - 1]) / 2)
  const ruido = Math.max(1e-4, quantil(ders, 0.5)), limB = quantil(ders, 0.6)
  // larguras de diáfise testadas: do 5º metatarso fino ao 1º largo num antepé ampliado
  const Ws = [2.5, 3.2, 4, 5, 6.2, 7.6, 9.4, 11.5, 14].map((q) => q * s)
  const longas = barras(I, w, h, 10 * s, Ws, s, pe, limB), curtas = barras(I, w, h, 5 * s, Ws, s, pe, limB)
  // as duas hipóteses de lado (hálux à esquerda ou à direita da imagem); a análise sempre põe o medial à esquerda
  const espB = (b: Barra): Barra => ({ ...b, c: { x: w - 1 - b.c.x, y: b.c.y }, u: { x: -b.u.x, y: b.u.y } })
  const a = analisar(I, w, h, s, ruido, false, longas, curtas)
  const b = analisar(espelharX(I, w, h), w, h, s, ruido, true, longas.map(espB), curtas.map(espB))
  const melhor = b.escore > a.escore ? b : a, outro = melhor === a ? b : a
  // lado duvidoso (as duas hipóteses quase empatam): tudo cai de confiança
  const duvida = melhor.escore > 0 && outro.escore > 0.7 * melhor.escore
  if (duvida) for (const o of Object.keys(melhor.conf)) melhor.conf[o] *= 0.55
  const volta = (p: Vec): Vec => ({ x: (melhor.espelho ? w - 1 - p.x : p.x) / k, y: p.y / k })
  const marcos: MarcoSugerido[] = []
  const por = (osso: string, idA: string, idB: string, txt: string) => {
    const e = melhor.eixos[osso], c = melhor.conf[osso] ?? 0
    const mot = e ? `${txt}: bordas nítidas em ${Math.round(e.validos * 100)}% dos cortes, largura ${(e.largura / k).toFixed(0)} px` : `${txt}: não achei as duas corticais`
    marcos.push({ id: idA, p: e && c > 0 ? volta(e.A) : null, confianca: e ? c : 0, motivo: mot })
    marcos.push({ id: idB, p: e && c > 0 ? volta(e.B) : null, confianca: e ? c : 0, motivo: mot })
  }
  por('m1', 'm1A', 'm1B', 'eixo do 1º metatarso pelo meio das corticais')
  por('f1', 'f1A', 'f1B', 'eixo da falange proximal pelo meio das corticais')
  por('m2', 'm2A', 'm2B', 'eixo do 2º metatarso pelo meio das corticais')
  por('m4', 'm4A', 'm4B', 'eixo do 4º metatarso pelo meio das corticais')
  por('m5', 'm5A', 'm5B', 'eixo do 5º metatarso pelo meio das corticais')
  const avisos: string[] = []
  if (duvida) avisos.push('Não tive certeza de que lado está o hálux: confira se o 1º metatarso sugerido é mesmo o do hálux.')
  if (melhor.escore <= 0) avisos.push('Não reconheci a fileira dos metatarsos (o motor do hálux supõe o pé AP com os dedos para cima).')
  const ms = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0
  return { marcos, avisos, ms, k, ...(opcoes.diagnostico ? { analise: melhor, realce: { w, h, D: I } } : {}) }
}
