/**
 * Onde escrever o nome de cada estrutura do corte. Parte das chaves do corte anatômico (a mesma votação do toque):
 * numa grade de células, cada estrutura fica com o maior pedaço contínuo, e o ponto do nome é a célula mais longe da
 * borda desse pedaço (num tendão em C ou num osso comprido, o centro de massa cairia fora ou na beira).
 */

/** Um nome a escrever: a chave do corte (rótulo << 8 | classe), o ponto e quanto cabe em volta dele. */
export interface PontoDeRotulo {
  chave: number
  /** Fração da largura e da altura da imagem. */
  x: number
  y: number
  /** Raio do maior círculo que cabe na estrutura em volta do ponto, em fração da largura. */
  raio: number
  /** Fração da imagem ocupada pela estrutura (todos os pedaços). */
  area: number
}

/** Lado da célula da grade, em pixels da imagem. */
const CELULA = 4

export function pontosDosRotulos(chaves: Int32Array, W: number, H: number): PontoDeRotulo[] {
  const gw = Math.max(1, Math.floor(W / CELULA)), gh = Math.max(1, Math.floor(H / CELULA))
  const n = gw * gh
  // A chave de cada célula: a do pixel do meio.
  const grade = new Int32Array(n)
  for (let j = 0; j < gh; j++) {
    const y = Math.min(H - 1, j * CELULA + (CELULA >> 1))
    for (let i = 0; i < gw; i++) grade[j * gw + i] = chaves[y * W + Math.min(W - 1, i * CELULA + (CELULA >> 1))]
  }
  // Pedaços contínuos (vizinhança de 4), por preenchimento.
  const pedaco = new Int32Array(n).fill(-1)
  const fila = new Int32Array(n)
  const maior = new Map<number, { id: number; tamanho: number }>()
  const total = new Map<number, number>()
  let ids = 0
  for (let s = 0; s < n; s++) {
    const c = grade[s]
    if (c < 0 || pedaco[s] >= 0) continue
    const id = ids++
    let ini = 0, fim = 0
    fila[fim++] = s
    pedaco[s] = id
    while (ini < fim) {
      const p = fila[ini++]
      const i = p % gw, j = (p - i) / gw
      const viz = [i > 0 ? p - 1 : -1, i + 1 < gw ? p + 1 : -1, j > 0 ? p - gw : -1, j + 1 < gh ? p + gw : -1]
      for (const q of viz) if (q >= 0 && pedaco[q] < 0 && grade[q] === c) { pedaco[q] = id; fila[fim++] = q }
    }
    total.set(c, (total.get(c) ?? 0) + fim)
    const m = maior.get(c)
    if (!m || fim > m.tamanho) maior.set(c, { id, tamanho: fim })
  }
  // Distância até a borda do pedaço (chanfro 3-4, duas passadas); a borda da imagem também conta como borda.
  const dist = new Float32Array(n)
  const GRANDE = 1e9
  for (let s = 0; s < n; s++) dist[s] = grade[s] < 0 ? 0 : GRANDE
  const passo = (s: number, q: number, custo: number) => {
    const d = (pedaco[q] === pedaco[s] ? dist[q] : 0) + custo
    if (d < dist[s]) dist[s] = d
  }
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const s = j * gw + i
    if (dist[s] === 0) continue
    if (i === 0 || j === 0 || i === gw - 1 || j === gh - 1) { dist[s] = 3; continue }
    passo(s, s - 1, 3); passo(s, s - gw, 3); passo(s, s - gw - 1, 4); passo(s, s - gw + 1, 4)
  }
  for (let j = gh - 1; j >= 0; j--) for (let i = gw - 1; i >= 0; i--) {
    const s = j * gw + i
    if (dist[s] === 0 || i === 0 || j === 0 || i === gw - 1 || j === gh - 1) continue
    passo(s, s + 1, 3); passo(s, s + gw, 3); passo(s, s + gw + 1, 4); passo(s, s + gw - 1, 4)
  }
  // O ponto de cada estrutura: a célula mais funda do maior pedaço.
  const melhor = new Map<number, { s: number; d: number }>()
  for (let s = 0; s < n; s++) {
    const c = grade[s]
    if (c < 0) continue
    const m = maior.get(c)
    if (!m || pedaco[s] !== m.id) continue
    const b = melhor.get(c)
    if (!b || dist[s] > b.d) melhor.set(c, { s, d: dist[s] })
  }
  const pontos: PontoDeRotulo[] = []
  for (const [chave, { s, d }] of melhor) {
    const i = s % gw, j = (s - i) / gw
    pontos.push({
      chave,
      x: ((i + 0.5) * CELULA) / W,
      y: ((j + 0.5) * CELULA) / H,
      raio: ((d / 3) * CELULA) / W,
      area: (total.get(chave) ?? 0) / n,
    })
  }
  return pontos
}

/** Nome curto para escrever no corte; o nome inteiro continua no toque. */
export function nomeCurto(nome: string): string {
  let t = nome
    .replace(/^Tendão do músculo /, 't. ')
    .replace(/^Tendão do /, 't. ')
    .replace(/^Músculo /, 'm. ')
    .replace(/^Músculos /, 'mm. ')
    .replace(/^Nervo /, 'n. ')
    .replace(/^Nervos /, 'nn. ')
    .replace(/^Artéria /, 'a. ')
    .replace(/^Veia /, 'v. ')
    .replace(/^Veias /, 'vv. ')
    .replace(/^Ligamento /, 'lig. ')
    .replace(/^Cartilagem articular.*/, 'cartilagem')
    .replace(/^Tecido subcutâneo$/, 'subcutâneo')
    .replace(/^Gordura e fáscia entre os músculos$/, 'fáscia')
    .replace(/^Pele$/, 'pele')
  // As mesmas palavras no meio do nome.
  t = t.replace(/\b[Nn]ervo /g, 'n. ').replace(/\b[Aa]rtéria /g, 'a. ').replace(/\b[Vv]eia /g, 'v. ').replace(/\b[Rr]amo /g, 'r. ')
    .replace(/\bmúsculo /g, 'm. ').replace(/\b[Ll]igamento /g, 'lig. ').replace(/\bsuperficial\b/g, 'superf.').replace(/\bprofund[oa]\b/g, 'prof.')
  // O lado já está na tela; "esquerdo" e "direito" só ocupam lugar.
  t = t.replace(/ (direito|esquerdo|direita|esquerda)$/, '')
  t = t.replace(/\b(cabeça) /, 'cab. ').replace(/\bproximal\b/, 'prox.').replace(/\bsuperficial\b/, 'superf.').replace(/\bprofundo\b/, 'prof.')
  return t
}
