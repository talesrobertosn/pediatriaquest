/**
 * Realce para ver o osso através da tala gessada, calculado no próprio aparelho. É SÓ DE EXIBIÇÃO: muda a imagem que
 * aparece, nunca os pontos nem as medidas (os pontos ficam em coordenadas da imagem original, do mesmo tamanho).
 *
 * - `aplanarFundo`: tira a trama de baixa frequência do gesso (a sombra larga e desigual) subtraindo uma média
 *   borrada de raio grande e esticando o resultado.
 * - `clahe`: contraste local adaptativo com limite de recorte (CLAHE), em ladrilhos com interpolação bilinear.
 * Os parâmetros são regras do modelo, sem fonte clínica; não há valor diagnóstico no realce.
 */

/** Média em caixa de raio r (borda replicada), por imagem integral: O(n) para qualquer raio. */
export function borrarCaixa(src: Uint8ClampedArray | Float32Array, w: number, h: number, r: number): Float32Array {
  const W = w + 1
  const integ = new Float64Array(W * (h + 1))
  for (let y = 0; y < h; y++) {
    let linha = 0
    for (let x = 0; x < w; x++) {
      linha += src[y * w + x]
      integ[(y + 1) * W + x + 1] = integ[y * W + x + 1] + linha
    }
  }
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h - 1, y + r)
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w - 1, x + r)
      const s = integ[(y1 + 1) * W + x1 + 1] - integ[y0 * W + x1 + 1] - integ[(y1 + 1) * W + x0] + integ[y0 * W + x0]
      out[y * w + x] = s / ((x1 - x0 + 1) * (y1 - y0 + 1))
    }
  }
  return out
}

/** Estica para 0–255 entre os percentis 1% e 99%. */
function esticar(v: Float32Array): Uint8ClampedArray {
  const ord = Float32Array.from(v).sort()
  const lo = ord[Math.floor(ord.length * 0.01)], hi = ord[Math.floor(ord.length * 0.99)]
  const out = new Uint8ClampedArray(v.length)
  const k = hi > lo ? 255 / (hi - lo) : 1
  for (let i = 0; i < v.length; i++) out[i] = (v[i] - lo) * k
  return out
}

/** Tira a variação lenta de fundo (raio em px; padrão: 1/12 do maior lado). */
export function aplanarFundo(src: Uint8ClampedArray, w: number, h: number, raio = Math.max(8, Math.round(Math.max(w, h) / 12))): Uint8ClampedArray {
  // duas passadas de caixa ≈ borrão suave
  const fundo = borrarCaixa(borrarCaixa(src, w, h, raio), w, h, raio)
  const d = new Float32Array(w * h)
  for (let i = 0; i < d.length; i++) d[i] = src[i] - fundo[i]
  return esticar(d)
}

/** CLAHE em tons de cinza: `ladrilhos` por lado do maior eixo, `recorte` em múltiplos da média do histograma. */
export function clahe(src: Uint8ClampedArray, w: number, h: number, { ladrilhos = 8, recorte = 2.5 } = {}): Uint8ClampedArray {
  const nx = Math.max(1, Math.round(ladrilhos * (w >= h ? 1 : w / h))), ny = Math.max(1, Math.round(ladrilhos * (h > w ? 1 : h / w)))
  const tw = w / nx, th = h / ny
  const mapas: Uint8ClampedArray[] = []
  for (let ty = 0; ty < ny; ty++) for (let tx = 0; tx < nx; tx++) {
    const x0 = Math.floor(tx * tw), x1 = Math.floor((tx + 1) * tw), y0 = Math.floor(ty * th), y1 = Math.floor((ty + 1) * th)
    const hist = new Float64Array(256)
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) hist[src[y * w + x]]++
    const n = Math.max(1, (x1 - x0) * (y1 - y0))
    const limite = Math.max(1, (recorte * n) / 256)
    let excesso = 0
    for (let i = 0; i < 256; i++) if (hist[i] > limite) { excesso += hist[i] - limite; hist[i] = limite }
    const extra = excesso / 256
    const mapa = new Uint8ClampedArray(256)
    let acum = 0
    for (let i = 0; i < 256; i++) { acum += hist[i] + extra; mapa[i] = Math.round((acum / n) * 255) }
    mapas.push(mapa)
  }
  const out = new Uint8ClampedArray(w * h)
  for (let y = 0; y < h; y++) {
    const gy = Math.min(ny - 1, Math.max(0, (y + 0.5) / th - 0.5))
    const ya = Math.floor(gy), yb = Math.min(ny - 1, ya + 1), fy = gy - ya
    for (let x = 0; x < w; x++) {
      const gx = Math.min(nx - 1, Math.max(0, (x + 0.5) / tw - 0.5))
      const xa = Math.floor(gx), xb = Math.min(nx - 1, xa + 1), fx = gx - xa
      const v = src[y * w + x]
      const a = mapas[ya * nx + xa][v], b = mapas[ya * nx + xb][v], c = mapas[yb * nx + xa][v], d = mapas[yb * nx + xb][v]
      out[y * w + x] = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
    }
  }
  return out
}

export interface OpcoesRealce { contrasteLocal: boolean; aplanar: boolean }
export const realceLigado = (o: OpcoesRealce) => o.contrasteLocal || o.aplanar

/** Cadeia do realce sobre a imagem em cinza: primeiro tira o fundo, depois o contraste local. */
export function realcar(cinza: Uint8ClampedArray, w: number, h: number, o: OpcoesRealce): Uint8ClampedArray {
  let v = cinza
  if (o.aplanar) v = aplanarFundo(v, w, h)
  if (o.contrasteLocal) v = clahe(v, w, h, { recorte: o.aplanar ? 2 : 2.5 })
  return v
}

/** Maior lado processado: imagens maiores são reduzidas só para o realce (a exibição estica de volta). */
export const LADO_MAX_REALCE = 1600

/** Gera a imagem realçada (URL local de um PNG) a partir da URL da radiografia. */
export async function gerarRealce(url: string, o: OpcoesRealce): Promise<string> {
  const img = new Image()
  img.src = url
  await img.decode()
  const k = Math.min(1, LADO_MAX_REALCE / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k))
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Sem canvas neste navegador.')
  ctx.drawImage(img, 0, 0, w, h)
  const dados = ctx.getImageData(0, 0, w, h)
  const cinza = new Uint8ClampedArray(w * h)
  for (let i = 0; i < cinza.length; i++) cinza[i] = (dados.data[4 * i] * 0.299 + dados.data[4 * i + 1] * 0.587 + dados.data[4 * i + 2] * 0.114)
  const r = realcar(cinza, w, h, o)
  for (let i = 0; i < r.length; i++) { dados.data[4 * i] = dados.data[4 * i + 1] = dados.data[4 * i + 2] = r[i]; dados.data[4 * i + 3] = 255 }
  ctx.putImageData(dados, 0, 0)
  const blob = await new Promise<Blob>((ok, erro) => cv.toBlob((b) => (b ? ok(b) : erro(new Error('Não consegui gerar o realce.'))), 'image/png'))
  return URL.createObjectURL(blob)
}
