/**
 * Os nomes escritos no corte (04/12/2026, pedido do Tales: "as estruturas com o nome escrito já por definição"). Cada
 * estrutura ganha o nome curto dentro dela, se couber; senão do lado, com uma linha fina até ela. Sem sobreposição:
 * quando o corte está cheio, ficam os mais importantes (o alvo do corte, nervos, vasos) e somem os menores.
 */

export interface NomeParaPor {
  texto: string
  /** Ponto dentro da estrutura, em pixels do canvas dos nomes. */
  x: number
  y: number
  /** Raio livre em volta do ponto, em pixels. */
  raio: number
  /** Menor vem antes. */
  prioridade: number
}

export interface NomePosto {
  texto: string
  /** Centro do texto. */
  cx: number
  cy: number
  largura: number
  altura: number
  /** Ponto na estrutura, quando o nome está do lado (com linha até ele). */
  ancora: { x: number; y: number } | null
  prioridade: number
}

interface Caixa { x0: number; y0: number; x1: number; y1: number }
const cruza = (a: Caixa, b: Caixa) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1

/**
 * Distribui os nomes. `medir` dá a largura do texto em pixels; `altura` é a altura de uma linha; `limites` é a área
 * onde o texto pode ficar (a imagem, menos as bordas). `ocupado`: caixas já tomadas (o marcador, a escala).
 */
export function distribuirNomes(
  nomes: NomeParaPor[],
  medir: (t: string) => number,
  altura: number,
  limites: Caixa,
  ocupado: Caixa[] = [],
  maximo = Infinity,
): NomePosto[] {
  const postos: NomePosto[] = []
  const tomadas = [...ocupado]
  const folga = altura * 0.18
  // Os pontos de todas as estruturas: um nome de fora não cobre o ponto de outra.
  const pontos = nomes.map((n) => ({ x: n.x, y: n.y }))
  const livre = (c: Caixa, propria: number) =>
    c.x0 >= limites.x0 && c.y0 >= limites.y0 && c.x1 <= limites.x1 && c.y1 <= limites.y1 &&
    !tomadas.some((t) => cruza(c, t)) &&
    !pontos.some((p, k) => k !== propria && p.x > c.x0 && p.x < c.x1 && p.y > c.y0 && p.y < c.y1)
  const ordem = nomes.map((n, i) => ({ n, i })).sort((a, b) => a.n.prioridade - b.n.prioridade)
  for (const { n, i } of ordem) {
    if (postos.length >= maximo) break
    const w = medir(n.texto) + 2 * folga
    const h = altura + folga
    const caixaEm = (cx: number, cy: number): Caixa => ({ x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 })
    // Dentro: o texto cabe no círculo livre da estrutura (com uma pequena tolerância na largura).
    if (w / 2 <= n.raio * 1.25 && h / 2 <= n.raio) {
      const c = caixaEm(n.x, n.y)
      if (livre(c, i)) {
        tomadas.push(c)
        postos.push({ texto: n.texto, cx: n.x, cy: n.y, largura: w, altura: h, ancora: null, prioridade: n.prioridade })
        continue
      }
    }
    // Do lado: oito direções, três distâncias; a primeira que cabe.
    let posto: NomePosto | null = null
    for (const dist of [n.raio + h * 0.6, n.raio + h * 1.6, n.raio + h * 2.8]) {
      for (const ang of [0, 180, 315, 225, 45, 135, 270, 90]) {
        const r = (ang * Math.PI) / 180
        const dx = Math.cos(r), dy = Math.sin(r)
        // A borda do texto mais perto da estrutura fica na distância pedida.
        const cx = n.x + dx * (dist + (Math.abs(dx) * w) / 2)
        const cy = n.y + dy * (dist + (Math.abs(dy) * h) / 2)
        const c = caixaEm(cx, cy)
        if (!livre(c, i)) continue
        posto = { texto: n.texto, cx, cy, largura: w, altura: h, ancora: { x: n.x, y: n.y }, prioridade: n.prioridade }
        tomadas.push(c)
        break
      }
      if (posto) break
    }
    if (posto) postos.push(posto)
  }
  return postos
}

/** O ponto da borda da caixa do nome onde a linha até a estrutura encosta. */
export function pontaDaLinha(p: NomePosto): { x: number; y: number } {
  if (!p.ancora) return { x: p.cx, y: p.cy }
  const dx = p.ancora.x - p.cx, dy = p.ancora.y - p.cy
  const sx = dx ? p.largura / 2 / Math.abs(dx) : Infinity
  const sy = dy ? p.altura / 2 / Math.abs(dy) : Infinity
  const s = Math.min(sx, sy, 1)
  return { x: p.cx + dx * s, y: p.cy + dy * s }
}

export type TipoDeRegiao = 'tronco' | 'punho' | 'membro'

/**
 * A palavra de orientação de uma direção no corpo, em coordenadas do motor (+x: direita do paciente, +y: anterior,
 * +z: cranial). `ladoDireito`: o membro é o direito (o lateral é +x). Sem direção dominante clara, vazio.
 */
export function palavraDaDirecao(d: readonly [number, number, number], tipo: TipoDeRegiao, ladoDireito: boolean): string {
  const [x, y, z] = d
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z)
  const m = Math.max(ax, ay, az)
  if (m < 0.5) return ''
  if (m === az) return tipo === 'tronco' ? (z > 0 ? 'cranial' : 'caudal') : z > 0 ? 'proximal' : 'distal'
  if (m === ay) return tipo === 'punho' ? (y > 0 ? 'palmar' : 'dorsal') : y > 0 ? 'anterior' : 'posterior'
  if (tipo === 'tronco') return x > 0 ? 'direita' : 'esquerda'
  const lateral = ladoDireito ? x > 0 : x < 0
  if (tipo === 'punho') return lateral ? 'radial' : 'ulnar'
  return lateral ? 'lateral' : 'medial'
}
