import type { Vec } from '../geometria'

/** Entrada da U-Net de YouOnlyLiftOnce. A fíbula fica à esquerda no referencial da rede. */
export const L = 128, A = 1024
export type Centro = 'quadril' | 'joelhoFemur' | 'joelhoTibia' | 'tornozelo'
export type Centros = Partial<Record<Centro, Vec>>
export type Filme = 'panoramica' | 'curto'

// Limites em pixels da grade da rede, sem significado clínico. Um membro por análise.
// O recorte curto ocupa somente a janela do joelho, com margens pretas fora dela.
export function janelaAP(filme: Filme, w: number, h: number) {
  const r = w / h
  if (!(w > 0 && h > 0 && Number.isFinite(r))) return null
  if (filme === 'curto') return r >= 0.45 && r <= 1.35 ? { y: 456, altura: 192 } : null
  return r >= 0.07 && r <= 0.24 ? { y: 0, altura: A } : null
}

export function mascaraAP(mapas: Float32Array) {
  const n = L * A
  if (mapas.length !== n * 3) throw Error('Dimensões inesperadas na segmentação.')
  const m = new Uint8Array(n)
  for (let i = 0; i < n; ++i) {
    const t = mapas[i], f = mapas[n + i], fundo = mapas[2 * n + i]
    m[i] = t > f && t > fundo ? 0 : f > t && f > fundo ? 1 : 2
  }
  return m
}

interface Linha { y: number; x: number; largura: number; direita: number }
function linhas(m: Uint8Array, classe: number, ini: number, fim: number) {
  const lista: Linha[] = []
  for (let y = ini; y < fim; ++y) {
    let a = L, b = -1, n = 0
    for (let x = 0; x < L; x++) if (m[y * L + x] === classe) {
      a = Math.min(a, x)
      b = x
      n++
    }
    if (n >= 8 && n > (b - a) * 0.65) lista.push({ y, x: (a + b) / 2, largura: b - a + 1, direita: b })
  }
  return lista
}
const larga = (l: Linha[]) => l.reduce((a, b) => a.largura > b.largura ? a : b)
function continua(l: Linha[]) {
  return l.length > 20 && l.length >= (l[l.length - 1].y - l[0].y) * 0.94
}

/** Candidatos para conferência individual. Nenhum ponto é confirmado pela rede.
 * Usa a incisura e as espinhas na vizinhança central dos dois contornos.
 * Nos extremos, procura a cabeça arredondada medial e o pilão acima do maléolo.
 */
export function centrosAP(m: Uint8Array, filme: Filme, w: number, h: number, espelho = false): Centros {
  const j = janelaAP(filme, w, h)
  if (!j || m.length !== L * A) return {}
  const f = linhas(m, 1, j.y, j.y + j.altura)
  if (!continua(f)) return {}
  const yf = f[f.length - 1].y
  // No recorte curto, a borda superior da imagem pode ser confundida com a tíbia.
  const t = linhas(m, 0, filme === 'curto' ? yf - 12 : j.y, j.y + j.altura)
  if (!continua(t)) return {}
  const yt = t[0].y
  if (yt < 400 || yf > 680 || Math.abs(yt - yf) > 16) return {}
  if (filme === 'panoramica' && (f.length < 190 || t.length < 170)) return {}
  const condilos = larga(f.slice(-36)), plato = larga(t.slice(0, 26))
  if ([condilos, plato].some(l => l.largura < 32 || l.largura > 100 || l.direita >= L - 1 || l.direita < l.largura)) return {}
  if (Math.abs(condilos.x - plato.x) > 13 || Math.abs(condilos.largura - plato.largura) > 24) return {}
  const projetar = (x: number, y: number): Vec => ({
    x: (espelho ? L - x - 0.5 : x + 0.5) * w / L,
    y: (y - j.y + 0.5) * h / j.altura,
  })
  const xc = Math.round((condilos.x + plato.x) / 2)
  const borda = (classe: number, de: number, ate: number, passo: number) => {
    for (let y = de; y !== ate; y += passo) {
      let n = 0
      for (let x = xc - 4; x <= xc + 4; ++x) if (m[y * L + x] === classe) n++
      if (n >= 5) return y
    }
  }
  const jf = borda(1, yf, yf - 20, -1), jt = borda(0, yt, yt + 20, 1)
  if (jf === undefined || jt === undefined || jt <= jf || jt - jf > 12) return {}
  // A largura máxima do platô pode incluir a fíbula. Priorizar o eixo comum
  // dos dois contornos, sem confundir o pico de uma espinha com o centro.
  const eixoArticular = (condilos.x + plato.x) / 2
  const candidatos: Centros = {
    joelhoFemur: projetar((condilos.x + eixoArticular) / 2, jf),
    joelhoTibia: projetar(eixoArticular, jt),
  }
  if (filme === 'curto') return candidatos
  const topo = f[0], c = f.slice(0, 42)
  const direita = Math.max(...c.map(l => l.direita))
  const eixo = f[Math.floor(f.length / 2)].x
  const raio = direita - topo.x
  if (topo.y > 6 && direita < L - 2 && raio >= 11 && raio <= 26 && topo.x > eixo + 6) {
    const arco = c.filter(l => l.direita >= direita - 1)
    const y = (arco[0].y + arco[arco.length - 1].y) / 2
    if (y - topo.y >= 9 && y - topo.y <= 24) candidatos.quadril = projetar(direita - (y - topo.y), y)
  }
  const distal = t[t.length - 1]
  const pilao = larga(t.slice(-20))
  if (distal.y < A - 2 && pilao.largura >= 24 && pilao.largura < plato.largura && pilao.direita < L - 1 && pilao.direita >= pilao.largura) {
    const colo = t[t.length - 22]
    const x = Math.round((colo.x + pilao.x) / 2)
    for (let y = distal.y; y >= distal.y - 16; --y) {
      if (m[y * L + x] === 0) { candidatos.tornozelo = projetar(x, y); break }
    }
  }
  return candidatos
}
