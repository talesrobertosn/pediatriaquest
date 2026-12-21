/**
 * Hexápode (plataforma de Stewart 6-6) para fixadores circulares: cinemática
 * inversa, Jacobiano, cinemática direta por Newton, deformidade em 6 eixos com
 * origem (parâmetros de montagem) e cronograma DIDÁTICO pela taxa no ponto em risco.
 *
 * Portado da bancada Python validada (pesquisa-planner/bench/hexapode, nota 14).
 * Geometria sintética: NÃO representa nenhum fixador comercial. A saída é
 * educacional: nenhuma prescrição diária sem validar a geometria real dos
 * componentes, as convenções do fabricante e o protocolo clínico.
 *
 * Convenção: x mediolateral, y anteroposterior, z axial (proximal +).
 * Angulação coronal (vista AP) = rotação em y; sagital (perfil) = em x; axial = em z.
 * Ordem: eixos fixos x, depois y, depois z (R = Rz·Ry·Rx) — é parâmetro e precisa
 * casar com o sistema que se quer reproduzir.
 */
export type V = [number, number, number]
export type M = [V, V, V]

const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const scale = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const normV = (a: V) => Math.hypot(a[0], a[1], a[2])
export const matvec = (m: M, v: V): V => [dot(m[0], v), dot(m[1], v), dot(m[2], v)]
export const transpose = (m: M): M => [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]]
export function matmul(a: M, b: M): M {
  const bt = transpose(b)
  return [0, 1, 2].map((i) => [0, 1, 2].map((j) => dot(a[i], bt[j]))) as M
}
export const IDENT: M = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
const rad = (g: number) => (g * Math.PI) / 180

/** exp([w]×): rotação de |w| rad em torno de w/|w| (Rodrigues). */
export function rodrigues(w: V): M {
  const th = normV(w)
  if (th < 1e-15) return IDENT.map((l) => [...l]) as M
  const [x, y, z] = scale(w, 1 / th)
  const c = Math.cos(th), s = Math.sin(th), C = 1 - c
  return [
    [c + x * x * C, x * y * C - z * s, x * z * C + y * s],
    [y * x * C + z * s, c + y * y * C, y * z * C - x * s],
    [z * x * C - y * s, z * y * C + x * s, c + z * z * C],
  ]
}

/** Inverso de rodrigues (ângulo < π). */
export function logSO3(r: M): V {
  const c = Math.max(-1, Math.min(1, (r[0][0] + r[1][1] + r[2][2] - 1) / 2))
  const th = Math.acos(c)
  if (th < 1e-12) return [0, 0, 0]
  const k = th / (2 * Math.sin(th))
  return [(r[2][1] - r[1][2]) * k, (r[0][2] - r[2][0]) * k, (r[1][0] - r[0][1]) * k]
}

export function rotXYZ(ax: number, ay: number, az: number): M {
  return matmul(rodrigues([0, 0, rad(az)]), matmul(rodrigues([0, rad(ay), 0]), rodrigues([rad(ax), 0, 0])))
}

export interface Pose { r: M; t: V }
export const compor = (a: Pose, b: Pose): Pose => ({ r: matmul(a.r, b.r), t: add(matvec(a.r, b.t), a.t) })
export function inverter(p: Pose): Pose {
  const rt = transpose(p.r)
  return { r: rt, t: scale(matvec(rt, p.t), -1) }
}
export function erroPose(a: Pose, b: Pose): { graus: number; mm: number } {
  return { graus: (normV(logSO3(matmul(a.r, transpose(b.r)))) * 180) / Math.PI, mm: normV(sub(a.t, b.t)) }
}

function resolver(A: number[][], b: number[]): number[] {
  const n = b.length
  const m = A.map((l, i) => [...l, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r
    if (Math.abs(m[p][c]) < 1e-14) throw new Error('Jacobiano singular')
    ;[m[c], m[p]] = [m[p], m[c]]
    for (let r = c + 1; r < n; r++) {
      const f = m[r][c] / m[c][c]
      for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k]
    }
  }
  const x = new Array(n).fill(0)
  for (let r = n - 1; r >= 0; r--) {
    let s = m[r][n]
    for (let k = r + 1; k < n; k++) s -= m[r][k] * x[k]
    x[r] = s / m[r][r]
  }
  return x
}

export function determinante(A: number[][]): number {
  const n = A.length
  const m = A.map((l) => [...l])
  let det = 1
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r
    if (m[p][c] === 0) return 0
    if (p !== c) { [m[c], m[p]] = [m[p], m[c]]; det = -det }
    det *= m[c][c]
    for (let r = c + 1; r < n; r++) {
      const f = m[r][c] / m[c][c]
      for (let k = c; k < n; k++) m[r][k] -= f * m[c][k]
    }
  }
  return det
}

export interface Hexapode { b: V[]; p: V[] }

/**
 * 6-6 simétrico de barras cruzadas (topologia de fixador hexápode; geometria
 * sintética). Pares da base em 0/120/240°, do anel móvel em 60/180/300°.
 */
export function hexapodeSimetrico(rb: number, rp: number, meioParB: number, meioParP: number): Hexapode {
  const b: V[] = [], p: V[] = []
  for (let k = 0; k < 3; k++) {
    const cb = 120 * k, cp = cb + 60
    for (const s of [-1, 1]) { const a = rad(cb + s * meioParB); b.push([rb * Math.cos(a), rb * Math.sin(a), 0]) }
    for (const s of [-1, 1]) { const a = rad(cp + s * meioParP); p.push([rp * Math.cos(a), rp * Math.sin(a), 0]) }
  }
  return { b, p: [p[5], p[0], p[1], p[2], p[3], p[4]] }
}

/** Cinemática inversa: L_i = ‖R·p_i + t − b_i‖. */
export const comprimentos = (h: Hexapode, pose: Pose): number[] =>
  h.b.map((bi, i) => normV(sub(add(matvec(pose.r, h.p[i]), pose.t), bi)))

/** Linhas [u_i ; (R p_i) × u_i]: dL = J·[dt ; dω]. */
export function jacobiano(h: Hexapode, pose: Pose): number[][] {
  return h.b.map((bi, i) => {
    const rp = matvec(pose.r, h.p[i])
    const d = sub(add(rp, pose.t), bi)
    const u = scale(d, 1 / normV(d))
    return [...u, ...cross(rp, u)]
  })
}

/** Cinemática direta por Newton. Há várias soluções: o resultado depende do chute inicial. */
export function poseDeComprimentos(h: Hexapode, alvo: number[], inicial?: Pose, tol = 1e-12, maxIt = 50): { pose: Pose; iteracoes: number } {
  let pose: Pose = inicial ?? { r: IDENT, t: [0, 0, alvo.reduce((s, x) => s + x, 0) / 6] }
  for (let it = 1; it <= maxIt; it++) {
    const res = alvo.map((a, i) => a - comprimentos(h, pose)[i])
    if (Math.max(...res.map(Math.abs)) < tol) return { pose, iteracoes: it }
    const dx = resolver(jacobiano(h, pose), res)
    pose = { r: matmul(rodrigues([dx[3], dx[4], dx[5]]), pose.r), t: add(pose.t, [dx[0], dx[1], dx[2]]) }
  }
  throw new Error('A cinemática direta não convergiu')
}

export interface Deformidade {
  angCoronal: number
  angSagital: number
  rotAxial: number
  transML: number
  transAP: number
  transAxial: number
}

/** Movimento corrigida → deformada, no referencial da origem (CORA / articulação virtual). */
export const transformacaoDeformidade = (d: Deformidade): Pose => ({ r: rotXYZ(d.angSagital, d.angCoronal, d.rotAxial), t: [d.transML, d.transAP, d.transAxial] })

/** Leva um movimento dado em torno da origem `o` para o referencial do anel: t' = t + o − R·o. */
export const noReferencialDoAnel = (m: Pose, o: V): Pose => ({ r: m.r, t: add(m.t, sub(o, matvec(m.r, o))) })

export interface Cronograma { dias: number; comprimentos: number[][]; deslocMaxPorDia: number; maiorVariacaoBarra: number; barrasQueInvertem: number }

/**
 * Cronograma didático: rotação geodésica + translação linear, número de dias
 * escolhido para que nenhum ponto em risco (coordenadas do anel móvel) ande
 * mais que `taxa` mm por dia. Não reproduz trajetórias, limites nem trocas de
 * barra de sistemas comerciais.
 */
export function cronograma(h: Hexapode, ini: Pose, fim: Pose, pontosEmRisco: V[], taxa: number): Cronograma {
  const w = logSO3(matmul(fim.r, transpose(ini.r)))
  const pose = (s: number): Pose => ({ r: matmul(rodrigues(scale(w, s)), ini.r), t: add(ini.t, scale(sub(fim.t, ini.t), s)) })
  const deslocMax = (n: number) => {
    let pior = 0
    let prev = pose(0)
    for (let k = 1; k <= n; k++) {
      const cur = pose(k / n)
      for (const q of pontosEmRisco) pior = Math.max(pior, normV(sub(add(matvec(cur.r, q), cur.t), add(matvec(prev.r, q), prev.t))))
      prev = cur
    }
    return pior
  }
  let dias = Math.max(1, Math.ceil(deslocMax(1) / taxa))
  while (deslocMax(dias) > taxa + 1e-9) dias++
  const linhas = Array.from({ length: dias + 1 }, (_, k) => comprimentos(h, pose(k / dias)))
  let maior = 0
  for (let k = 1; k < linhas.length; k++) for (let i = 0; i < 6; i++) maior = Math.max(maior, Math.abs(linhas[k][i] - linhas[k - 1][i]))
  let inv = 0
  for (let i = 0; i < 6; i++) {
    const d = linhas.slice(1).map((l, k) => l[i] - linhas[k][i]).filter((x) => Math.abs(x) > 1e-9)
    if (d.some((x, k) => k > 0 && x * d[k - 1] < 0)) inv++
  }
  return { dias, comprimentos: linhas, deslocMaxPorDia: deslocMax(dias), maiorVariacaoBarra: maior, barrasQueInvertem: inv }
}
