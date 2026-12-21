/** HRNet-W32 de Sérgio Moniz. A saída é regressão direta, sem vértebras nem pontos. */
export const TAM_COBB = 512
export const CURVAS = ['Torácica proximal', 'Torácica principal', 'Lombar'] as const

export function lerCobb(saida: Float32Array) {
  if (saida.length !== CURVAS.length || !saida.every(a => Number.isFinite(a) && a >= 0 && a <= 180)) return null
  return Array.from(saida)
}

// CLAHE com grade 8 × 8 e limite fixo 3, na luminosidade L* da radiografia em tons de cinza.
// O treinamento usa albumentations com clip_limit=3.0 (aleatório). Aqui fixamos o limite para repetir a leitura.
const L = Uint8Array.from({ length: 256 }, (_, i) => {
  const y = i / 255, v = y <= 0.04045 ? y / 12.92 : ((y + 0.055) / 1.055) ** 2.4
  return Math.round(2.55 * (v > 216 / 24389 ? 116 * Math.cbrt(v) - 16 : 24389 / 27 * v))
})
const CINZA = Uint8Array.from({ length: 256 }, (_, i) => {
  const l = i / 2.55, v = l > 8 ? ((l + 16) / 116) ** 3 : l * 27 / 24389
  return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))
})

export function prepararCobb(cinza: Uint8Array, w: number, h: number): Float32Array | null {
  if (w < 8 || h < 8 || cinza.length !== w * h || cinza.every(p => p === cinza[0])) return null
  const tw = Math.ceil(w / 8), th = Math.ceil(h / 8), area = tw * th
  const limite = Math.max(1, Math.floor(3 * area / 256))
  const tabelas = new Uint8Array(64 * 256)
  const refletir = (i: number, n: number) => i < n ? i : 2 * n - 2 - i
  for (let t = 0; t < 64; t++) {
    const hist = new Uint32Array(256), x0 = t % 8 * tw, y0 = Math.floor(t / 8) * th
    for (let j = 0; j < th; j++) {
      const linha = refletir(j + y0, h) * w
      for (let i = 0; i < tw; i++) hist[L[cinza[linha + refletir(i + x0, w)]]]++
    }
    let excesso = 0
    for (let i = 0; i < 256; i++) {
      if (hist[i] > limite) { excesso += hist[i] - limite; hist[i] = limite }
    }
    const porFaixa = Math.floor(excesso / 256), resto = excesso % 256
    for (let i = 0; i < resto; i++) hist[i * Math.floor(256 / resto)]++
    let soma = 0
    for (let i = 0; i < 256; i++) {
      soma += hist[i] + porFaixa
      tabelas[t * 256 + i] = Math.round(soma * 255 / area)
    }
  }
  const misturar = (a: number, b: number, f: number) => a + (b - a) * f
  const pixel = (x: number, y: number) => {
    const tx = Math.max(0, Math.min(7, x / tw - 0.5)), ty = Math.max(0, Math.min(7, y / th - 0.5))
    const v = L[cinza[y * w + x]], i = Math.floor(tx), j = Math.floor(ty)
    const linha = (b: number) => misturar(tabelas[(8 * b + i) * 256 + v], tabelas[(8 * b + Math.min(i + 1, 7)) * 256 + v], tx - i)
    return CINZA[Math.round(misturar(linha(j), linha(Math.min(7, j + 1)), ty - j))]
  }
  const n = TAM_COBB, plano = n * n, dados = new Float32Array(3 * plano)
  for (let i = 0; i < plano; i++) {
    const x = Math.max(0, (i % n + 0.5) * w / n - 0.5), y = Math.max(0, (Math.floor(i / n) + 0.5) * h / n - 0.5)
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1)
    const a = misturar(pixel(x0, y0), pixel(x1, y0), x - x0), b = misturar(pixel(x0, y1), pixel(x1, y1), x - x0)
    const v = Math.round(misturar(a, b, y - y0)) / 255
    dados[i] = (v - 0.485) / 0.229
    dados[i + plano] = (v - 0.456) / 0.224
    dados[i + plano * 2] = (v - 0.406) / 0.225
  }
  return dados
}
/** A imagem 016001 da base do autor tem 512 × 512 com fundo 125. Preserva as inclinações dos platôs. */
export function enquadrarCobb(origem: Uint8Array, w: number, h: number) {
  const n = TAM_COBB
  const escala = n / Math.max(w, h), largura = Math.round(w * escala), altura = Math.round(h * escala)
  const ex = Math.floor((n - largura) / 2), ey = Math.floor((n - altura) / 2)
  const quadro = new Uint8Array(n * n).fill(125)
  for (let y = 0; y < altura; y++) {
    const a = Math.floor(y * h / altura), b = Math.max(a + 1, Math.floor((y + 1) * h / altura))
    for (let x = 0; x < largura; x++) {
      const c = Math.floor(x * w / largura), d = Math.max(c + 1, Math.floor((x + 1) * w / largura))
      let soma = 0
      for (let j = a; j < b; j++) for (let i = c; i < d; i++) soma += origem[j * w + i]
      quadro[(ey + y) * n + ex + x] = Math.round(soma / ((d - c) * (b - a)))
    }
  }
  return quadro
}

export function prepararAPCobb(imagem: Uint8Array, w: number, h: number) {
  // Rejeitar a imagem vazia antes que as margens cinza gerem contraste artificial.
  if (w < 8 || h < 8 || imagem.length !== w * h || imagem.every(p => p === imagem[0])) return null
  return prepararCobb(enquadrarCobb(imagem, w, h), TAM_COBB, TAM_COBB)
}
