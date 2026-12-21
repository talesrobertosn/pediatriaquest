import type { ClassVolume } from '../motor/volume'
import type { Vec3 } from '../motor/math'
import { TECIDO } from './tecidos'

/**
 * A veia que colapsa com a pressão do transdutor (Etapa 2 do ultrassom, 04/12/2026).
 *
 * O motor do Insonate só usa a pressão para afastar o gás das alças (e afunda a face 12 mm na parede do abdome,
 * o que no ombro cortaria a pele), então a compressão da veia é feita aqui, no volume, antes de cada quadro: sob a
 * face do transdutor, a luz de cada veia encolhe ao longo do feixe, as paredes se aproximam e o tecido de cima e de
 * baixo ocupa o lugar. Com pressão firme, a veia superficial vira só a linha das paredes encostadas; a artéria
 * do lado não muda. Depois do quadro, `desfazer` devolve o volume como era.
 *
 * O quanto cada veia cede com a profundidade é desenho, sem medida: ver docs/ultrassom/REVISAR.md.
 */

export interface PlanoCompressao {
  origin: Vec3
  beam: Vec3
  lateral: Vec3
  elevation: Vec3
}

/** Até onde, a partir do plano do corte, a veia sente a face do transdutor (mm): a espessura do feixe e um pouco. */
const MEIA_ESPESSURA_MM = 3
/** Metade da face do linear, mm, com folga. */
const MEIA_FACE_MM = 21

/** Os voxels de veia (luz e parede de um rótulo de veia): a lista que a compressão percorre. */
export function voxelsDeVeia(volume: ClassVolume, rotulos: Uint8Array, ehVeia: Uint8Array): Int32Array {
  const dados = volume.data
  let n = 0
  for (let i = 0; i < dados.length; i++) if (ehVeia[rotulos[i]] && (dados[i] === TECIDO.veia || dados[i] === TECIDO.parede)) n++
  const lista = new Int32Array(n)
  n = 0
  for (let i = 0; i < dados.length; i++) if (ehVeia[rotulos[i]] && (dados[i] === TECIDO.veia || dados[i] === TECIDO.parede)) lista[n++] = i
  return lista
}

/**
 * Quanto a veia cede: toda até ~2 cm da pele, e cada vez menos mais fundo (o tecido em cima segura parte da força),
 * até a metade a 4,5 cm.
 */
export function cedeNaProfundidade(dMm: number): number {
  return Math.max(0.5, Math.min(1, 1.4 - dMm / 50))
}

/**
 * Comprime as veias sob o transdutor, no próprio volume, e devolve a função que desfaz. `pressao` vai de 0 (só
 * encostado) a 1 (firme).
 */
export function comprimirVeias(
  volume: ClassVolume,
  rotulos: Uint8Array,
  veias: Int32Array,
  plano: PlanoCompressao,
  pressao: number,
  profundidadeMm: number,
): () => void {
  const p = Math.max(0, Math.min(1, pressao))
  if (p <= 0 || veias.length === 0) return () => {}
  const [nx, ny, nz] = volume.dims
  const nxy = nx * ny
  const [sx, sy, sz] = volume.spacing
  const [ox, oy, oz] = volume.origin
  const dados = volume.data
  const { origin: o, beam: f, lateral: l, elevation: el } = plano
  const passo = Math.min(sx, sy, sz) / 2

  const indiceEm = (x: number, y: number, z: number): number => {
    const i = Math.round((x - ox) / sx), j = Math.round((y - oy) / sy), k = Math.round((z - oz) / sz)
    if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return -1
    return i + nx * j + nxy * k
  }

  // Primeiro decide tudo no volume intacto; depois escreve.
  const mudar: number[] = []
  for (let q = 0; q < veias.length; q++) {
    const i = veias[q]
    const x = ox + (i % nx) * sx, y = oy + (Math.floor(i / nx) % ny) * sy, z = oz + Math.floor(i / nxy) * sz
    const rx = x - o[0], ry = y - o[1], rz = z - o[2]
    if (Math.abs(rx * el[0] + ry * el[1] + rz * el[2]) > MEIA_ESPESSURA_MM) continue
    if (Math.abs(rx * l[0] + ry * l[1] + rz * l[2]) > MEIA_FACE_MM) continue
    const d = rx * f[0] + ry * f[1] + rz * f[2]
    if (d < 0 || d > profundidadeMm + MEIA_ESPESSURA_MM) continue
    const r = rotulos[i]
    // Quanto de veia há acima (para a pele) e abaixo, ao longo do feixe.
    let acima = 0
    while (acima < 25) {
      const j = indiceEm(x - f[0] * (acima + passo), y - f[1] * (acima + passo), z - f[2] * (acima + passo))
      if (j < 0 || rotulos[j] !== r) break
      acima += passo
    }
    let abaixo = 0
    while (abaixo < 25) {
      const j = indiceEm(x + f[0] * (abaixo + passo), y + f[1] * (abaixo + passo), z + f[2] * (abaixo + passo))
      if (j < 0 || rotulos[j] !== r) break
      abaixo += passo
    }
    const meiaAltura = (acima + abaixo) / 2 + passo
    // Posição do voxel em relação ao meio da veia, ao longo do feixe (positivo = mais fundo).
    const s = (acima - abaixo) / 2
    const resta = meiaAltura * (1 - p * cedeNaProfundidade(d))
    // As paredes encostadas ainda deixam uma linha (meio voxel para cada lado do meio).
    const faixa = Math.max(resta, sx * 0.55)
    if (Math.abs(s) <= faixa) {
      // Dentro do que sobra: a borda nova de cima e de baixo é parede.
      if (Math.abs(s) > resta - sx && dados[i] !== TECIDO.parede) mudar.push(i, TECIDO.parede, r)
      continue
    }
    // Fora: o tecido logo acima (ou abaixo) da veia ocupa o lugar.
    const t = s < 0 ? -(acima + passo * 2) : abaixo + passo * 2
    const j = indiceEm(x + f[0] * t, y + f[1] * t, z + f[2] * t)
    if (j < 0) continue
    mudar.push(i, dados[j], rotulos[j])
  }

  const antes = new Uint8Array((mudar.length / 3) * 2)
  for (let k = 0, m = 0; k < mudar.length; k += 3, m += 2) {
    const i = mudar[k]
    antes[m] = dados[i]
    antes[m + 1] = rotulos[i]
    dados[i] = mudar[k + 1]
    rotulos[i] = mudar[k + 2]
  }
  return () => {
    for (let k = 0, m = 0; k < mudar.length; k += 3, m += 2) {
      const i = mudar[k]
      dados[i] = antes[m]
      rotulos[i] = antes[m + 1]
    }
  }
}
