import type { CaixaCena } from '../cena/voxelizar'

/**
 * Giro da região (Etapa G, 04/12/2026). A pele do simulador é um cilindro em volta do eixo vertical do atlas: o
 * transdutor anda em volta do membro, nunca por baixo dele. O pé fica deitado, com a sola para baixo; girado 90° em
 * volta do eixo x (de lado a lado), o eixo do pé fica vertical e a sola vira para trás, onde a pele alcança. As
 * malhas giram antes do volume e do 3D; a caixa, a câmera e os recortes dos cortes ficam no espaço girado (os
 * recortes passam por girarRecorte, escritos no atlas original). Só giros de 90° em 90° (uma caixa continua caixa).
 */
export interface Giro {
  /** Graus em volta do eixo x do atlas (múltiplo de 90). */
  graus: number
  /** O centro do giro (mm do atlas). */
  centro: [number, number, number]
}

type V3 = [number, number, number]

export function girarPonto(g: Giro, p: readonly number[]): V3 {
  const r = (g.graus * Math.PI) / 180
  const c = Math.round(Math.cos(r) * 1e9) / 1e9, s = Math.round(Math.sin(r) * 1e9) / 1e9
  const y = p[1] - g.centro[1], z = p[2] - g.centro[2]
  return [p[0], g.centro[1] + y * c - z * s, g.centro[2] + y * s + z * c]
}

/** Uma cópia das posições (x, y, z em sequência), giradas. */
export function girarPosicoes(g: Giro, pos: ArrayLike<number>): Float32Array {
  const saida = new Float32Array(pos.length)
  for (let i = 0; i < pos.length; i += 3) saida.set(girarPonto(g, [pos[i], pos[i + 1], pos[i + 2]]), i)
  return saida
}

function caixaGirada(g: Giro, min: readonly number[], max: readonly number[]): { min: V3; max: V3 } {
  const cantos: V3[] = []
  for (const x of [min[0], max[0]]) for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) cantos.push(girarPonto(g, [x, y, z]))
  const lo = [0, 1, 2].map((k) => Math.min(...cantos.map((c) => c[k]))) as V3
  const hi = [0, 1, 2].map((k) => Math.max(...cantos.map((c) => c[k]))) as V3
  return { min: lo, max: hi }
}

/** A caixa do volume no espaço girado, a partir da caixa no atlas original. */
export function girarCaixa(g: Giro, c: CaixaCena): CaixaCena {
  return { ...c, ...caixaGirada(g, c.min, c.max) }
}

type Recorte = { x?: [number, number]; y?: [number, number]; z?: [number, number] }

/** O recorte de um corte, escrito no atlas original, no espaço girado (os eixos que faltam ficam abertos). */
export function girarRecorte(g: Giro, r: Recorte): Recorte {
  const L = 1e6
  const de = [r.x?.[0] ?? -L, r.y?.[0] ?? -L, r.z?.[0] ?? -L], ate = [r.x?.[1] ?? L, r.y?.[1] ?? L, r.z?.[1] ?? L]
  const { min, max } = caixaGirada(g, de, ate)
  const saida: Recorte = {}
  const eixos = ['x', 'y', 'z'] as const
  eixos.forEach((e, k) => { if (Math.abs(min[k]) < L / 2 || Math.abs(max[k]) < L / 2) saida[e] = [Math.max(min[k], -L / 2), Math.min(max[k], L / 2)] })
  return saida
}
