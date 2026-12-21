import { VESSELS, type FlowField } from '../motor/flow'
import { squaredDistance } from '../motor/morphology'
import type { ClassVolume } from '../motor/volume'
import { TISSUE } from '../motor/tissues'
import { TECIDO } from './tecidos'

/**
 * Doppler colorido nos membros (Etapa G4, 03/12/2026). O motor do Insonate monta o fluxo só dos vasos do abdome
 * (aorta, cava, porta, ilíacas: motor/flow.ts); aqui o mesmo campo (a mesma tabela que o motor lê, sem mexer nele)
 * é montado para as artérias e as veias do atlas que a cena pinta como sangue e veia:
 * - a direção é o eixo do vaso em cubos de 6 mm (o maior eixo da nuvem de voxels de cada vaso dentro do cubo);
 * - o sentido: artéria para longe do tronco (para baixo no atlas, que é para a mão e para o pé), veia ao contrário;
 * - o perfil é laminar (parabólico): zero na parede e máximo no eixo, pela distância até a borda da luz;
 * - a onda é a das ilíacas do motor (artéria periférica de alta resistência, trifásica; veia contínua).
 */

const CUBO_MM = 6

/** Mesmo hash do motor (flowSlot): Fibonacci, os bits de cima do índice vezes 2³²/φ. */
function hash(indice: number, shift: number): number {
  return Math.imul(indice, 0x9e3779b1) >>> shift
}

/** O maior eixo de uma nuvem (iteração de potência na covariância). */
function eixoPrincipal(c: Float64Array): [number, number, number] {
  let v: [number, number, number] = [0.3, 0.4, 0.86]
  for (let it = 0; it < 24; it++) {
    const w: [number, number, number] = [
      c[0] * v[0] + c[1] * v[1] + c[2] * v[2],
      c[1] * v[0] + c[3] * v[1] + c[4] * v[2],
      c[2] * v[0] + c[4] * v[1] + c[5] * v[2],
    ]
    const n = Math.hypot(w[0], w[1], w[2])
    if (n < 1e-9) break
    v = [w[0] / n, w[1] / n, w[2] / n]
  }
  return v
}

export function campoDeFluxoDosMembros(volume: ClassVolume, rotulos: Uint8Array): FlowField {
  const [nx, ny, nz] = volume.dims
  const s = volume.spacing[0]
  const dados = volume.data
  const total = nx * ny * nz
  const ehArteria = (c: number) => c === TECIDO.sangue
  const ehVeia = (c: number) => c === TECIDO.veia
  const luz = new Uint8Array(total)
  const fora = new Uint8Array(total)
  let quantos = 0
  for (let i = 0; i < total; i++) {
    if (ehArteria(dados[i]) || ehVeia(dados[i])) { luz[i] = 1; quantos++ } else fora[i] = 1
  }
  // Distância até a parede (mm²), só para quem está na luz.
  const parede = quantos ? squaredDistance(fora, [nx, ny, nz], [s, s, s]) : new Float32Array(0)

  // Cada vaso (rótulo e artéria ou veia) em cubos: soma das posições, dos produtos e o maior raio.
  interface Cubo { n: number; m: Float64Array; raio2: number; eixo?: [number, number, number] }
  const cubos = new Map<string, Cubo>()
  const nc = (v: number) => Math.floor((v * s) / CUBO_MM)
  const chaveDe = (i: number) => {
    const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny))
    return `${rotulos[i]}|${ehArteria(dados[i]) ? 'a' : 'v'}|${nc(x)},${nc(y)},${nc(z)}`
  }
  for (let i = 0; i < total; i++) {
    if (!luz[i]) continue
    const x = (i % nx) * s, y = (Math.floor(i / nx) % ny) * s, z = Math.floor(i / (nx * ny)) * s
    const k = chaveDe(i)
    let c = cubos.get(k)
    if (!c) { c = { n: 0, m: new Float64Array(9), raio2: 0 }; cubos.set(k, c) }
    c.n++
    const m = c.m
    m[0] += x; m[1] += y; m[2] += z
    m[3] += x * x; m[4] += x * y; m[5] += x * z; m[6] += y * y; m[7] += y * z; m[8] += z * z
    if (parede[i] > c.raio2) c.raio2 = parede[i]
  }
  for (const [k, c] of cubos) {
    if (c.n < 3) continue
    const [sx, sy, sz, sxx, sxy, sxz, syy, syz, szz] = c.m
    const mx = sx / c.n, my = sy / c.n, mz = sz / c.n
    const cov = new Float64Array([sxx / c.n - mx * mx, sxy / c.n - mx * my, sxz / c.n - mx * mz, syy / c.n - my * my, syz / c.n - my * mz, szz / c.n - mz * mz])
    let e = eixoPrincipal(cov)
    // Artéria para baixo (para longe do tronco); quando o vaso corre deitado, para fora (x do motor).
    const descer = Math.abs(e[2]) > 0.3 ? e[2] < 0 : e[0] > 0
    if (!descer) e = [-e[0], -e[1], -e[2]]
    if (k.includes('|v|')) e = [-e[0], -e[1], -e[2]]
    c.eixo = e
  }

  let bits = 10
  while (1 << bits < quantos * 2) bits++
  const tamanho = 1 << bits
  const mask = tamanho - 1
  const shift = 32 - bits
  const keys = new Int32Array(tamanho).fill(-1)
  const direction = new Int8Array(tamanho * 3)
  const profile = new Uint8Array(tamanho)
  const kind = new Uint8Array(tamanho)
  const arteria = VESSELS.indexOf('iliacArtery')
  const veia = VESSELS.indexOf('iliacVein')
  let count = 0
  for (let i = 0; i < total; i++) {
    if (!luz[i]) continue
    const c = cubos.get(chaveDe(i))
    if (!c?.eixo) continue
    const w = Math.min(1, Math.sqrt(parede[i] / Math.max(s * s, c.raio2)))
    let slot = hash(i, shift)
    while (keys[slot] !== -1 && keys[slot] !== i) slot = (slot + 1) & mask
    keys[slot] = i
    direction[slot * 3] = Math.round(c.eixo[0] * 127)
    direction[slot * 3 + 1] = Math.round(c.eixo[1] * 127)
    direction[slot * 3 + 2] = Math.round(c.eixo[2] * 127)
    profile[slot] = Math.round((1 - (1 - w) ** 2) * 255)
    kind[slot] = ehArteria(dados[i]) ? arteria : veia
    count++
  }
  return { mask, shift, keys, direction, profile, kind, count }
}

const luzes = new WeakMap<ClassVolume, { arterias: Int32Array; veias: Int32Array }>()

/**
 * O motor só põe cor nos tecidos de sangue do abdome (a tabela FLOWS de motor/simulate.ts, que fica como está). No
 * quadro com Doppler, a luz das artérias e das veias dos membros passa a ser a das ilíacas (o mesmo sangue, com as
 * mesmas propriedades acústicas) e volta ao que era logo depois do quadro, como a anisotropia.
 */
export function vasosComoIliacas(volume: ClassVolume): () => void {
  let l = luzes.get(volume)
  if (!l) {
    const a: number[] = []
    const v: number[] = []
    const d = volume.data
    for (let i = 0; i < d.length; i++) {
      if (d[i] === TECIDO.sangue) a.push(i)
      else if (d[i] === TECIDO.veia) v.push(i)
    }
    l = { arterias: Int32Array.from(a), veias: Int32Array.from(v) }
    luzes.set(volume, l)
  }
  const d = volume.data
  const trocados: number[] = []
  for (const i of l.arterias) if (d[i] === TECIDO.sangue) { d[i] = TISSUE.iliacArtery; trocados.push(i) }
  const meio = trocados.length
  // A veia apertada pela pressão já não é veia (compressao.ts): só a luz que sobrou ganha cor.
  for (const i of l.veias) if (d[i] === TECIDO.veia) { d[i] = TISSUE.iliacVein; trocados.push(i) }
  return () => {
    for (let k = 0; k < trocados.length; k++) d[trocados[k]] = k < meio ? TECIDO.sangue : TECIDO.veia
  }
}
