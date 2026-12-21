/**
 * Realce da imagem pronta (Etapa F, 04/12/2026), depois do motor e sem mexer nele: o que o processamento do aparelho
 * faz com a superfície do osso. No volume em grade, a cortical sai como contas soltas; aqui, onde a média lateral
 * (gaussiana de ~0,45 mm) é brilhante e logo abaixo há sombra acústica (é osso), o pixel sobe até a linha contínua.
 * O grão do tecido, o tendão, o líquido e a sombra ficam como estão.
 */
export function realcarRefletores(rgba: Uint8ClampedArray, largura: number, altura: number, mmPorPixel: number, dTopoMm = 0, profundidadeMm = Infinity): void {
  const n = largura * altura
  const L = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const q = i * 4
    L[i] = rgba[q] === rgba[q + 1] && rgba[q + 1] === rgba[q + 2] ? rgba[q] : -1
  }
  const sigma = Math.max(2, 0.45 / mmPorPixel)
  const raio = Math.ceil(sigma * 2.2)
  const pesos = new Float32Array(2 * raio + 1)
  for (let k = -raio; k <= raio; k++) pesos[k + raio] = Math.exp(-(k * k) / (2 * sigma * sigma))
  const H = new Float32Array(n)
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      let m = 0, p = 0
      for (let k = -raio; k <= raio; k++) {
        const xx = x + k
        if (xx < 0 || xx >= largura) continue
        const w = L[y * largura + xx]
        if (w <= 0) continue
        m += w * pesos[k + raio]; p += pesos[k + raio]
      }
      H[y * largura + x] = p > 0 ? m / p : 0
    }
  }
  // A sombra: a média de 1 a 6 mm abaixo, na mesma faixa lateral (o líquido e a gordura raramente são tão fundos e
  // tão escuros logo abaixo de uma linha brilhante). A pele (os 3 primeiros mm) fica de fora.
  const de = Math.max(2, Math.round(1 / mmPorPixel)), ate = Math.max(de + 2, Math.round(6 / mmPorPixel))
  const y0 = Math.max(0, Math.ceil((3 - dTopoMm) / mmPorPixel))
  // Abaixo do fim do campo a imagem é preta, mas não é sombra.
  const yFim = Math.min(altura, Math.floor((profundidadeMm - dTopoMm) / mmPorPixel))
  for (let y = y0; y + ate < yFim; y++) {
    for (let x = 0; x < largura; x++) {
      const i = y * largura + x
      const v = L[i], m = H[i]
      if (v < 0 || m < 70) continue
      let s = 0, c = 0
      // Fora do campo (o preto puro do leque) não é sombra: se metade da janela é fora, não mexe.
      let fora = 0
      for (let yy = y + de; yy <= y + ate; yy += 2) { const w = H[yy * largura + x]; s += w; c++; if (L[yy * largura + x] <= 0) fora++ }
      if (fora * 2 > c) continue
      const sombra = s / c
      if (sombra > m * 0.3) continue
      const alvo = Math.min(245, m * 1.7)
      if (alvo <= v) continue
      const f = Math.min(1, (m * 0.3 - sombra) / (m * 0.15))
      const novo = Math.round(v + (alvo - v) * f)
      const q = i * 4
      rgba[q] = novo; rgba[q + 1] = novo; rgba[q + 2] = novo
    }
  }
}
