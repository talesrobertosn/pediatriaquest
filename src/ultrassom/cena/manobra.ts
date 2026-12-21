import type { Vec3 } from '../motor/math'
import type { ClassVolume } from '../motor/volume'
import { TECIDO } from './tecidos'
import { ROTULO } from './voxelizar'

/**
 * Manobras dinâmicas (Etapa G6, 03/12/2026). O volume é parado (as malhas do atlas numa só posição); a manobra
 * desloca as estruturas que se mexem nela (o tálus na gaveta anterior, a tíbia no estresse em valgo, o nervo ulnar
 * saindo do sulco, os fibulares por cima do maléolo, o úmero com o manguito subindo para o acrômio) de uma fração do
 * deslocamento total. O lugar de onde a estrutura saiu fica com gordura e fáscia (o septo); para onde ela vai, ela
 * cobre o que havia. Desfazer devolve cada voxel ao que era.
 */
export interface Movimento {
  /** Ids do atlas que andam juntos. */
  ids: string[]
  /** O deslocamento total, em mm do atlas (x para a esquerda do paciente, y para trás, z para cima). */
  mm: Vec3
  /** Só a parte entre estas alturas (mm do atlas): o tendão atrás do maléolo, não o ventre na perna. */
  z?: [number, number]
}

export function aplicarManobra(volume: ClassVolume, rotulos: Uint8Array, ids: readonly string[], movimentos: readonly Movimento[], fracao: number): () => void {
  const [nx, ny, nz] = volume.dims
  const s = volume.spacing[0]
  const nxy = nx * ny
  const d = volume.data
  const idx: number[] = []
  const velhoC: number[] = []
  const velhoR: number[] = []
  const marcado = new Uint8Array(d.length)
  const guardar = (i: number) => {
    if (marcado[i]) return
    marcado[i] = 1
    idx.push(i)
    velhoC.push(d[i])
    velhoR.push(rotulos[i])
  }
  for (const m of movimentos) {
    const alvo = new Set(m.ids.map((id) => ids.indexOf(id) + 1).filter((r) => r > 0))
    if (!alvo.size) continue
    // Atlas → motor: x e y trocam de sinal; em voxels inteiros.
    const di = Math.round((-m.mm[0] * fracao) / s)
    const dj = Math.round((-m.mm[1] * fracao) / s)
    const dk = Math.round((m.mm[2] * fracao) / s)
    if (!di && !dj && !dk) continue
    const k0 = m.z ? Math.max(0, Math.floor((m.z[0] - volume.origin[2]) / s)) : 0
    const k1 = m.z ? Math.min(nz - 1, Math.ceil((m.z[1] - volume.origin[2]) / s)) : nz - 1
    const fonte: number[] = []
    for (let k = k0; k <= k1; k++) {
      for (let p = k * nxy, fim = p + nxy; p < fim; p++) if (alvo.has(rotulos[p])) fonte.push(p)
    }
    const c = Uint8Array.from(fonte, (p) => d[p])
    const r = Uint8Array.from(fonte, (p) => rotulos[p])
    // Sai: o lugar vazio vira gordura e fáscia.
    for (const p of fonte) {
      guardar(p)
      d[p] = TECIDO.septo
      rotulos[p] = ROTULO.septo
    }
    // Chega: a estrutura cobre o que estava lá (menos a pele e o que fica fora do corpo).
    fonte.forEach((p, n) => {
      const i = p % nx + di, j = Math.floor(p / nx) % ny + dj, k = Math.floor(p / nxy) + dk
      if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return
      const q = i + nx * (j + ny * k)
      if (d[q] === TECIDO.fora || d[q] === TECIDO.pele) return
      guardar(q)
      d[q] = c[n]
      rotulos[q] = r[n]
    })
  }
  return () => {
    for (let n = idx.length - 1; n >= 0; n--) {
      d[idx[n]] = velhoC[n]
      rotulos[idx[n]] = velhoR[n]
    }
  }
}
