/**
 * Marcos por visão computacional CLÁSSICA (sem rede neural, sem pesos de terceiros):
 * suavização gaussiana, gradiente de Sobel e transformada de Hough orientada pelo gradiente
 * para achar a cabeça femoral como círculo; depois, cada raio procura o pico de gradiente
 * perto do círculo achado e devolve pontos de borda que o usuário confere e arrasta.
 * É sugestão: o marco só vale depois que a pessoa aceita.
 */
export interface ImagemCinza { w: number; h: number; px: Float32Array }
export interface CirculoDetectado { cx: number; cy: number; r: number; votos: number; confianca: number }

export function suavizar(im: ImagemCinza): ImagemCinza {
  const k = [1, 4, 6, 4, 1], { w, h } = im
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0; for (let j = -2; j <= 2; j++) s += k[j + 2] * im.px[y * w + Math.min(w - 1, Math.max(0, x + j))]; tmp[y * w + x] = s / 16
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0; for (let j = -2; j <= 2; j++) s += k[j + 2] * tmp[Math.min(h - 1, Math.max(0, y + j)) * w + x]; out[y * w + x] = s / 16
  }
  return { w, h, px: out }
}

export function sobel(im: ImagemCinza): { gx: Float32Array; gy: Float32Array; mag: Float32Array } {
  const { w, h, px } = im
  const gx = new Float32Array(w * h), gy = new Float32Array(w * h), mag = new Float32Array(w * h)
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const p = (dx: number, dy: number) => px[(y + dy) * w + x + dx]
    const a = p(1, -1) + 2 * p(1, 0) + p(1, 1) - p(-1, -1) - 2 * p(-1, 0) - p(-1, 1)
    const b = p(-1, 1) + 2 * p(0, 1) + p(1, 1) - p(-1, -1) - 2 * p(0, -1) - p(1, -1)
    const i = y * w + x; gx[i] = a; gy[i] = b; mag[i] = Math.hypot(a, b)
  }
  return { gx, gy, mag }
}

/** Hough orientado: cada pixel de borda vota ao longo do gradiente (dos dois lados) para cada raio. */
export interface OpcoesHough {
  /** 'claro-dentro': osso mais claro que o entorno (radiografia padrão), vota só para dentro do gradiente */
  polaridade?: 'claro-dentro' | 'escuro-dentro' | 'ambas'
  /** ponto que a pessoa clicou: o centro achado precisa ficar a menos de `fracaoSemente`·r dele */
  semente?: { x: number; y: number }
  fracaoSemente?: number
}
export function houghCirculo(im: ImagemCinza, rMin: number, rMax: number, passoR = 1, op: OpcoesHough = {}): CirculoDetectado | undefined {
  const sinais = op.polaridade === 'escuro-dentro' ? [-1] : op.polaridade === 'ambas' ? [1, -1] : [1]
  const s = suavizar(im), { gx, gy, mag } = sobel(s), { w, h } = im
  const ordem = Array.from(mag).sort((a, b) => b - a)
  const limiar = ordem[Math.floor(ordem.length * 0.08)] || 1e-9 // 8% mais fortes
  const nR = Math.floor((rMax - rMin) / passoR) + 1
  const acc = new Float32Array(w * h * nR)
  let bordas = 0
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, m = mag[i]
    if (m < limiar) continue
    bordas++
    const ux = gx[i] / m, uy = gy[i] / m
    for (let k = 0; k < nR; k++) {
      const r = rMin + k * passoR
      for (const sg of sinais) {
        const cx = Math.round(x + sg * ux * r), cy = Math.round(y + sg * uy * r)
        if (cx >= 0 && cy >= 0 && cx < w && cy < h) acc[(k * h + cy) * w + cx] += 1 / r // normaliza pela circunferência
      }
    }
  }
  if (!bordas) return undefined
  let melhor = -1, bi = 0
  const fs = op.fracaoSemente ?? 0.8
  for (let k = 0; k < nR; k++) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (op.semente && Math.hypot(x - op.semente.x, y - op.semente.y) > fs * (rMin + k * passoR)) continue
    const b = (k * h + y) * w + x
    let v = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) v += acc[b + dy * w + dx] // janela 3×3
    if (v > melhor) { melhor = v; bi = b }
  }
  const k = Math.floor(bi / (w * h)), resto = bi % (w * h)
  const r = rMin + k * passoR
  // confiança: fração de amostras do círculo que caem sobre borda forte (0–1)
  let em = 0; const n = 72
  for (let j = 0; j < n; j++) {
    const a = (2 * Math.PI * j) / n, x = Math.round(resto % w + r * Math.cos(a)), y = Math.round(Math.floor(resto / w) + r * Math.sin(a))
    let ok = false
    for (let dy = -2; dy <= 2 && !ok; dy++) for (let dx = -2; dx <= 2 && !ok; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && mag[yy * w + xx] >= limiar) ok = true }
    if (ok) em++
  }
  return { cx: resto % w, cy: Math.floor(resto / w), r, votos: melhor, confianca: em / n }
}

/** Refina: em cada um de `n` raios, o pico de gradiente radial a até ±`janela` px do círculo. */
export function pontosDeBorda(im: ImagemCinza, c: { cx: number; cy: number; r: number }, n = 12, janela = 4, arco: [number, number] = [0, 360]): { x: number; y: number }[] {
  const s = suavizar(im), { gx, gy } = sobel(s), { w, h } = im
  const out: { x: number; y: number }[] = []
  for (let j = 0; j < n; j++) {
    const a = ((arco[0] + ((arco[1] - arco[0]) * (j + 0.5)) / n) * Math.PI) / 180
    const ux = Math.cos(a), uy = Math.sin(a)
    let melhor = -Infinity, rr = c.r
    for (let d = -janela; d <= janela; d += 0.5) {
      const x = Math.round(c.cx + (c.r + d) * ux), y = Math.round(c.cy + (c.r + d) * uy)
      if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue
      const g = Math.abs(gx[y * w + x] * ux + gy[y * w + x] * uy)
      if (g > melhor) { melhor = g; rr = c.r + d }
    }
    out.push({ x: c.cx + rr * ux, y: c.cy + rr * uy })
  }
  return out
}

/** Lê uma região de uma imagem (canvas/bitmap) em tons de cinza 0–1. */
export function recortarCinza(fonte: CanvasImageSource, x0: number, y0: number, w: number, h: number, escala = 1): ImagemCinza {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h
  const ctx = cv.getContext('2d', { willReadFrequently: true })!
  ctx.setTransform(escala, 0, 0, escala, -x0 * escala, -y0 * escala)
  ctx.drawImage(fonte, 0, 0)
  const d = ctx.getImageData(0, 0, w, h).data, px = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) px[i] = (0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2]) / 255
  return { w, h, px }
}

/**
 * Raios + RANSAC (mais robusto que o Hough em radiografia real, onde o acetábulo e o trabeculado
 * competem): a partir do clique, 90 raios procuram onde a imagem ESCURECE indo para fora (borda
 * da cabeça clara); cada raio guarda até 3 candidatos. O RANSAC escolhe o círculo que passa por
 * candidatos do maior número de raios, com o clique dentro dele, e o refina por mínimos quadrados.
 */
export function circuloPorRaios(im: ImagemCinza, semente: { x: number; y: number }, rMin: number, rMax: number, opc: { raios?: number; tentativas?: number; tolPx?: number; semente?: number } = {}): (CirculoDetectado & { pontos: { x: number; y: number }[] }) | undefined {
  const nR = opc.raios ?? 90, tol = opc.tolPx ?? Math.max(1.5, rMin * 0.05)
  const s = suavizar(suavizar(im)), { w, h, px } = s
  const amostra = (x: number, y: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0
    if (x0 < 0 || y0 < 0 || x0 >= w - 1 || y0 >= h - 1) return NaN
    const i = y0 * w + x0
    return px[i] * (1 - fx) * (1 - fy) + px[i + 1] * fx * (1 - fy) + px[i + w] * (1 - fx) * fy + px[i + w + 1] * fx * fy
  }
  const cand: { x: number; y: number; raio: number; forca: number }[][] = []
  for (let j = 0; j < nR; j++) {
    const a = (2 * Math.PI * j) / nR, ux = Math.cos(a), uy = Math.sin(a)
    const perfil: number[] = []
    const r0 = Math.max(2, rMin * 0.35), r1 = rMax * 1.25
    for (let r = r0; r <= r1; r += 0.5) perfil.push(amostra(semente.x + r * ux, semente.y + r * uy))
    const picos: { r: number; f: number }[] = []
    for (let k = 2; k < perfil.length - 2; k++) {
      const d = perfil[k - 2] - perfil[k + 2] // queda de brilho para fora
      const dA = perfil[k - 3 < 0 ? 0 : k - 3] - perfil[k + 1], dB = perfil[k - 1] - perfil[k + 3 >= perfil.length ? perfil.length - 1 : k + 3]
      if (d > 0 && d >= dA && d >= dB && Number.isFinite(d)) picos.push({ r: r0 + k * 0.5, f: d })
    }
    picos.sort((p, q) => q.f - p.f)
    cand.push(picos.slice(0, 3).map((p) => ({ x: semente.x + p.r * ux, y: semente.y + p.r * uy, raio: j, forca: p.f })))
  }
  const todos = cand.flat()
  if (todos.length < 3) return undefined
  let sd = opc.semente ?? 7
  const rnd = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646
  const circ3 = (p: { x: number; y: number }, q: { x: number; y: number }, r: { x: number; y: number }) => {
    const d = 2 * (p.x * (q.y - r.y) + q.x * (r.y - p.y) + r.x * (p.y - q.y))
    if (Math.abs(d) < 1e-9) return undefined
    const p2 = p.x * p.x + p.y * p.y, q2 = q.x * q.x + q.y * q.y, r2 = r.x * r.x + r.y * r.y
    const cx = (p2 * (q.y - r.y) + q2 * (r.y - p.y) + r2 * (p.y - q.y)) / d, cy = (p2 * (r.x - q.x) + q2 * (p.x - r.x) + r2 * (q.x - p.x)) / d
    return { cx, cy, r: Math.hypot(p.x - cx, p.y - cy) }
  }
  const inliers = (c: { cx: number; cy: number; r: number }) => {
    const out: { x: number; y: number }[] = []; let peso = 0
    for (const lista of cand) {
      let melhor: (typeof lista)[number] | undefined, dm = tol
      for (const p of lista) { const d = Math.abs(Math.hypot(p.x - c.cx, p.y - c.cy) - c.r); if (d <= dm) { dm = d; melhor = p } }
      if (melhor) { out.push(melhor); peso += 1 - dm / (2 * tol) }
    }
    return { out, peso }
  }
  let best: { c: { cx: number; cy: number; r: number }; peso: number } | undefined
  for (let t = 0; t < (opc.tentativas ?? 3000); t++) {
    const a = todos[Math.floor(rnd() * todos.length)], b = todos[Math.floor(rnd() * todos.length)], c = todos[Math.floor(rnd() * todos.length)]
    if (a.raio === b.raio || b.raio === c.raio || a.raio === c.raio) continue
    const k = circ3(a, b, c)
    if (!k || k.r < rMin || k.r > rMax || Math.hypot(k.cx - semente.x, k.cy - semente.y) > 0.8 * k.r) continue
    const { peso } = inliers(k)
    if (!best || peso > best.peso) best = { c: k, peso }
  }
  if (!best) return undefined
  // refino: mínimos quadrados algébrico (Kåsa) nos inliers, duas passadas
  let c = best.c, pts = inliers(c).out
  for (let it = 0; it < 2 && pts.length >= 3; it++) {
    let sx = 0, sy = 0; for (const p of pts) { sx += p.x; sy += p.y }
    const mx = sx / pts.length, my = sy / pts.length
    let suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0
    for (const p of pts) { const u = p.x - mx, v = p.y - my; suu += u * u; svv += v * v; suv += u * v; suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u }
    const det = suu * svv - suv * suv
    if (Math.abs(det) < 1e-9) break
    const uc = (0.5 * (suuu + suvv) * svv - 0.5 * (svvv + svuu) * suv) / det, vc = (0.5 * (svvv + svuu) * suu - 0.5 * (suuu + suvv) * suv) / det
    const r = Math.sqrt(uc * uc + vc * vc + (suu + svv) / pts.length)
    c = { cx: mx + uc, cy: my + vc, r }
    pts = inliers(c).out
  }
  return { ...c, votos: best.peso, confianca: pts.length / nR, pontos: pts }
}
