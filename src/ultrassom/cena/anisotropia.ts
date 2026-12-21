import type { ClassVolume } from '../motor/volume'
import { TECIDO } from './tecidos'

/**
 * Anisotropia do tendão e do ligamento (Etapa 3 do ultrassom, 04/12/2026).
 *
 * As fibras de colágeno devolvem o eco ao transdutor só quando o feixe bate quase perpendicular a elas; inclinado
 * alguns graus, o tendão normal fica hipoecoico e parece lesão. O motor do Insonate não sabe a direção das fibras,
 * então, como a compressão das veias, isso é feito no volume antes de cada quadro: o eixo de cada tendão e
 * ligamento é medido uma vez (o mesmo campo dos nervos) e, sob a face do transdutor, quem está fora do ângulo troca
 * de tecido até o quadro seguinte. Entre os dois limites a troca é parcial, sorteada por voxel (a transição
 * salpicada que se vê no exame).
 *
 * Os ângulos são de desenho, sem fonte: ver docs/ultrassom/REVISAR.md.
 */

/** Até este desvio da perpendicular (graus) o tendão fica todo brilhante; a partir do outro, todo escuro. */
export const ANISOTROPIA_INICIO_GRAUS = 10
export const ANISOTROPIA_TOTAL_GRAUS = 22

const MEIA_ESPESSURA_MM = 3
/** O eixo das fibras é medido por bloco desta aresta, com a vizinhança de ±2 blocos (janela de 20 mm). */
const BLOCO_MM = 4
/** Na lâmina, só parte da inclinação cai no sentido das fibras. */
const FATOR_LAMINA = 0.7
const VIZINHANCA = 2
/** Lâmina (manguito, aponeurose): o segundo eixo quase do tamanho do primeiro; a direção das fibras fica incerta. */
const LIMIAR_LAMINA = 0.55

export interface Fibras {
  /** Os voxels de tendão e de ligamento (índices no volume). */
  lista: Int32Array
  /**
   * Por voxel da lista: o vetor a comparar com o feixe e o peso. Fita: o eixo das fibras, peso 1 (o seno do desvio é
   * |feixe · eixo|). Lâmina: a normal dela, peso negativo (o seno vem do ângulo entre o feixe e a normal, atenuado,
   * porque só a inclinação no sentido das fibras escurece e esse sentido não se sabe).
   */
  vetor: Float32Array
  lamina: Uint8Array
}

const ehFibra = (c: number) => c === TECIDO.tendao || c === TECIDO.ligamento

/** Autovetores da covariância 3 × 3 (Jacobi): colunas em ordem decrescente de autovalor. */
function autovetores(c: number[]): { vals: number[]; vecs: number[][] } {
  const a = [[c[0], c[1], c[2]], [c[1], c[3], c[4]], [c[2], c[4], c[5]]]
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
  for (let volta = 0; volta < 12; volta++) {
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
      if (Math.abs(a[p][q]) < 1e-12) continue
      const th = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p])
      const cs = Math.cos(th), sn = Math.sin(th)
      for (let k = 0; k < 3; k++) {
        const akp = a[k][p], akq = a[k][q]
        a[k][p] = cs * akp - sn * akq; a[k][q] = sn * akp + cs * akq
      }
      for (let k = 0; k < 3; k++) {
        const apk = a[p][k], aqk = a[q][k]
        a[p][k] = cs * apk - sn * aqk; a[q][k] = sn * apk + cs * aqk
      }
      for (let k = 0; k < 3; k++) {
        const vkp = v[k][p], vkq = v[k][q]
        v[k][p] = cs * vkp - sn * vkq; v[k][q] = sn * vkp + cs * vkq
      }
    }
  }
  const ordem = [0, 1, 2].sort((i, j) => a[j][j] - a[i][i])
  return { vals: ordem.map((i) => a[i][i]), vecs: ordem.map((i) => [v[0][i], v[1][i], v[2][i]]) }
}

/**
 * Mede a direção das fibras de cada tendão e ligamento, por bloco: a análise de componentes principais da própria
 * estrutura (só o tendão ou ligamento do mesmo rótulo: o ventre largo puxaria o eixo para o lado) numa janela de 20 mm. Um eixo só por estrutura não serve: o tendão
 * pela espessura e os tendões que contornam o osso (manguito, fibulares) apontam para lados diferentes em cada trecho.
 */
export function medirFibras(volume: ClassVolume, rotulos: Uint8Array): Fibras {
  const d = volume.data
  const [nx, ny, nz] = volume.dims
  const passo = Math.max(1, Math.round(BLOCO_MM / volume.spacing[0]))
  const bx = Math.ceil(nx / passo), by = Math.ceil(ny / passo), bz = Math.ceil(nz / passo)
  // Os rótulos que têm tendão ou ligamento, e a lista desses voxels.
  const comFibra = new Uint8Array(256)
  let n = 0
  for (let i = 0; i < d.length; i++) if (ehFibra(d[i])) { n++; comFibra[rotulos[i]] = 1 }
  const lista = new Int32Array(n)
  n = 0
  for (let i = 0; i < d.length; i++) if (ehFibra(d[i])) lista[n++] = i
  // Momentos por (bloco, rótulo), só dos rótulos com fibra: n, Σx, Σy, Σz, Σxx, Σxy, Σxz, Σyy, Σyz, Σzz.
  const momentos = new Map<number, Float64Array>()
  for (let z = 0, i = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) {
    const r = rotulos[i]
    if (!r || !comFibra[r]) continue
    const c = d[i]
    if (!ehFibra(c)) continue
    const chave = ((Math.floor(z / passo) * by + Math.floor(y / passo)) * bx + Math.floor(x / passo)) * 256 + r
    let m = momentos.get(chave)
    if (!m) { m = new Float64Array(10); momentos.set(chave, m) }
    m[0]++; m[1] += x; m[2] += y; m[3] += z
    m[4] += x * x; m[5] += x * y; m[6] += x * z; m[7] += y * y; m[8] += y * z; m[9] += z * z
  }
  const vetor = new Float32Array(lista.length * 3)
  const lamina = new Uint8Array(lista.length)
  const feitos = new Map<number, number>()
  const resultados: number[] = []
  const soma = new Float64Array(10)
  for (let q = 0; q < lista.length; q++) {
    const i = lista[q]
    const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny))
    const cx = Math.floor(x / passo), cy = Math.floor(y / passo), cz = Math.floor(z / passo), r = rotulos[i]
    const chave = ((cz * by + cy) * bx + cx) * 256 + r
    let k = feitos.get(chave)
    if (k === undefined) {
      soma.fill(0)
      for (let dz = -VIZINHANCA; dz <= VIZINHANCA; dz++) for (let dy = -VIZINHANCA; dy <= VIZINHANCA; dy++) for (let dx = -VIZINHANCA; dx <= VIZINHANCA; dx++) {
        const ux = cx + dx, uy = cy + dy, uz = cz + dz
        if (ux < 0 || uy < 0 || uz < 0 || ux >= bx || uy >= by || uz >= bz) continue
        const m = momentos.get(((uz * by + uy) * bx + ux) * 256 + r)
        if (m) for (let t = 0; t < 10; t++) soma[t] += m[t]
      }
      const s0 = soma[0] || 1
      const mx = soma[1] / s0, my = soma[2] / s0, mz = soma[3] / s0
      const { vals, vecs } = autovetores([
        soma[4] / s0 - mx * mx, soma[5] / s0 - mx * my, soma[6] / s0 - mx * mz,
        soma[7] / s0 - my * my, soma[8] / s0 - my * mz, soma[9] / s0 - mz * mz,
      ])
      const ehLamina = vals[1] > LIMIAR_LAMINA * vals[0]
      const e = ehLamina ? vecs[2] : vecs[0]
      k = resultados.length / 4
      resultados.push(e[0], e[1], e[2], ehLamina ? 1 : 0)
      feitos.set(chave, k)
    }
    vetor[q * 3] = resultados[k * 4]; vetor[q * 3 + 1] = resultados[k * 4 + 1]; vetor[q * 3 + 2] = resultados[k * 4 + 2]
    lamina[q] = resultados[k * 4 + 3]
  }
  return { lista, vetor, lamina }
}

export interface PlanoAnisotropia {
  origin: readonly number[]
  beam: readonly number[]
  lateral: readonly number[]
  elevation: readonly number[]
  /**
   * A normal da pele sob a face (o feixe sem inclinar nem balançar). O tendão superficial corre paralelo à pele: as
   * fibras entram projetadas no plano da pele, então o transdutor reto na pele deixa o tendão brilhante e o que
   * escurece é a inclinação no sentido das fibras. Sem ela, vale o eixo medido como está.
   */
  skinNormal?: readonly number[]
}

/** Hash de um índice em [0, 1): o sorteio fixo de cada voxel (não pisca de um quadro para o outro). */
function sorteio(i: number): number {
  let h = Math.imul(i ^ 0x5bd1e995, 0x27d4eb2d)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

interface Geometria { profundidadeMm: number; meiaFaceMm: number; raioConvexoMm: number }

/**
 * Percorre os voxels de fibra sob a face e decide quais escurecem (sorteio fixo entre os dois limites). `soRotulo`:
 * conta só os voxels dessa estrutura (para achar o melhor ângulo de um corte).
 */
function escuros(volume: ClassVolume, fibras: Fibras, plano: PlanoAnisotropia, g: Geometria): { mudados: number[]; noPlano: number } {
  const { lista, vetor, lamina } = fibras
  const [nx, ny] = volume.dims
  const nxy = nx * ny
  const [sx, sy, sz] = volume.spacing
  const [ox, oy, oz] = volume.origin
  const { origin: o, beam: f, lateral: l, elevation: el } = plano
  const { profundidadeMm, meiaFaceMm, raioConvexoMm } = g
  const n = plano.skinNormal
  const seno0 = Math.sin((ANISOTROPIA_INICIO_GRAUS * Math.PI) / 180)
  const seno1 = Math.sin((ANISOTROPIA_TOTAL_GRAUS * Math.PI) / 180)
  // O ápice do leque do convexo (o linear tem feixes paralelos).
  const ax = o[0] - f[0] * raioConvexoMm, ay = o[1] - f[1] * raioConvexoMm, az = o[2] - f[2] * raioConvexoMm
  const mudados: number[] = []
  let noPlano = 0
  for (let q = 0; q < lista.length; q++) {
    const i = lista[q]
    const x = ox + (i % nx) * sx, y = oy + (Math.floor(i / nx) % ny) * sy, z = oz + Math.floor(i / nxy) * sz
    const rx = x - o[0], ry = y - o[1], rz = z - o[2]
    if (Math.abs(rx * el[0] + ry * el[1] + rz * el[2]) > MEIA_ESPESSURA_MM) continue
    const d = rx * f[0] + ry * f[1] + rz * f[2]
    if (d < -2 || d > profundidadeMm + 2) continue
    if (Math.abs(rx * l[0] + ry * l[1] + rz * l[2]) > meiaFaceMm + (raioConvexoMm ? d : 0)) continue
    noPlano++
    let bx = f[0], by = f[1], bz = f[2]
    if (raioConvexoMm) {
      bx = x - ax; by = y - ay; bz = z - az
      const k = Math.hypot(bx, by, bz) || 1
      bx /= k; by /= k; bz /= k
    }
    const b = q * 3
    let vx = vetor[b], vy = vetor[b + 1], vz = vetor[b + 2]
    if (n) {
      if (lamina[q]) {
        // A lâmina paralela à pele: a normal dela é a da pele.
        vx = n[0]; vy = n[1]; vz = n[2]
      } else {
        // A fita paralela à pele: o eixo sem a componente ao longo da normal.
        const t = vx * n[0] + vy * n[1] + vz * n[2]
        vx -= t * n[0]; vy -= t * n[1]; vz -= t * n[2]
        const m = Math.hypot(vx, vy, vz)
        if (m < 0.2) continue // a fibra mergulha quase de frente para o feixe: sem direção na pele
        vx /= m; vy /= m; vz /= m
      }
    }
    const p = Math.abs(bx * vx + by * vy + bz * vz)
    // Fita: o seno do desvio é o cosseno entre o feixe e o eixo. Lâmina: o seno do ângulo com a normal, atenuado.
    const s = lamina[q] ? FATOR_LAMINA * Math.sqrt(Math.max(0, 1 - p * p)) : p
    if (s <= seno0) continue
    const chance = Math.min(1, (s - seno0) / (seno1 - seno0))
    if (chance < 1 && sorteio(i) > chance) continue
    mudados.push(i)
  }
  return { mudados, noPlano }
}

/**
 * Escurece os tendões e ligamentos do plano que o feixe atravessa fora do ângulo. Devolve a função que desfaz e a
 * fração dos voxels de fibra do plano que ficaram escuros (para o aviso na tela). `raioConvexoMm`: no convexo o feixe
 * sai em leque de um ápice atrás da face.
 */
export function aplicarAnisotropia(
  volume: ClassVolume,
  fibras: Fibras,
  plano: PlanoAnisotropia,
  profundidadeMm: number,
  meiaFaceMm: number,
  raioConvexoMm = 0,
): { desfazer: () => void; fracaoEscura: number; voxelsNoPlano: number } {
  if (fibras.lista.length === 0) return { desfazer: () => {}, fracaoEscura: 0, voxelsNoPlano: 0 }
  const dados = volume.data
  const { mudados, noPlano } = escuros(volume, fibras, plano, { profundidadeMm, meiaFaceMm, raioConvexoMm })
  const antes = new Uint8Array(mudados.length)
  for (let k = 0; k < mudados.length; k++) {
    const i = mudados[k]
    antes[k] = dados[i]
    dados[i] = dados[i] === TECIDO.tendao ? TECIDO.tendaoAnisotropico : TECIDO.ligamentoAnisotropico
  }
  return {
    desfazer: () => { for (let k = 0; k < mudados.length; k++) dados[mudados[k]] = antes[k] },
    fracaoEscura: noPlano ? mudados.length / noPlano : 0,
    voxelsNoPlano: noPlano,
  }
}
