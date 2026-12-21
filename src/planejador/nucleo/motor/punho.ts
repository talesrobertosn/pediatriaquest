/**
 * Medir sozinho no PUNHO (rádio distal, PA e perfil): detector CLÁSSICO com abstenção (16/12/2026, pedido do Tales:
 * "medir sozinho em todos os raio x, principalmente do punho"). Avaliação em docs/planejador/IA-AVALIACAO.md, seção
 * "Punho: medir sozinho".
 *
 * Por que clássico: não achamos rede pronta com pesos para marcos do punho em radiografia simples (busca no GitHub,
 * Hugging Face e artigos, listada no documento). O motor por atlas, com um caso modelo só no app, errava o perfil
 * (bordas a ~15 vezes a incerteza de quem marcou) e acertava pouco na PA.
 *
 * Como funciona (puro, sem DOM: roda no WebWorker e nos testes):
 *   1. Direção do antebraço pelo histograma das bordas (as corticais e a pele são retas longas paralelas ao eixo);
 *      a mão fica na ponta com mais bordas transversais (carpo).
 *   2. Imagem retificada (eixo na vertical, mão em cima) e, nas linhas da diáfise, a faixa do osso (par de bordas
 *      de subida e descida com o miolo claro). Reta robusta dos centros = eixo; a largura mediana = escala.
 *   3. No referencial do eixo (unidade = largura da diáfise), o nível da articulação pelo perfil ao longo do eixo e
 *      os marcos pelos modelos médios aprendidos nas radiografias de referência (punhoModelos.ts: só números, sem
 *      imagem), refinados por correlação local.
 *   4. Confiança pela concordância (reta, largura, nível, lado volar) e abstenção quando algo não fecha.
 */
import type { Vec } from '../geometria'
import type { Cinza } from './cinza'

/** Referencial do antebraço: origem, direção distal (para a mão) e a perpendicular. Em px da imagem recebida. */
export interface Quadro { o: Vec; u: Vec; v: Vec }

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))

/** Valor bilinear com borda (fora: o valor da borda mais próxima). */
export function amostrarB(im: Cinza, x: number, y: number): number {
  x = clamp(x, 0, im.w - 1.001); y = clamp(y, 0, im.h - 1.001)
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, w = im.w, d = im.d
  const a = d[y0 * w + x0], b = d[y0 * w + x0 + 1], c = d[(y0 + 1) * w + x0], e = d[(y0 + 1) * w + x0 + 1]
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + e) * fx * fy
}

/** Redução por média de área até o maior lado caber em `lado`. Devolve a imagem e o fator (px novo = px × f). */
export function reduzirPara(im: Cinza, lado: number): { im: Cinza; f: number } {
  const f = Math.min(1, lado / Math.max(im.w, im.h))
  if (f >= 1) return { im, f: 1 }
  const w = Math.max(1, Math.round(im.w * f)), h = Math.max(1, Math.round(im.h * f)), d = new Float32Array(w * h)
  const fx = im.w / w, fy = im.h / h
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0
    for (let yy = Math.floor(y * fy); yy < Math.min(im.h, Math.ceil((y + 1) * fy)); yy++) for (let xx = Math.floor(x * fx); xx < Math.min(im.w, Math.ceil((x + 1) * fx)); xx++) { s += im.d[yy * im.w + xx]; n++ }
    d[y * w + x] = n ? s / n : 0
  }
  return { im: { w, h, d }, f: w / im.w }
}

/** Parte útil: tira as bordas pretas (e brancas) lisas que tocam a borda da imagem. */
export function mascaraPunho(im: Cinza): Uint8Array {
  const { w, h, d } = im, m = new Uint8Array(w * h).fill(1)
  const ord = Float32Array.from(d).sort(), lo = ord[Math.floor(0.01 * ord.length)] + 0.03, hi = ord[Math.floor(0.999 * ord.length)] - 0.005
  const fora = (i: number) => d[i] <= lo || d[i] >= Math.max(hi, 0.985)
  const pilha: number[] = []
  for (let x = 0; x < w; x++) pilha.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) pilha.push(y * w, y * w + w - 1)
  while (pilha.length) {
    const i = pilha.pop()!
    if (!m[i] || !fora(i)) continue
    m[i] = 0
    const x = i % w, y = (i - x) / w
    if (x > 0) pilha.push(i - 1); if (x < w - 1) pilha.push(i + 1); if (y > 0) pilha.push(i - w); if (y < h - 1) pilha.push(i + w)
  }
  return m
}

/**
 * Direção do antebraço: o histograma da orientação do gradiente (peso = módulo, longe da borda da parte útil) tem o
 * pico na normal das corticais e da pele. Devolve o ângulo do EIXO (rad, sem sentido) e a nitidez do pico (0 a 1).
 */
export function direcaoDoEixo(im: Cinza, m: Uint8Array): { ang: number; nitidez: number } {
  const { w, h, d } = im, N = 90, hist = new Float64Array(N)
  const longe = (x: number, y: number) => { for (let k = -3; k <= 3; k += 3) for (let j = -3; j <= 3; j += 3) { const xx = x + k, yy = y + j; if (xx < 0 || yy < 0 || xx >= w || yy >= h || !m[yy * w + xx]) return false } return true }
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    if (!longe(x, y)) continue
    const i = y * w + x
    const gx = d[i - w + 1] + 2 * d[i + 1] + d[i + w + 1] - d[i - w - 1] - 2 * d[i - 1] - d[i + w - 1]
    const gy = d[i + w - 1] + 2 * d[i + w] + d[i + w + 1] - d[i - w - 1] - 2 * d[i - w] - d[i - w + 1]
    const g = Math.hypot(gx, gy)
    if (g < 0.02) continue
    let a = Math.atan2(gy, gx); if (a < 0) a += Math.PI; if (a >= Math.PI) a -= Math.PI
    const b = Math.floor((a / Math.PI) * N) % N
    hist[b] += g
  }
  // suaviza (circular) e acha o pico
  const s = new Float64Array(N)
  for (let b = 0; b < N; b++) for (let k = -3; k <= 3; k++) s[b] += hist[(b + k + N) % N] * (4 - Math.abs(k))
  let bm = 0
  for (let b = 1; b < N; b++) if (s[b] > s[bm]) bm = b
  // refino parabólico
  const y0 = s[(bm - 1 + N) % N], y1 = s[bm], y2 = s[(bm + 1) % N], dd = (y0 - y2) / (2 * (y0 - 2 * y1 + y2) || 1)
  const angNormal = ((bm + 0.5 + clamp(dd, -0.5, 0.5)) / N) * Math.PI
  const media = s.reduce((t, x) => t + x, 0) / N
  return { ang: angNormal + Math.PI / 2, nitidez: clamp(1 - media / (s[bm] || 1), 0, 1) }
}

/** Imagem retificada: linha 0 = ponta distal (mão), coluna central = eixo. `passo` = px da imagem por px retificado. */
export interface Retificada { im: Cinza; q: Quadro; passo: number; /** px retificado → px da imagem */ paraImagem: (i: number, j: number) => Vec; deImagem: (p: Vec) => { i: number; j: number } }

export function retificar(im: Cinza, q: Quadro, meiaLargura: number, comprimento: number, passo: number): Retificada {
  const W = Math.max(8, Math.round((2 * meiaLargura) / passo)), H = Math.max(8, Math.round(comprimento / passo))
  const d = new Float32Array(W * H)
  // centro da coluna W/2; linha 0 = o + u·(comprimento/2)
  const paraImagem = (i: number, j: number): Vec => {
    const a = (H / 2 - j) * passo, b = (i - W / 2) * passo
    return { x: q.o.x + q.u.x * a + q.v.x * b, y: q.o.y + q.u.y * a + q.v.y * b }
  }
  const deImagem = (p: Vec) => {
    const dx = p.x - q.o.x, dy = p.y - q.o.y
    return { i: (dx * q.v.x + dy * q.v.y) / passo + W / 2, j: H / 2 - (dx * q.u.x + dy * q.u.y) / passo }
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const p = paraImagem(i, j); d[j * W + i] = p.x < 0 || p.y < 0 || p.x > im.w - 1 || p.y > im.h - 1 ? NaN : amostrarB(im, p.x, p.y) }
  return { im: { w: W, h: H, d }, q, passo, paraImagem, deImagem }
}

/** Média das linhas j−r..j+r da retificada (NaN fora), suavizada em i. */
export function perfilLinha(R: Cinza, j: number, r = 2, sigma = 1.2): Float32Array {
  const { w, h, d } = R, p = new Float32Array(w), n = new Float32Array(w)
  for (let jj = Math.max(0, j - r); jj <= Math.min(h - 1, j + r); jj++) for (let i = 0; i < w; i++) { const v = d[jj * w + i]; if (!Number.isNaN(v)) { p[i] += v; n[i]++ } }
  for (let i = 0; i < w; i++) p[i] = n[i] ? p[i] / n[i] : NaN
  if (sigma <= 0) return p
  const k = Math.ceil(2.5 * sigma), out = new Float32Array(w)
  for (let i = 0; i < w; i++) {
    let s = 0, t = 0
    for (let q = -k; q <= k; q++) { const v = p[i + q]; if (i + q < 0 || i + q >= w || Number.isNaN(v)) continue; const g = Math.exp(-(q * q) / (2 * sigma * sigma)); s += v * g; t += g }
    out[i] = t ? s / t : NaN
  }
  return out
}

/** Faixa de osso numa linha: bordas de subida (esquerda) e descida (direita), centro, largura e nota. */
export interface Faixa { l: number; r: number; c: number; w: number; nota: number }

/**
 * As melhores faixas claras de uma linha (até `n`, sem sobrepor), com largura entre `wMin` e `wMax` px.
 * Nota = subida na borda esquerda + descida na direita + (miolo − fora), tudo no desvio da linha.
 */
export function faixasDaLinha(p: Float32Array, wMin: number, wMax: number, n = 1, sobrepor = false): Faixa[] {
  const w = p.length, g = new Float32Array(w)
  for (let i = 1; i < w - 1; i++) g[i] = Number.isNaN(p[i - 1]) || Number.isNaN(p[i + 1]) ? 0 : (p[i + 1] - p[i - 1]) / 2
  const val = Array.from(p).filter((v) => !Number.isNaN(v))
  if (val.length < wMin * 2) return []
  const mu = val.reduce((a, b) => a + b, 0) / val.length, sd = Math.sqrt(val.reduce((a, b) => a + (b - mu) ** 2, 0) / val.length) || 1
  // prefixos para a média do miolo
  const S = new Float64Array(w + 1), C = new Float64Array(w + 1)
  for (let i = 0; i < w; i++) { const ok = !Number.isNaN(p[i]); S[i + 1] = S[i] + (ok ? p[i] : 0); C[i + 1] = C[i] + (ok ? 1 : 0) }
  const media = (a: number, b: number) => { a = clamp(Math.round(a), 0, w); b = clamp(Math.round(b), 0, w); const c = C[b] - C[a]; return c ? (S[b] - S[a]) / c : NaN }
  // picos de subida e descida
  const sobe: number[] = [], desce: number[] = []
  for (let i = 2; i < w - 2; i++) {
    if (g[i] > 0 && g[i] >= g[i - 1] && g[i] >= g[i + 1]) sobe.push(i)
    if (g[i] < 0 && g[i] <= g[i - 1] && g[i] <= g[i + 1]) desce.push(i)
  }
  const cands: Faixa[] = []
  for (const l of sobe) for (const r of desce) {
    const L = r - l
    if (L < wMin || L > wMax) continue
    const dentro = media(l + 0.15 * L, r - 0.15 * L), fora = Math.max(media(l - 0.35 * L, l - 1), media(r + 1, r + 0.35 * L))
    if (Number.isNaN(dentro)) continue
    const contraste = Number.isNaN(fora) ? 0 : (dentro - fora) / sd
    const nota = (g[l] - g[r]) / sd * 4 + contraste
    cands.push({ l, r, c: (l + r) / 2, w: L, nota })
  }
  cands.sort((a, b) => b.nota - a.nota)
  const out: Faixa[] = []
  for (const c of cands) { if (out.length >= n) break; if (sobrepor || out.every((o) => c.r < o.l || c.l > o.r)) out.push(c) }
  return out
}

/** Reta i = a + b·j por RANSAC + mínimos quadrados nos inliers. */
export function retaRobusta(pts: { i: number; j: number; peso?: number }[], tol: number): { a: number; b: number; inl: number[]; frac: number } | null {
  if (pts.length < 4) return null
  let melhor: number[] = []
  const n = pts.length
  for (let t = 0; t < Math.min(300, n * n); t++) {
    const p = pts[(t * 7919) % n], q = pts[(t * 104729 + 13) % n]
    if (Math.abs(p.j - q.j) < 3) continue
    const b = (q.i - p.i) / (q.j - p.j), a = p.i - b * p.j
    const inl: number[] = []
    for (let k = 0; k < n; k++) if (Math.abs(pts[k].i - (a + b * pts[k].j)) <= tol) inl.push(k)
    if (inl.length > melhor.length) melhor = inl
  }
  if (melhor.length < 4) return null
  let sw = 0, sj = 0, si = 0, sjj = 0, sji = 0
  for (const k of melhor) { const w = pts[k].peso ?? 1, { i, j } = pts[k]; sw += w; sj += w * j; si += w * i; sjj += w * j * j; sji += w * j * i }
  const den = sw * sjj - sj * sj
  const b = den ? (sw * sji - sj * si) / den : 0, a = (si - b * sj) / sw
  return { a, b, inl: melhor, frac: melhor.length / n }
}

const rot90 = (u: Vec): Vec => ({ x: -u.y, y: u.x })

/** Faixa de linhas válidas (com ao menos 30% de pixels dentro da imagem e da parte útil). */
function linhasValidas(R: Cinza): [number, number] {
  const cont = new Array<number>(R.h).fill(0)
  for (let j = 0; j < R.h; j++) for (let i = 0; i < R.w; i++) if (!Number.isNaN(R.d[j * R.w + i])) cont[j]++
  const lim = 0.5 * Math.max(...cont)
  let j0 = -1, j1 = -1
  for (let j = 0; j < R.h; j++) if (cont[j] >= lim && cont[j] > 8) { if (j0 < 0) j0 = j; j1 = j }
  return [Math.max(0, j0), Math.max(0, j1)]
}

/** Energia das bordas transversais (gradiente ao longo do eixo) numa faixa de linhas. */
function energiaTransversal(R: Cinza, ja: number, jb: number): number {
  let s = 0, n = 0
  for (let j = Math.max(1, Math.round(ja)); j < Math.min(R.h - 1, Math.round(jb)); j++) for (let i = 0; i < R.w; i++) {
    const a = R.d[(j - 1) * R.w + i], b = R.d[(j + 1) * R.w + i]
    if (Number.isNaN(a) || Number.isNaN(b)) continue
    s += Math.abs(b - a); n++
  }
  return n ? s / n : 0
}

/** Mascara a imagem (NaN fora da parte útil) para retificar. */
function comMascara(im: Cinza, m: Uint8Array): Cinza {
  const d = new Float32Array(im.d.length)
  for (let i = 0; i < d.length; i++) d[i] = m[i] ? im.d[i] : NaN
  return { w: im.w, h: im.h, d }
}

/** Valor bilinear que respeita NaN (algum vizinho NaN → NaN). */
function amostrarN(im: Cinza, x: number, y: number): number {
  if (x < 0 || y < 0 || x > im.w - 1 || y > im.h - 1) return NaN
  return amostrarB(im, x, y)
}

export function retificarN(im: Cinza, q: Quadro, meiaLargura: number, comprimento: number, passo: number): Retificada {
  const r = retificar({ w: 1, h: 1, d: new Float32Array(1) }, q, meiaLargura, comprimento, passo)
  const { w: W, h: H } = r.im, d = new Float32Array(W * H)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const p = r.paraImagem(i, j); d[j * W + i] = amostrarN(im, p.x, p.y) }
  return { ...r, im: { w: W, h: H, d } }
}

/** Diáfise achada: reta do centro (i = a + b·j na retificada), largura e as faixas por linha. */
export interface Diafise { a: number; b: number; largura: number; frac: number; linhas: { j: number; f: Faixa }[] }

export function acharDiafise(R: Cinza, ja: number, jb: number, wMin: number, wMax: number, K = 6, evitar?: Diafise): Diafise | null {
  // candidatos por linha e caminho de menor custo (Viterbi): a faixa muda pouco de uma linha para a outra
  const linhasC: { j: number; fs: Faixa[] }[] = []
  for (let j = Math.round(ja); j <= Math.round(jb); j += 2) {
    let fs = faixasDaLinha(perfilLinha(R, j, 2), wMin, wMax, evitar ? 3 * K : K, true)
    if (evitar) { const ce = evitar.a + evitar.b * j, me = evitar.largura / 2; fs = fs.filter((f) => f.r < ce - 0.6 * me || f.l > ce + 0.6 * me).slice(0, K) }
    if (fs.length) linhasC.push({ j, fs })
  }
  if (linhasC.length < 6) return null
  const tol0 = Math.max(2, wMin * 0.35)
  const v = viterbiFaixas(linhasC, wMin, tol0)
  if (v && Math.abs(v.b) <= 0.15) return v
  // RANSAC sobre todos os candidatos: reta do centro quase paralela ao eixo inicial (|b| ≤ 0,15) e largura parecida;
  // nota = soma das notas (um candidato por linha)
  const todos = linhasC.flatMap((ln) => ln.fs.map((f) => ({ j: ln.j, f })))
  const tol = Math.max(2, wMin * 0.35)
  let melhor: { a: number; b: number; w: number; nota: number } | null = null
  const avaliar = (a0: number, b0: number, w0: number) => {
    let nota = 0
    for (const ln of linhasC) {
      let m = 0
      for (const f of ln.fs) if (Math.abs(f.c - (a0 + b0 * ln.j)) <= tol && Math.abs(f.w - w0) <= 0.25 * w0 && f.nota > m) m = f.nota
      nota += m
    }
    return nota
  }
  const N = todos.length
  for (let t = 0; t < 1500; t++) {
    const p = todos[(t * 7919 + 3) % N], q = todos[(t * 104729 + 17) % N]
    if (Math.abs(p.j - q.j) < 8 || Math.abs(p.f.w - q.f.w) > 0.25 * Math.max(p.f.w, q.f.w)) continue
    const b0 = (q.f.c - p.f.c) / (q.j - p.j)
    if (Math.abs(b0) > 0.15) continue
    const a0 = p.f.c - b0 * p.j, w0 = (p.f.w + q.f.w) / 2, nota = avaliar(a0, b0, w0)
    if (!melhor || nota > melhor.nota) melhor = { a: a0, b: b0, w: w0, nota }
  }
  if (!melhor) return null
  const pts: { i: number; j: number; f: Faixa }[] = []
  for (const ln of linhasC) {
    let best: Faixa | null = null
    for (const f of ln.fs) if (Math.abs(f.c - (melhor.a + melhor.b * ln.j)) <= tol && Math.abs(f.w - melhor.w) <= 0.25 * melhor.w && (!best || f.nota > best.nota)) best = f
    if (best) pts.push({ i: best.c, j: ln.j, f: best })
  }
  const ln = retaRobusta(pts, tol)
  if (!ln) return null
  const linhas = ln.inl.map((q) => ({ j: pts[q].j, f: pts[q].f }))
  const ws = linhas.map((x) => x.f.w).sort((a, b) => a - b)
  return { a: ln.a, b: ln.b, largura: ws[ws.length >> 1], frac: linhas.length / linhasC.length, linhas }
}

/** Caminho de menor custo pelas linhas (a faixa muda pouco de uma linha para a outra) e a reta robusta dos centros. */
function viterbiFaixas(linhasC: { j: number; fs: Faixa[] }[], esc: number, tol: number): Diafise | null {
  const custo: number[][] = [], de: number[][] = []
  linhasC.forEach((ln, t) => {
    custo.push(ln.fs.map(() => Infinity)); de.push(ln.fs.map(() => -1))
    ln.fs.forEach((f, k) => {
      if (t === 0) { custo[t][k] = -f.nota; return }
      linhasC[t - 1].fs.forEach((g, m) => {
        const c = custo[t - 1][m] - f.nota + 2.5 * (Math.abs(f.c - g.c) + Math.abs(f.w - g.w)) / esc
        if (c < custo[t][k]) { custo[t][k] = c; de[t][k] = m }
      })
    })
  })
  const ult = custo[custo.length - 1]
  let k = ult.indexOf(Math.min(...ult))
  const pts: { i: number; j: number; f: Faixa }[] = []
  for (let t = linhasC.length - 1; t >= 0 && k >= 0; t--) { const f = linhasC[t].fs[k]; pts.push({ i: f.c, j: linhasC[t].j, f }); k = de[t][k] }
  const ln = retaRobusta(pts, tol)
  if (!ln) return null
  const linhas = ln.inl.map((q) => ({ j: pts[q].j, f: pts[q].f }))
  const ws = linhas.map((x) => x.f.w).sort((a, b) => a - b)
  return { a: ln.a, b: ln.b, largura: ws[ws.length >> 1], frac: ln.frac, linhas }
}

/** O antebraço na imagem: quadro inicial (direção pelas bordas, mão para cima) e a retificada dele. */
export function quadroInicial(im: Cinza): { q: Quadro; R: Retificada; ja: number; jb: number; nitidez: number; maoClara: number } {
  const m = mascaraPunho(im), imN = comMascara(im, m)
  const { ang, nitidez } = direcaoDoEixo(im, m)
  let sx = 0, sy = 0, n = 0
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (m[y * im.w + x]) { sx += x; sy += y; n++ }
  const o = { x: n ? sx / n : im.w / 2, y: n ? sy / n : im.h / 2 }
  const diag = Math.hypot(im.w, im.h)
  let u = { x: Math.cos(ang), y: Math.sin(ang) }
  if (u.y > 0) u = { x: -u.x, y: -u.y } // primeiro palpite: mão para cima
  let q: Quadro = { o, u, v: rot90(u) }
  let R = retificarN(imN, q, diag / 2, diag, 1)
  let [ja, jb] = linhasValidas(R.im)
  const L = jb - ja
  const eTopo = energiaTransversal(R.im, ja, ja + 0.3 * L), eBase = energiaTransversal(R.im, jb - 0.3 * L, jb)
  if (eBase > eTopo) { u = { x: -u.x, y: -u.y }; q = { o, u, v: rot90(u) }; R = retificarN(imN, q, diag / 2, diag, 1); [ja, jb] = linhasValidas(R.im) }
  return { q, R, ja, jb, nitidez, maoClara: Math.abs(eTopo - eBase) / Math.max(eTopo, eBase, 1e-6) }
}

// ————————————————————————————————————————————————————————————————————————————————————————————
// Referencial do rádio e modelos aprendidos

/** Referencial do rádio na imagem: `o` sobre o eixo, `u` para distal, `v` perpendicular e `w` = largura da diáfise (px). */
export interface Referencial { o: Vec; u: Vec; v: Vec; w: number; /** fração de linhas da diáfise na reta */ frac: number; /** ponta distal da diáfise achada, em px ao longo de u a partir de o */ tTopo: number; /** PA: o lado (±1 em v) em que fica a outra faixa (a ulna, se esta for o rádio) */ ladoFixo?: number; /** PA: o eixo da outra faixa (a ulna): ponto e direção */ par?: { o: Vec; u: Vec }; /** perfil: as faixas achadas, em px da imagem */ bordas?: { j: number; l: Vec; r: Vec }[] }

/** Lado a lado (PA: o rádio e a ulna) ou uma faixa só (perfil). Devolve 1 referencial no perfil e até 2 na PA (cada faixa como rádio). */
export function referenciais(im: Cinza, vista: 'PA' | 'perfil'): { refs: Referencial[]; maoClara: number } {
  const { R, ja, jb, maoClara } = quadroInicial(im)
  const L = jb - ja
  const conv = (d: Diafise): Referencial => {
    const j1 = Math.min(...d.linhas.map((x) => x.j)), j2 = Math.max(...d.linhas.map((x) => x.j)), jm = (j1 + j2) / 2
    const P = R.paraImagem(d.a + d.b * jm, jm), Q = R.paraImagem(d.a + d.b * (jm - 10), jm - 10)
    const n = Math.hypot(Q.x - P.x, Q.y - P.y) || 1, u = { x: (Q.x - P.x) / n, y: (Q.y - P.y) / n }
    const cos = 1 / Math.sqrt(1 + d.b * d.b)
    const T = R.paraImagem(d.a + d.b * j1, j1), tTopo = (T.x - P.x) * u.x + (T.y - P.y) * u.y
    return { o: P, u, v: rot90(u), w: d.largura * R.passo * cos, frac: d.frac, tTopo, bordas: d.linhas.map(({ j, f }) => ({ j, l: R.paraImagem(f.l, j), r: R.paraImagem(f.r, j) })) }
  }
  const d1 = acharDiafise(R.im, ja + 0.55 * L, jb - 0.04 * L, 0.035 * L, vista === 'PA' ? 0.14 * L : 0.2 * L)
  if (!d1) return { refs: [], maoClara }
  if (vista === 'perfil') return { refs: [conv(d1)], maoClara }
  const d2 = acharDiafise(R.im, ja + 0.55 * L, jb - 0.04 * L, 0.035 * L, 0.14 * L, 6, d1)
  if (!d2) return { refs: [conv(d1)], maoClara }
  const r1 = conv(d1), r2 = conv(d2)
  const lado = (a: Referencial, b: Referencial) => ((b.o.x - a.o.x) * a.v.x + (b.o.y - a.o.y) * a.v.y >= 0 ? 1 : -1)
  return { refs: [{ ...r1, ladoFixo: lado(r1, r2), par: { o: r2.o, u: r2.u } }, { ...r2, ladoFixo: lado(r2, r1), par: { o: r1.o, u: r1.u } }], maoClara }
}

/** Um marco no referencial: posição média (s ao longo de u, r ao longo de v, em larguras), desvio e o molde médio. */
export interface ModeloMarco { id: string; s: number; r: number; ds: number; dr: number; tam: number; n: number; t: number[]; /** moldes de cada radiografia de treino (k vizinhos) */ ex?: Float32Array[] }
export interface ModeloPunho { vista: 'PA' | 'perfil'; versao: string; /** PA: cabecaUlna em relação ao eixo da ulna (r, larguras) */ ulnaR?: number; marcos: ModeloMarco[]; ctx: ModeloMarco; n: number; knn?: number; /** moldes finos (segundo passo do refino) */ finos?: ModeloMarco[]; raioFino?: number }

/** Ponto do referencial (âncora a `t` px ao longo de u, lado `lado` = ±1). */
export const pontoRef = (rf: Referencial, t: number, lado: number, s: number, r: number): Vec =>
  ({ x: rf.o.x + rf.u.x * (t + s * rf.w) + rf.v.x * lado * r * rf.w, y: rf.o.y + rf.u.y * (t + s * rf.w) + rf.v.y * lado * r * rf.w })

/** Molde (n×n, normalizado: média 0, desvio 1) em volta de (s, r); linha 0 = distal; colunas no sentido de lado·v. */
export function amostraMolde(im: Cinza, rf: Referencial, t: number, lado: number, s: number, r: number, tam: number, n: number): Float32Array | null {
  const out = new Float32Array(n * n)
  let soma = 0, q = 0, fora = 0
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
    const ds = (0.5 - (a + 0.5) / n) * tam, dr = ((b + 0.5) / n - 0.5) * tam
    const p = pontoRef(rf, t, lado, s + ds, r + dr)
    if (p.x < 0 || p.y < 0 || p.x > im.w - 1 || p.y > im.h - 1) { if (++fora > 0.35 * n * n) return null }
    const v = amostrarB(im, p.x, p.y)
    out[a * n + b] = v; soma += v; q += v * v
  }
  const N = n * n, mu = soma / N, sd = Math.sqrt(Math.max(1e-8, q / N - mu * mu))
  for (let i = 0; i < N; i++) out[i] = (out[i] - mu) / sd
  return out
}

const correl = (a: ArrayLike<number>, b: ArrayLike<number>) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s / a.length }
/** Semelhança com o modelo do marco: a correlação com o molde médio ou, com vizinhos, a média dos k melhores. */
function semelhanca(x: Float32Array, m: ModeloMarco, k?: number): number {
  if (!k || !m.ex?.length) return correl(x, m.t)
  const cs = m.ex.map((e) => correl(x, e)).sort((a, b) => b - a)
  let s = 0; const q = Math.min(k, cs.length); for (let i = 0; i < q; i++) s += cs[i]
  return s / q
}

/** Coordenadas (s, r) de um ponto no referencial com âncora t e lado. */
export function noRef(rf: Referencial, t: number, lado: number, p: Vec): { s: number; r: number } {
  const dx = p.x - rf.o.x, dy = p.y - rf.o.y
  return { s: ((dx * rf.u.x + dy * rf.u.y) - t) / rf.w, r: (lado * (dx * rf.v.x + dy * rf.v.y)) / rf.w }
}

/** PA: o r (canônico, em larguras) do eixo da outra faixa na altura s. */
export function rDoPar(rf: Referencial, t: number, lado: number, s: number): number | null {
  if (!rf.par) return null
  // ponto do eixo do par cuja projeção em u dá t + s·w
  const alvo = t + s * rf.w, du = rf.par.u.x * rf.u.x + rf.par.u.y * rf.u.y
  if (Math.abs(du) < 0.5) return null
  const t0 = (rf.par.o.x - rf.o.x) * rf.u.x + (rf.par.o.y - rf.o.y) * rf.u.y, k = (alvo - t0) / du
  const p = { x: rf.par.o.x + rf.par.u.x * k, y: rf.par.o.y + rf.par.u.y * k }
  return (lado * ((p.x - rf.o.x) * rf.v.x + (p.y - rf.o.y) * rf.v.y)) / rf.w
}

/** Resultado da busca da âncora: t, lado e nota (correlação média), e a segunda melhor do outro lado. */
export interface Ancora { rf: Referencial; t: number; lado: number; nota: number; notaOutroLado: number; notaOutroT: number }

export const LIM_ANCORA = [0.5, 4]

/** Busca da âncora (nível da articulação) e do lado: o conjunto dos moldes no lugar médio de cada marco. */
export function buscarAncora(im: Cinza, rfs: Referencial[], md: ModeloPunho, lados: number[] = [1, -1]): Ancora | null {
  let melhor: Ancora | null = null
  const porLado = new Map<string, number>()
  const notas: { k: number; t: number; lado: number; nota: number }[] = []
  rfs.forEach((rf, k) => {
    const passo = Math.max(1, rf.w * 0.04)
    // a âncora (nível da articulação) fica logo distal à ponta da diáfise achada: de −0,5 a 4 larguras dela
    // (nas referências: de 0 a 3,2 larguras, mediana 1,5)
    for (let t = rf.tTopo - LIM_ANCORA[0] * rf.w; t <= rf.tTopo + LIM_ANCORA[1] * rf.w; t += passo) for (const lado of rf.ladoFixo ? [rf.ladoFixo] : lados) {
      let s = 0, pw = 0
      for (const m of [md.ctx, ...md.marcos.filter((x) => x.t.length)]) {
        const a = amostraMolde(im, rf, t, lado, m.s, m.r, m.tam, m.n)
        if (!a) { s = NaN; break }
        const peso = m === md.ctx ? 2 : 1
        s += peso * semelhanca(a, m, md.knn); pw += peso
      }
      if (Number.isNaN(s)) continue
      const nota = s / pw
      notas.push({ k, t, lado, nota })
      const ch = `${k}|${lado}`
      porLado.set(ch, Math.max(porLado.get(ch) ?? -1, nota))
      if (!melhor || nota > melhor.nota) melhor = { rf, t, lado, nota, notaOutroLado: -1, notaOutroT: -1 }
    }
  })
  if (!melhor) return null
  const m = melhor as Ancora, k = rfs.indexOf(m.rf)
  m.notaOutroLado = Math.max(-1, ...[...porLado.entries()].filter(([c]) => c !== `${k}|${m.lado}`).map(([, v]) => v))
  // a melhor âncora longe (mais de 1 largura) da escolhida, no mesmo referencial e lado: ambiguidade ao longo do eixo
  m.notaOutroT = Math.max(-1, ...notas.filter((x) => x.k === k && x.lado === m.lado && Math.abs(x.t - m.t) > m.rf.w).map((x) => x.nota))
  return m
}

/** Refino local de um marco: busca em ±`raio` larguras pelo molde, com uma penalidade leve de forma. */
export function refinarMarco(im: Cinza, a: Ancora, m: ModeloMarco, raio = 0.35, knn?: number): { s: number; r: number; corr: number } {
  let best = { s: m.s, r: m.r, corr: -2 }, bestNota = -Infinity
  const passo = 0.04
  for (let ds = -raio; ds <= raio + 1e-9; ds += passo) for (let dr = -raio; dr <= raio + 1e-9; dr += passo) {
    const x = amostraMolde(im, a.rf, a.t, a.lado, m.s + ds, m.r + dr, m.tam, m.n)
    if (!x) continue
    const c = semelhanca(x, m, knn)
    const nota = c - 0.15 * ((ds / Math.max(0.08, m.ds)) ** 2 + (dr / Math.max(0.08, m.dr)) ** 2) / 4
    if (nota > bestNota) { bestNota = nota; best = { s: m.s + ds, r: m.r + dr, corr: c } }
  }
  return best
}

/** Marcos do punho por vista: os que têm molde (pontos de osso) e os de eixo (vão sobre a reta da diáfise). */
export const MARCOS_PUNHO = {
  perfil: { moldes: ['bordaVolar', 'bordaDorsal'], eixo: ['eixoLA', 'eixoLB'], corticais: ['corVol', 'corDor'] },
  PA: { moldes: ['estiloide', 'cantoUlnar', 'cabecaUlna'], eixo: ['eixoA', 'eixoB'], corticais: [] as string[] },
}

/** Âncora e lado a partir dos marcos de gabarito (para aprender). */
export function ancoraDoGabarito(vista: 'PA' | 'perfil', rf: Referencial, g: Record<string, Vec>): { t: number; lado: number } | null {
  const [a, b] = vista === 'perfil' ? ['bordaVolar', 'bordaDorsal'] : ['estiloide', 'cantoUlnar']
  if (!g[a] || !g[b]) return null
  const c = { x: (g[a].x + g[b].x) / 2, y: (g[a].y + g[b].y) / 2 }
  const t = (c.x - rf.o.x) * rf.u.x + (c.y - rf.o.y) * rf.u.y
  const ref = vista === 'perfil' ? { x: g.bordaVolar.x - g.bordaDorsal.x, y: g.bordaVolar.y - g.bordaDorsal.y } : g.cabecaUlna ? { x: g.cabecaUlna.x - c.x, y: g.cabecaUlna.y - c.y } : null
  if (!ref) return null
  return { t, lado: ref.x * rf.v.x + ref.y * rf.v.y >= 0 ? 1 : -1 }
}

export interface AmostraTreino { im: Cinza; rf: Referencial; gab: Record<string, Vec> }

/** Aprende o modelo (posições médias e moldes médios) de radiografias marcadas. */
export interface OpcoesModelo { ctxS?: number; ctxR?: number; ctxTam?: number; ctxN?: number; tam?: number; n?: number; /** guarda os moldes de cada radiografia (k vizinhos, k = knn) */ knn?: number; /** segundo passo do refino: molde menor (tamanho em larguras; 0 = sem) */ fino?: number; raioFino?: number }
export function aprenderModelo(vista: 'PA' | 'perfil', amostras: AmostraTreino[], versao = 'punho-1', op: OpcoesModelo = {}): ModeloPunho {
  const ids = [...MARCOS_PUNHO[vista].moldes, ...MARCOS_PUNHO[vista].eixo, ...MARCOS_PUNHO[vista].corticais]
  const pos = new Map<string, { s: number; r: number }[]>()
  const usos: { a: AmostraTreino; t: number; lado: number }[] = []
  for (const a of amostras) {
    const an = ancoraDoGabarito(vista, a.rf, a.gab)
    if (!an) continue
    usos.push({ a, ...an })
    for (const id of ids) if (a.gab[id]) { const x = noRef(a.rf, an.t, an.lado, a.gab[id]); (pos.get(id) ?? pos.set(id, []).get(id)!).push(x) }
  }
  const med = (v: number[]) => { const o = [...v].sort((x, y) => x - y); return o[o.length >> 1] }
  const ulR: number[] = []
  for (const u of usos) { const g = u.a.gab.cabecaUlna; if (!g || !u.a.rf.par) continue; const q = noRef(u.a.rf, u.t, u.lado, g), rp = rDoPar(u.a.rf, u.t, u.lado, q.s); if (rp !== null) ulR.push(q.r - rp) }
  const dp = (v: number[]) => { const m = med(v), d = v.map((x) => Math.abs(x - m)); return 1.4826 * med(d) }
  const molde = (id: string, s: number, r: number, tam: number, n: number): ModeloMarco => {
    const soma = new Float64Array(n * n), ex: Float32Array[] = []
    let k = 0
    for (const u of usos) { const x = amostraMolde(u.a.im, u.a.rf, u.t, u.lado, s, r, tam, n); if (!x) continue; for (let i = 0; i < x.length; i++) soma[i] += x[i]; k++; if (op.knn) ex.push(x) }
    const mu = soma.reduce((t, x) => t + x, 0) / soma.length, sd = Math.sqrt(soma.reduce((t, x) => t + (x - mu) ** 2, 0) / soma.length) || 1
    const ps = pos.get(id) ?? []
    return { id, s, r, ds: ps.length ? dp(ps.map((p) => p.s)) : 0, dr: ps.length ? dp(ps.map((p) => p.r)) : 0, tam, n, t: Array.from(soma, (x) => Math.round(((x - mu) / sd) * 1000) / 1000), ex: op.knn ? ex : undefined }
  }
  const marcos = ids.map((id) => {
    const ps = pos.get(id) ?? []
    const s = ps.length ? med(ps.map((p) => p.s)) : 0, r = ps.length ? med(ps.map((p) => p.r)) : 0
    return MARCOS_PUNHO[vista].moldes.includes(id) ? molde(id, s, r, op.tam ?? 0.9, op.n ?? 14) : { id, s, r, ds: ps.length ? dp(ps.map((p) => p.s)) : 0, dr: ps.length ? dp(ps.map((p) => p.r)) : 0, tam: 0, n: 0, t: [] }
  })
  return { vista, versao, ulnaR: ulR.length ? med(ulR) : undefined, knn: op.knn, raioFino: op.raioFino ?? 0.15, finos: op.fino ? marcos.filter((m) => m.t.length).map((m) => molde(m.id, m.s, m.r, op.fino!, 16)) : undefined, marcos, ctx: molde('_ctx', op.ctxS ?? -0.5, op.ctxR ?? (vista === 'PA' ? 0.6 : 0), op.ctxTam ?? 3, op.ctxN ?? 24), n: usos.length }
}

/** Corticais da diáfise na altura s (larguras): as bordas da faixa clara mais perto do eixo. r em larguras (lado canônico). */
export function corticaisNaAltura(im: Cinza, a: Ancora, s: number): { rMenos: number; rMais: number; nota: number } | null {
  const n = 121, faixa = 3, prof = new Float32Array(n)
  for (let k = 0; k < n; k++) {
    const r = -faixa / 2 + (k * faixa) / (n - 1)
    let soma = 0, c = 0
    for (let ds = -0.15; ds <= 0.15 + 1e-9; ds += 0.05) { const p = pontoRef(a.rf, a.t, a.lado, s + ds, r); if (p.x < 0 || p.y < 0 || p.x > im.w - 1 || p.y > im.h - 1) continue; soma += amostrarB(im, p.x, p.y); c++ }
    prof[k] = c ? soma / c : NaN
  }
  const pxPorW = (n - 1) / faixa
  const fs = faixasDaLinha(perfilLinha({ w: n, h: 1, d: prof }, 0, 0, 1.0), 0.6 * pxPorW, 1.6 * pxPorW, 8, true)
  const meio = (n - 1) / 2
  const ok = fs.filter((f) => Math.abs(f.c - meio) < 0.35 * pxPorW)
  if (!ok.length) return null
  const f = ok[0]
  return { rMenos: (f.l - meio) / pxPorW, rMais: (f.r - meio) / pxPorW, nota: f.nota }
}

export interface MarcoPunho { id: string; p: Vec; corr: number; /** distância (larguras) entre o refino pelos vizinhos e pelo molde médio: concordância */ desacordo?: number }
export interface LeituraPunho { vista: 'PA' | 'perfil'; marcos: MarcoPunho[]; ancora: Ancora; maoClara: number; nRefs: number; cort?: number }

/** Lê o punho com um modelo: referenciais, âncora e lado, marcos com molde refinados, eixo e corticais. */
export function lerPunho(im: Cinza, md: ModeloPunho): LeituraPunho | null {
  const x = referenciais(im, md.vista)
  if (!x.refs.length) return null
  const an = buscarAncora(im, x.refs, md)
  if (!an) return null
  const marcos: MarcoPunho[] = []
  for (const m of md.marcos) {
    if (m.t.length) {
      let f = refinarMarco(im, an, m, 0.35, md.knn)
      // PA: a cabeça da ulna fica sobre o eixo da ulna achado; busca ao longo dele
      const rp = m.id === 'cabecaUlna' && md.ulnaR !== undefined ? rDoPar(an.rf, an.t, an.lado, m.s) : null
      if (rp !== null) f = refinarMarco(im, an, { ...m, r: rp + md.ulnaR!, dr: 0.05 }, 0.45, md.knn)
      const fino = md.finos?.find((q) => q.id === m.id)
      if (fino) { const g = refinarMarco(im, an, { ...fino, s: f.s, r: f.r, ds: 1, dr: 1 }, md.raioFino ?? 0.15, md.knn); f = { ...g, corr: f.corr } }
      // segunda leitura, independente dos vizinhos: o molde médio (mesmo lugar de partida)
      const m2 = rp !== null ? { ...m, r: rp + md.ulnaR!, dr: 0.05 } : m
      const f2 = refinarMarco(im, an, m2, rp !== null ? 0.45 : 0.35)
      marcos.push({ id: m.id, p: pontoRef(an.rf, an.t, an.lado, f.s, f.r), corr: f.corr, desacordo: Math.hypot(f.s - f2.s, f.r - f2.r) })
    }
  }
  // eixo: o meio da faixa do osso na altura média de cada ponto (como quem marca: o meio entre as corticais)
  for (const id of MARCOS_PUNHO[md.vista].eixo) {
    const m = md.marcos.find((q) => q.id === id)!, c = corticaisNaAltura(im, an, m.s)
    const rc = c ? (c.rMenos + c.rMais) / 2 : 0
    marcos.push({ id, p: pontoRef(an.rf, an.t, an.lado, m.s, Math.abs(rc) <= 0.12 ? rc : 0), corr: c ? 1 : 0 })
  }
  let cort: number | undefined
  const cs = MARCOS_PUNHO[md.vista].corticais
  if (cs.length) {
    const mv = md.marcos.find((q) => q.id === cs[0])!, md2 = md.marcos.find((q) => q.id === cs[1])!
    const s = (mv.s + md2.s) / 2, c = corticaisNaAltura(im, an, s)
    if (c) {
      // canônico: + = o lado do primeiro (volar) quando o modelo diz r > 0
      const [rv, rd] = mv.r >= 0 ? [c.rMais, c.rMenos] : [c.rMenos, c.rMais]
      marcos.push({ id: cs[0], p: pontoRef(an.rf, an.t, an.lado, s, rv), corr: NaN }, { id: cs[1], p: pontoRef(an.rf, an.t, an.lado, s, rd), corr: NaN })
      cort = c.nota
    }
  }
  return { vista: md.vista, marcos, ancora: an, maoClara: x.maoClara, nRefs: x.refs.length, cort }
}

// ————————————————————————————————————————————————————————————————————————————————————————————
// Confiança: regressão logística sobre os sinais da leitura (calibrada na validação cruzada das referências)

/** Sinais de um marco lido (a entrada da regressão). */
export const SINAIS = ['nota', 'mT', 'mLado', 'corr', 'des', 'frac', 'maoClara'] as const

export function sinaisDoMarco(L: LeituraPunho, m: MarcoPunho): Record<string, number> {
  const a = L.ancora
  return { nota: a.nota, mT: a.nota - a.notaOutroT, mLado: a.nota - a.notaOutroLado, corr: m.corr, des: m.desacordo ?? NaN, frac: a.rf.frac, maoClara: L.maoClara }
}

/** Regressão logística: pesos já com a normalização (média e desvio de cada sinal) e um termo por marco. */
export interface Logistica { sinais: string[]; mu: number[]; sd: number[]; w: number[]; ids: string[]; wId: number[]; b: number }

function vetor(lr: Pick<Logistica, 'sinais'>, s: Record<string, number>): number[] {
  return lr.sinais.map((k) => { const v = s[k]; return Number.isFinite(v) ? clamp(v, -1, 2) : 0 })
}

export function probLogistica(lr: Logistica, id: string, s: Record<string, number>): number {
  const x = vetor(lr, s)
  let z = lr.b
  x.forEach((v, i) => { z += lr.w[i] * (v - lr.mu[i]) / lr.sd[i] })
  const k = lr.ids.indexOf(id)
  if (k >= 0) z += lr.wId[k]
  return 1 / (1 + Math.exp(-z))
}

/** Treino (descida de gradiente com regularização leve; poucos dados, poucos sinais). */
export function treinarLogistica(amostras: { id: string; s: Record<string, number>; certo: boolean }[], sinais: readonly string[] = SINAIS): Logistica {
  const ids = [...new Set(amostras.map((a) => a.id))].sort()
  const X = amostras.map((a) => vetor({ sinais: [...sinais] }, a.s)), y = amostras.map((a) => (a.certo ? 1 : 0))
  const d = sinais.length, n = X.length
  const mu = Array.from({ length: d }, (_, i) => X.reduce((t, x) => t + x[i], 0) / n)
  const sd = Array.from({ length: d }, (_, i) => Math.sqrt(X.reduce((t, x) => t + (x[i] - mu[i]) ** 2, 0) / n) || 1)
  const Z = X.map((x) => x.map((v, i) => (v - mu[i]) / sd[i]))
  const w = new Array<number>(d).fill(0), wId = new Array<number>(ids.length).fill(0)
  let b = 0
  const lam = 1
  for (let it = 0; it < 3000; it++) {
    const gw = new Array<number>(d).fill(0), gi = new Array<number>(ids.length).fill(0)
    let gb = 0
    for (let k = 0; k < n; k++) {
      const ki = ids.indexOf(amostras[k].id)
      let z = b + wId[ki]
      for (let i = 0; i < d; i++) z += w[i] * Z[k][i]
      const e = 1 / (1 + Math.exp(-z)) - y[k]
      for (let i = 0; i < d; i++) gw[i] += e * Z[k][i]
      gi[ki] += e; gb += e
    }
    for (let i = 0; i < d; i++) w[i] -= 0.5 * (gw[i] + lam * w[i]) / n
    for (let i = 0; i < ids.length; i++) wId[i] -= 0.5 * (gi[i] + lam * wId[i]) / n
    b -= 0.5 * gb / n
  }
  const r = (v: number) => Math.round(v * 10000) / 10000
  return { sinais: [...sinais], mu: mu.map(r), sd: sd.map(r), w: w.map(r), ids, wId: wId.map(r), b: r(b) }
}

/** Limiares da probabilidade (validação cruzada): "alta" sem erro nas referências; "moderada" com ~90% de acerto. */
export interface Limiares { alta: number; moderada: number }

/** Probabilidade → confiança da tela (contrato.ts: alta ≥ 0,75; moderada ≥ 0,45). */
export function confiancaDaProb(p: number, lim: Limiares): number {
  if (p >= lim.alta) return 0.75 + 0.24 * clamp((p - lim.alta) / Math.max(1e-6, 1 - lim.alta), 0, 1)
  if (p >= lim.moderada) return 0.45 + 0.29 * clamp((p - lim.moderada) / Math.max(1e-6, lim.alta - lim.moderada), 0, 1)
  return 0.44 * clamp(p / Math.max(1e-6, lim.moderada), 0, 1)
}

// ————————————————————————————————————————————————————————————————————————————————————————————
// Pacote do modelo (gerado por scripts/planejador/ia/gerar_modelo_punho.mjs em punhoModelos.ts) e leitura final

/** Modelo serializado: moldes em int8 (valor × 40) em base64. */
export interface PacoteModelo { modelo: Omit<ModeloPunho, 'marcos' | 'ctx' | 'finos'> & { marcos: MarcoSerial[]; ctx: MarcoSerial }; lr: Logistica; limiares: Limiares }
export interface MarcoSerial extends Omit<ModeloMarco, 't' | 'ex'> { t: string; ex?: string[] }

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
function paraB64(v: ArrayLike<number>): string {
  const b = new Uint8Array(v.length)
  for (let i = 0; i < v.length; i++) b[i] = clamp(Math.round(v[i] * 40), -127, 127) & 255
  let s = ''
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0)
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < b.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < b.length ? B64[n & 63] : '=')
  }
  return s
}
function deB64(s: string): Float32Array {
  const bytes: number[] = []
  for (let i = 0; i < s.length; i += 4) {
    const n = (B64.indexOf(s[i]) << 18) | (B64.indexOf(s[i + 1]) << 12) | ((s[i + 2] === '=' ? 0 : B64.indexOf(s[i + 2])) << 6) | (s[i + 3] === '=' ? 0 : B64.indexOf(s[i + 3]))
    bytes.push((n >> 16) & 255); if (s[i + 2] !== '=') bytes.push((n >> 8) & 255); if (s[i + 3] !== '=') bytes.push(n & 255)
  }
  return Float32Array.from(bytes, (b) => (b > 127 ? b - 256 : b) / 40)
}
const serial = (m: ModeloMarco): MarcoSerial => ({ ...m, t: paraB64(m.t), ex: m.ex?.map(paraB64) })
const deserial = (m: MarcoSerial): ModeloMarco => ({ ...m, t: Array.from(deB64(m.t)), ex: m.ex?.map(deB64) })

export function empacotar(md: ModeloPunho, lr: Logistica, limiares: Limiares): PacoteModelo {
  const { finos: _f, ...resto } = md
  return { modelo: { ...resto, marcos: md.marcos.map(serial), ctx: serial(md.ctx) }, lr, limiares }
}
export function desempacotar(p: PacoteModelo): { md: ModeloPunho; lr: Logistica; limiares: Limiares } {
  return { md: { ...p.modelo, marcos: p.modelo.marcos.map(deserial), ctx: deserial(p.modelo.ctx) }, lr: p.lr, limiares: p.limiares }
}

/** Lado (px) em que o punho é lido: as referências foram aprendidas assim. */
export const LADO_LEITURA = 384

export interface MarcoMedido { id: string; p: Vec | null; confianca: number; motivo: string; prob: number }

/**
 * Medir sozinho no punho: lê a imagem (qualquer tamanho; px da imagem recebida na saída) com o modelo e dá a
 * confiança de cada marco pela regressão. null quando não acha o antebraço.
 */
export function medirPunho(im: Cinza, md: ModeloPunho, lr: Logistica, lim: Limiares): { marcos: MarcoMedido[]; leitura: LeituraPunho } | null {
  const { im: pequena, f } = reduzirPara(im, LADO_LEITURA)
  const L = lerPunho(pequena, md)
  if (!L) return null
  const nome = md.vista === 'PA' ? 'PA do punho' : 'perfil do punho'
  const marcos = L.marcos.map((m) => {
    const prob = probLogistica(lr, m.id, sinaisDoMarco(L, m))
    const confianca = confiancaDaProb(prob, lim)
    return { id: m.id, p: { x: m.p.x / f, y: m.p.y / f }, confianca, prob, motivo: `${nome}: eixo do rádio achado e o marco pelas radiografias de referência. Modelo experimental, confira o ponto` }
  })
  return { marcos, leitura: L }
}

/** Evita sugerir um eixo só porque encontrou outro osso longo. Exige uma borda distal do rádio. */
export function validarPunho(marcos: MarcoMedido[], vista: 'PA' | 'perfil', w: number, h: number): MarcoMedido[] {
  const bordas = vista === 'PA' ? ['estiloide', 'cantoUlnar'] : ['bordaVolar', 'bordaDorsal']
  const validos = marcos.filter(({ p, confianca }) => p && p.x >= 0 && p.x < w && p.y >= 0 && p.y < h &&
    Number.isFinite(confianca) && confianca >= 0 && confianca <= 1)
  if (!validos.some(m => bordas.includes(m.id) && m.confianca >= 0.45)) return []
  // Houve propostas altas erradas na avaliação do perfil. Nada de aceitação em lote.
  return validos.map(m => ({ ...m, confianca: Math.min(0.74, m.confianca) }))
}

/** O canto pertence ao rádio, no mesmo semiplano da ulna e antes do eixo dela.
 * A projeção perpendicular à diáfise independe de rotação e de espelho da PA.
 * Sem apoio da ulna na imagem, a posição do exemplo não identifica esse lado. */
export function cantoUlnarCoerente(a: Vec, b: Vec, estiloide: Vec, canto: Vec, ulna: Vec) {
  const transversal = (p: Vec) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)
  const u = transversal(ulna)
  const c = transversal(canto), e = transversal(estiloide)
  // A cabeça da ulna deve ficar mais perto do canto do que a ponta do estiloide.
  // Regra do modelo, sem fonte. Recusa a moldura clara confundida com uma diáfise.
  return [u, c, e].every(Number.isFinite) && c * u > 0 && Math.abs(c) < Math.abs(u) &&
    e * u < 0 && Math.abs(u - c) < Math.abs(c - e)
}

/** Substitui o atlas pelos marcos lidos na imagem. Nunca recupera o canto do atlas isolado. */
export function fundirPunho<T extends { id: string; p: Vec | null; confianca: number; motivo?: string }>(atlas: T[], punho: MarcoMedido[] | null): T[] {
  const P = new Map(punho?.map(m => [m.id, m]))
  const a = P.get('eixoA')?.p, b = P.get('eixoB')?.p, e = P.get('estiloide')?.p
  const c = P.get('cantoUlnar')?.p, u = P.get('cabecaUlna')
  const incoerente = a && b && e && c && u?.p && !cantoUlnarCoerente(a, b, e, c, u.p)
  const ladoConfirmado = a && b && e && c && u?.p && u.confianca >= 0.45 && !incoerente
  return atlas.map(m => {
    if (incoerente && P.has(m.id)) return { ...m, p: null, confianca: 0, motivo: 'Não distingui o rádio da ulna. Marque manualmente.' }
    if (m.id === 'cantoUlnar' && !ladoConfirmado) return { ...m, p: null, confianca: 0,
      motivo: 'Confira o lado da ulna. Marque a borda do rádio junto à ulna, do lado oposto ao estiloide radial.' }
    const q = P.get(m.id)
    return q ? { ...m, p: q.p, confianca: q.confianca, motivo: q.motivo } : m
  })
}

// ————————————————————————————————————————————————————————————————————————————————————————————
// Deixa-um-de-fora (gerador do modelo e avaliação)

export interface RefPunho { nome: string; cinza: Cinza; gab: Record<string, Vec>; inc: Record<string, number> }
export interface LinhaLOO { alvo: string; id: string; p: Vec; err: number; inc: number; certo: boolean; s: Record<string, number> }

/** Erro de um marco: perpendicular à linha do eixo nos pontos de eixo e nas corticais (a altura é livre). */
export function erroMarco(vista: 'PA' | 'perfil', id: string, p: Vec, gab: Record<string, Vec>): number {
  const [A, B] = vista === 'perfil' ? ['eixoLA', 'eixoLB'] : ['eixoA', 'eixoB']
  const g = gab[id], naLinha = [A, B, 'corVol', 'corDor'].includes(id) && gab[A] && gab[B]
  if (!naLinha) return Math.hypot(p.x - g.x, p.y - g.y)
  const a = gab[A], b = gab[B]
  return Math.abs((p.x - g.x) * (b.y - a.y) - (p.y - g.y) * (b.x - a.x)) / (Math.hypot(b.x - a.x, b.y - a.y) || 1)
}

/** Lê cada referência com o modelo aprendido nas OUTRAS (as imagens já em LADO_LEITURA). */
export function deixaUmDeFora(vista: 'PA' | 'perfil', refs: RefPunho[], op: OpcoesModelo = OPCOES_PUNHO): LinhaLOO[] {
  const [EA, EB] = vista === 'perfil' ? ['eixoLA', 'eixoLB'] : ['eixoA', 'eixoB']
  const perp = (rf: Referencial, p: Vec) => Math.abs((p.x - rf.o.x) * rf.v.x + (p.y - rf.o.y) * rf.v.y)
  const rfs = refs.map((r) => { const x = referenciais(r.cinza, vista); return r.gab[EA] && r.gab[EB] ? x.refs.find((rf) => (perp(rf, r.gab[EA]) + perp(rf, r.gab[EB])) / 2 < 0.5 * rf.w) : undefined })
  const out: LinhaLOO[] = []
  refs.forEach((alvo, i) => {
    const treino = refs.flatMap((r, j) => (j !== i && rfs[j] ? [{ im: r.cinza, rf: rfs[j]!, gab: r.gab }] : []))
    const md = aprenderModelo(vista, treino, 'loo', op)
    const L = lerPunho(alvo.cinza, md)
    if (!L) return
    for (const m of L.marcos) {
      if (!alvo.gab[m.id]) continue
      const err = erroMarco(vista, m.id, m.p, alvo.gab), inc = alvo.inc[m.id] ?? 8
      out.push({ alvo: alvo.nome, id: m.id, p: m.p, err, inc, certo: err <= 3 * inc, s: sinaisDoMarco(L, m) })
    }
  })
  return out
}

/** Probabilidade de cada linha pela regressão treinada sem a radiografia dela (validação cruzada por imagem). */
export function probsValidacaoCruzada(linhas: LinhaLOO[]): number[] {
  const alvos = [...new Set(linhas.map((l) => l.alvo))], p = new Array<number>(linhas.length).fill(NaN)
  for (const a of alvos) {
    const lr = treinarLogistica(linhas.filter((l) => l.alvo !== a))
    linhas.forEach((l, k) => { if (l.alvo === a) p[k] = probLogistica(lr, l.id, l.s) })
  }
  return p
}

/** As opções do modelo que ficaram (deixa-um-de-fora, 16/12/2026). */
export const OPCOES_PUNHO: OpcoesModelo = { tam: 1.2, n: 16, knn: 3 }
