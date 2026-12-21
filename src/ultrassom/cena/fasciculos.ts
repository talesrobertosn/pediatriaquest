import type { Vec3 } from '../motor/math'

/**
 * Os fascículos dos nervos (Etapa 2 do ultrassom, 04/12/2026).
 *
 * No exame, o nervo cortado no eixo curto é um "favo de mel": pontos escuros (os fascículos) numa trama brilhante
 * (o epineuro). No eixo longo, as mesmas estruturas viram faixas paralelas. As malhas do atlas são tubos lisos, sem
 * nada disso, então o padrão é desenhado aqui: um campo de células (Worley, com pontos sorteados numa grade) no
 * plano perpendicular ao eixo do nervo. Como o plano acompanha o eixo, cada célula vira um tubo ao longo do nervo:
 * ponto no eixo curto, faixa no eixo longo, sem precisar de malha de fascículo.
 *
 * O mesmo campo serve ao volume (que voxel é epineuro, para o motor de ultrassom) e ao corte anatômico (desenhado
 * por pixel, mais fino que a grade de 0,8 mm). Valores de desenho, sem medida: ver docs/ultrassom/REVISAR.md.
 */

/** Distância média entre os centros dos fascículos, mm (desenho, sem fonte). */
export const FASCICULO_MM = 2
/** Fração do interior do nervo que é epineuro (a trama entre os fascículos), como pedido para a Etapa 2. */
export const FRACAO_EPINEURO = 0.25
export interface CampoNervos {
  /** Por rótulo (256 × 3): o eixo do nervo, dois vetores perpendiculares a ele e o centro, em mm do motor. */
  eixo: Float32Array
  u: Float32Array
  v: Float32Array
  centro: Float32Array
  /** 1 no rótulo que tem eixo medido. */
  tem: Uint8Array
}

/**
 * Mede o eixo de cada nervo: análise de componentes principais dos voxels dele. Cada peça do atlas é um trecho
 * quase reto (raízes, troncos, divisões e fascículos do plexo são peças separadas), então um eixo por peça basta,
 * e o plano dos fascículos não gira de um ponto a outro: girar um plano longe do centro embaralharia o desenho.
 */
export function campoDosNervos(
  dimsVolume: readonly [number, number, number],
  espacamentoMm: number,
  origem: Vec3,
  ehNervo: (i: number) => boolean,
  rotulos: Uint8Array,
): CampoNervos {
  const [nx, ny, nz] = dimsVolume
  // Momentos por rótulo: n, Σx, Σy, Σz, Σxx, Σxy, Σxz, Σyy, Σyz, Σzz (em voxels).
  const r = new Float64Array(256 * 10)
  for (let z = 0, i = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++, i++) {
        if (!ehNervo(i)) continue
        const b = rotulos[i] * 10
        r[b] += 1; r[b + 1] += x; r[b + 2] += y; r[b + 3] += z
        r[b + 4] += x * x; r[b + 5] += x * y; r[b + 6] += x * z; r[b + 7] += y * y; r[b + 8] += y * z; r[b + 9] += z * z
      }
    }
  }
  const campo: CampoNervos = {
    eixo: new Float32Array(256 * 3), u: new Float32Array(256 * 3), v: new Float32Array(256 * 3), centro: new Float32Array(256 * 3), tem: new Uint8Array(256),
  }
  for (let rot = 1; rot < 256; rot++) {
    const n = r[rot * 10]
    if (n < 4) continue
    const a = eixoPrincipal(r, rot * 10)
    // u: o eixo da grade menos alinhado com o nervo, sem a componente ao longo dele; v = eixo × u.
    const base: Vec3 = Math.abs(a[0]) < 0.6 ? [1, 0, 0] : Math.abs(a[1]) < 0.6 ? [0, 1, 0] : [0, 0, 1]
    const d = base[0] * a[0] + base[1] * a[1] + base[2] * a[2]
    const u = normalizar([base[0] - d * a[0], base[1] - d * a[1], base[2] - d * a[2]])
    const v: Vec3 = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]]
    campo.eixo.set(a, rot * 3)
    campo.u.set(u, rot * 3)
    campo.v.set(v, rot * 3)
    campo.centro.set([origem[0] + (r[rot * 10 + 1] / n) * espacamentoMm, origem[1] + (r[rot * 10 + 2] / n) * espacamentoMm, origem[2] + (r[rot * 10 + 3] / n) * espacamentoMm], rot * 3)
    campo.tem[rot] = 1
  }
  return campo
}

/** O autovetor do maior autovalor da covariância (iteração de potência; 3 × 3 converge em poucas voltas). */
function eixoPrincipal(m: Float64Array, b: number): Vec3 {
  const n = m[b]
  const mx = m[b + 1] / n, my = m[b + 2] / n, mz = m[b + 3] / n
  const xx = m[b + 4] / n - mx * mx, xy = m[b + 5] / n - mx * my, xz = m[b + 6] / n - mx * mz
  const yy = m[b + 7] / n - my * my, yz = m[b + 8] / n - my * mz, zz = m[b + 9] / n - mz * mz
  let v: Vec3 = [0.577, 0.577, 0.577]
  // Começa pelo eixo da grade de maior variância, para não cair num vetor quase perpendicular ao procurado.
  if (xx >= yy && xx >= zz) v = [1, 0.1, 0.1]
  else if (yy >= zz) v = [0.1, 1, 0.1]
  else v = [0.1, 0.1, 1]
  for (let k = 0; k < 24; k++) {
    v = normalizar([xx * v[0] + xy * v[1] + xz * v[2], xy * v[0] + yy * v[1] + yz * v[2], xz * v[0] + yz * v[1] + zz * v[2]])
  }
  return v
}

function normalizar(v: Vec3): Vec3 {
  const n = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / n, v[1] / n, v[2] / n]
}

/** Hash inteiro de 2 coordenadas e uma semente, em [0, 1). */
function sorteio(i: number, j: number, s: number): number {
  let h = Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x165667b1) ^ Math.imul(s, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/**
 * Distância à borda da célula mais próxima (F2 − F1 do Worley), em mm, num plano 2D: pequena na trama entre os
 * fascículos, grande no meio deles.
 */
export function bordaWorley(pu: number, pv: number, semente: number, tamanhoMm = FASCICULO_MM): number {
  const gu = pu / tamanhoMm, gv = pv / tamanhoMm
  const iu = Math.floor(gu), iv = Math.floor(gv)
  let d1 = Infinity, d2 = Infinity
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) {
      const cu = iu + a, cv = iv + b
      // Um centro por célula, longe das bordas dela: os fascículos ficam do mesmo tamanho, sem colar uns nos outros.
      const ou = cu + 0.2 + 0.6 * sorteio(cu, cv, semente)
      const ov = cv + 0.2 + 0.6 * sorteio(cv, cu, semente + 7)
      const d = (gu - ou) ** 2 + (gv - ov) ** 2
      if (d < d1) { d2 = d1; d1 = d } else if (d < d2) d2 = d
    }
  }
  return (Math.sqrt(d2) - Math.sqrt(d1)) * tamanhoMm
}

/** A distribuição da borda numa grade de 1 mm, medida uma vez com pontos fixos (a borda cresce com a célula). */
const BORDAS_UNITARIAS = (() => {
  const amostras = new Float64Array(20000)
  let s = 0x1234567
  const proximo = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
  for (let i = 0; i < amostras.length; i++) amostras[i] = bordaWorley(proximo() * 97, proximo() * 97, 3, 1)
  return amostras.sort()
})()

/** O limiar da borda que deixa `fracao` do plano como trama, para células de `tamanhoMm`. */
export function limiarDaTrama(fracao: number, tamanhoMm: number): number {
  return BORDAS_UNITARIAS[Math.floor(BORDAS_UNITARIAS.length * fracao)] * tamanhoMm
}

/** O limiar que deixa FRACAO_EPINEURO do nervo como trama. */
export const LIMIAR_EPINEURO_MM = limiarDaTrama(FRACAO_EPINEURO, FASCICULO_MM)

/**
 * A borda do fascículo num ponto do corpo (mm, coordenadas do motor) de um nervo (rótulo), ou Infinity se o nervo
 * não tem eixo medido. Epineuro quando < LIMIAR_EPINEURO_MM.
 */
export function bordaDoFasciculo(campo: CampoNervos, rotulo: number, x: number, y: number, z: number, tamanhoMm = FASCICULO_MM): number {
  if (!campo.tem[rotulo]) return Infinity
  const b = rotulo * 3
  const rx = x - campo.centro[b], ry = y - campo.centro[b + 1], rz = z - campo.centro[b + 2]
  const u = campo.u, v = campo.v
  return bordaWorley(rx * u[b] + ry * u[b + 1] + rz * u[b + 2], rx * v[b] + ry * v[b + 1] + rz * v[b + 2], rotulo * 31 + 5, tamanhoMm)
}

/** O mesmo campo de eixos, para qualquer estrutura em tubo ou feixe (os músculos usam para os septos). */
export const campoDeEixos = campoDosNervos
