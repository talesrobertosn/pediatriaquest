/**
 * Imagem em tons de cinza e o pré-processo do motor por atlas (puro, sem DOM: roda no WebWorker e no Node).
 * Escala de cinza, redução por média de área, máscara das bordas pretas (e das faixas brancas do scanner),
 * equalização de histograma só na parte útil e normalização local de contraste (efeito parecido com o CLAHE:
 * cada região fica com média 0 e desvio 1, o que deixa a correlação insensível a exposição e janela).
 */
export interface Cinza { w: number; h: number; d: Float32Array }

export const novaCinza = (w: number, h: number): Cinza => ({ w, h, d: new Float32Array(w * h) })

export function deRGBA(px: ArrayLike<number>, w: number, h: number): Cinza {
  const out = novaCinza(w, h)
  for (let i = 0, j = 0; i < w * h; i++, j += 4) out.d[i] = (0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2]) / 255
  return out
}

/** Redução por média de área até o maior lado caber em `maxLado` (sem aumentar). */
export function reduzir(im: Cinza, maxLado: number): Cinza {
  const f = Math.max(im.w, im.h) / maxLado
  if (f <= 1) return { w: im.w, h: im.h, d: im.d.slice() }
  return redimensionar(im, Math.max(1, Math.round(im.w / f)), Math.max(1, Math.round(im.h / f)))
}

export function redimensionar(im: Cinza, w: number, h: number): Cinza {
  const out = novaCinza(w, h), fx = im.w / w, fy = im.h / h
  for (let y = 0; y < h; y++) {
    const y0 = y * fy, y1 = Math.min(im.h, (y + 1) * fy)
    for (let x = 0; x < w; x++) {
      const x0 = x * fx, x1 = Math.min(im.w, (x + 1) * fx)
      let s = 0, n = 0
      for (let yy = Math.floor(y0); yy < Math.ceil(y1); yy++) for (let xx = Math.floor(x0); xx < Math.ceil(x1); xx++) { s += im.d[yy * im.w + xx]; n++ }
      out.d[y * w + x] = n ? s / n : 0
    }
  }
  return out
}

/** Valor bilinear; NaN fora da imagem. */
export function amostrar(im: Cinza, x: number, y: number): number {
  if (x < 0 || y < 0 || x > im.w - 1 || y > im.h - 1) return NaN
  const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(x0 + 1, im.w - 1), y1 = Math.min(y0 + 1, im.h - 1)
  const fx = x - x0, fy = y - y0, d = im.d, w = im.w
  const a = d[y0 * w + x0], b = d[y0 * w + x1], c = d[y1 * w + x0], e = d[y1 * w + x1]
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + e) * fx * fy
}

/**
 * Máscara da parte útil (1) contra as bordas pretas e as faixas brancas de fora do filme (0): inundação a partir
 * das bordas da imagem pelos pixels quase pretos ou quase brancos e lisos. Textos e marcadores pequenos ficam
 * dentro; a correlação local lida com eles (e o refinamento por marco usa janelas pequenas).
 */
export function mascaraUtil(im: Cinza): Uint8Array {
  const { w, h, d } = im, m = new Uint8Array(w * h).fill(1)
  const ord = Array.from(d).sort((a, b) => a - b), q = (p: number) => ord[Math.min(ord.length - 1, Math.floor(p * ord.length))]
  const lo = q(0.01) + 0.03, hi = q(0.995) - 0.01
  const fora = (i: number) => d[i] <= lo || d[i] >= Math.max(hi, 0.97)
  const pilha: number[] = []
  for (let x = 0; x < w; x++) { pilha.push(x, (h - 1) * w + x) }
  for (let y = 0; y < h; y++) { pilha.push(y * w, y * w + w - 1) }
  while (pilha.length) {
    const i = pilha.pop()!
    if (!m[i] || !fora(i)) continue
    m[i] = 0
    const x = i % w, y = (i - x) / w
    if (x > 0) pilha.push(i - 1); if (x < w - 1) pilha.push(i + 1); if (y > 0) pilha.push(i - w); if (y < h - 1) pilha.push(i + w)
  }
  return m
}

/** Equalização de histograma só na parte útil (fora dela, 0). */
export function equalizar(im: Cinza, m: Uint8Array): Cinza {
  const N = 256, hist = new Float64Array(N)
  let tot = 0
  for (let i = 0; i < im.d.length; i++) if (m[i]) { hist[Math.min(N - 1, Math.max(0, Math.floor(im.d[i] * (N - 1))))]++; tot++ }
  const cdf = new Float64Array(N)
  let s = 0
  for (let k = 0; k < N; k++) { s += hist[k]; cdf[k] = tot ? s / tot : 0 }
  const out = novaCinza(im.w, im.h)
  for (let i = 0; i < im.d.length; i++) out.d[i] = m[i] ? cdf[Math.min(N - 1, Math.max(0, Math.floor(im.d[i] * (N - 1))))] : 0
  return out
}

/** Somas integrais (com borda de zeros), para médias de janela em O(1). */
function integral(w: number, h: number, f: (i: number) => number): Float64Array {
  const I = new Float64Array((w + 1) * (h + 1))
  for (let y = 0; y < h; y++) {
    let lin = 0
    for (let x = 0; x < w; x++) { lin += f(y * w + x); I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + lin }
  }
  return I
}
const caixa = (I: Float64Array, w: number, x0: number, y0: number, x1: number, y1: number) => I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]

/**
 * Normalização local: (v − média da janela) / (desvio da janela + ε), só com pixels úteis, cortada em ±3.
 * Fora da parte útil, 0 (neutro para a correlação).
 */
export function normalizarLocal(im: Cinza, m: Uint8Array, raio: number): Cinza {
  const { w, h } = im, r = Math.max(2, Math.round(raio))
  const S = integral(w, h, (i) => (m[i] ? im.d[i] : 0)), Q = integral(w, h, (i) => (m[i] ? im.d[i] * im.d[i] : 0)), C = integral(w, h, (i) => m[i])
  const out = novaCinza(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    if (!m[i]) continue
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1)
    const n = caixa(C, w, x0, y0, x1, y1)
    if (n < 4) continue
    const mu = caixa(S, w, x0, y0, x1, y1) / n, v = Math.max(0, caixa(Q, w, x0, y0, x1, y1) / n - mu * mu)
    out.d[i] = Math.max(-3, Math.min(3, (im.d[i] - mu) / (Math.sqrt(v) + 0.04)))
  }
  return out
}

/** Desfoque leve (caixa 3×3), antes de reduzir muito. */
export function suavizar(im: Cinza): Cinza {
  const { w, h, d } = im, out = novaCinza(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h) { s += d[yy * w + xx]; n++ } }
    out.d[y * w + x] = s / n
  }
  return out
}

/** Um nível da pirâmide: imagem normalizada, máscara e o fator (px do nível = px originais × fator). */
export interface Nivel { im: Cinza; /** módulo do gradiente, também normalizado localmente (as bordas corticais) */ g: Cinza; m: Uint8Array; f: number }
/** Imagem pronta para o motor: os níveis do mais grosso ao mais fino, e o tamanho original. */
export interface Preparada { w: number; h: number; niveis: Nivel[] }

/** Lados dos níveis da pirâmide (maior lado, em px). */
export const LADOS = [64, 128, 256, 512]

/**
 * Pré-processo completo de uma radiografia: cinza (já dada), máscara, equalização e, em cada nível, redução e
 * normalização local com janela de 1/10 do maior lado.
 */
export function preparar(cinza: Cinza, lados = LADOS): Preparada {
  const base = reduzir(cinza, Math.max(...lados))
  const m0 = mascaraUtil(base), eq = equalizar(base, m0)
  const niveis: Nivel[] = []
  for (const lado of lados) {
    const im = reduzir(eq, lado), f = im.w / cinza.w
    const m = reduzirMascara(m0, base.w, base.h, im.w, im.h)
    const r = Math.max(im.w, im.h) / 10
    niveis.push({ im: normalizarLocal(im, m, r), g: normalizarLocal(gradiente(suavizar(im)), m, r), m, f })
  }
  return { w: cinza.w, h: cinza.h, niveis }
}

function reduzirMascara(m: Uint8Array, w: number, h: number, w2: number, h2: number): Uint8Array {
  const out = new Uint8Array(w2 * h2)
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
    const xx = Math.min(w - 1, Math.floor(((x + 0.5) * w) / w2)), yy = Math.min(h - 1, Math.floor(((y + 0.5) * h) / h2))
    out[y * w2 + x] = m[yy * w + xx]
  }
  return out
}

/** Módulo do gradiente (Sobel). */
export function gradiente(im: Cinza): Cinza {
  const { w, h, d } = im, out = novaCinza(w, h)
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x
    const gx = d[i - w + 1] + 2 * d[i + 1] + d[i + w + 1] - d[i - w - 1] - 2 * d[i - 1] - d[i + w - 1]
    const gy = d[i + w - 1] + 2 * d[i + w] + d[i + w + 1] - d[i - w - 1] - 2 * d[i - w] - d[i - w + 1]
    out.d[i] = Math.hypot(gx, gy)
  }
  return out
}
