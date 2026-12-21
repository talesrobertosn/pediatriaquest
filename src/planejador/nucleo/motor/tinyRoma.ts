import { vec, type Vec } from '../geometria'

export const L = 192, A = 320
export type Campo = Float32Array
export type Proposta = { id: string; p: Vec }

// Cada pixel traz x e y normalizados (align_corners=false) e a certeza do pareamento.
// Os filtros abaixo são técnicos, em pixels da rede. Não são limites clínicos.
function ler(campo: Campo, x: number, y: number) {
  if (!(x >= 0 && x <= L - 1 && y >= 0 && y <= A - 1)) return
  const i = (Math.round(y) * L + Math.round(x)) * 3
  if (!(campo[i + 2] >= 0.35 && campo[i + 2] <= 1)) return
  const u = (campo[i] + 1) * L / 2 - 0.5, v = (campo[i + 1] + 1) * A / 2 - 0.5
  if (u >= 0 && u <= L - 1 && v >= 0 && v <= A - 1) return vec(u, v)
}

function reciproco(ida: Campo, volta: Campo, x: number, y: number) {
  const q = ler(ida, x, y)
  const r = q && ler(volta, q.x, q.y)
  if (r && Math.hypot(r.x - x, r.y - y) <= 3) return q
}

export function cobertura(ida: Campo, volta: Campo) {
  if ([ida, volta].some(c => c.length !== L * A * 3)) return 0
  let bons = 0
  for (let y = 4; y < A; y += 8) for (let x = 4; x < L; x += 8) {
    if (reciproco(ida, volta, x, y)) bons++
  }
  return bons / (L * A / 64)
}

export function transferir(ida: Campo, volta: Campo, marcos: Record<string, Vec>, largura: number, altura: number, espelho: boolean): Proposta[] {
  if (cobertura(ida, volta) < 0.05 || !(largura > 0 && altura > 0)) return []
  const propostas: Proposta[] = []
  for (const [id, origem] of Object.entries(marcos)) {
    const x = origem.x * L - 0.5, y = origem.y * A - 0.5
    const centro = reciproco(ida, volta, x, y)
    if (!centro) continue
    let somaX = 0, somaY = 0, n = 0
    for (const dx of [-3, 0, 3]) for (const dy of [-3, 0, 3]) {
      const q = reciproco(ida, volta, x + dx, y + dy)
      if (!q || Math.hypot(q.x - dx - centro.x, q.y - dy - centro.y) > 3) continue
      somaX += q.x - dx
      somaY += q.y - dy
      n++
    }
    if (n < 5) continue
    const u = (somaX / n + 0.5) / L, v = (somaY / n + 0.5) / A
    if (u > 0 && u < 1 && v > 0 && v < 1) propostas.push({ id, p: vec((espelho ? 1 - u : u) * largura, v * altura) })
  }
  return propostas
}
