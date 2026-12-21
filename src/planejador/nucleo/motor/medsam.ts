import type { Vec } from '../geometria'

// SamImageProcessor de Xenova/medsam-vit-base, revisão 6603f595096e4ce74e2efbdb2af774bf11e2774d.
// Imagem proporcional alinhada no alto à esquerda. O preenchimento é zero DEPOIS da normalização.
export const ENTRADA = 1024
const GRADE = 256
const TOTAL = GRADE ** 2
export function tamanhoMedSam(w: number, h: number) {
  if (!(w > 0 && h > 0 && Number.isFinite(w + h))) throw Error('Imagem inválida')
  const k = ENTRADA / Math.max(w, h)
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}

export function tensorMedSam(rgba: Uint8ClampedArray, w: number, h: number) {
  if (w * h * 4 !== rgba.length || Math.max(w, h) !== ENTRADA) throw Error('Dimensões incorretas')
  const dados = new Float32Array(3 * ENTRADA ** 2)
  const media = [0.485, 0.456, 0.406], desvio = [0.229, 0.224, 0.225]
  for (let canal = 0; canal < 3; canal++) {
    for (let y = 0; y < h; y++) {
      const inicio = canal * ENTRADA ** 2 + y * ENTRADA
      for (let x = 0; x < w; x++) dados[inicio + x] = (rgba[4 * (y * w + x) + canal] / 255 - media[canal]) / desvio[canal]
    }
  }
  return dados
}

// Cortes técnicos de qualidade do mapa, sem unidade clínica. O escore de IoU é uma
// previsão do modelo, não uma probabilidade de ter identificado a anatomia correta.
export function contornoMedSam(scores: Float32Array, mapas: Float32Array, ponto: Vec, w: number, h: number): string | null {
  if (scores.length !== 3 || mapas.length !== 3 * TOTAL || !scores.every(Number.isFinite) ||
    !(ponto.x >= 0 && ponto.y >= 0 && ponto.x < w && ponto.y < h && w <= ENTRADA && h <= ENTRADA)) return null
  const melhor = Math.max(...scores)
  if (melhor < 0.7) return null
  const i = scores.indexOf(melhor)
  const mapa = mapas.subarray(i * TOTAL, (i + 1) * TOTAL)
  if (!mapa.every(Number.isFinite)) return null
  const passo = ENTRADA / GRADE
  const alvo = Math.floor(ponto.y / passo) * GRADE + Math.floor(ponto.x / passo)
  if (mapa[alvo] <= 0) return null
  const fila = [alvo], usado = new Uint8Array(TOTAL)
  usado[alvo] = 1
  let robustos = 0
  // Só a componente conexa do clique. Bordas cortadas pela foto ou pelo preenchimento não são contornos fechados.
  for (let j = 0; j < fila.length; j++) {
    const p = fila[j], x = p % GRADE, y = Math.floor(p / GRADE)
    if (x === 0 || y === 0 || (x + 1) * passo >= w || (y + 1) * passo >= h) return null
    if (mapa[p] > 1) robustos++
    for (const vizinho of [p - 1, p + 1, p - GRADE, p + GRADE]) {
      if (!usado[vizinho] && mapa[vizinho] > 0) { usado[vizinho] = 1; fila.push(vizinho) }
    }
  }
  if (fila.length < 16 || fila.length * passo ** 2 > w * h / 2 || robustos < fila.length * 0.75) return null
  // Traçar somente os segmentos da fronteira, no espaço da imagem redimensionada.
  const d: string[] = []
  for (const p of fila) {
    const x = (p % GRADE) * passo, y = Math.floor(p / GRADE) * passo
    if (!usado[p - 1]) d.push(`M${x} ${y}v${passo}`)
    if (!usado[p + 1]) d.push(`M${x + passo} ${y}v${passo}`)
    if (!usado[p - GRADE]) d.push(`M${x} ${y}h${passo}`)
    if (!usado[p + GRADE]) d.push(`M${x} ${y + passo}h${passo}`)
  }
  return d.join('')
}
