/**
 * Transformações rígidas 3D (6 graus de liberdade) para fragmentos e implantes,
 * e registro por pontos (Horn 1987, quatérnios) e ICP ponto-a-ponto
 * (Besl & McKay 1992). Unidades: mm. Sem escala: corpo rígido sempre.
 */

export interface V3 { x: number; y: number; z: number }
export const v3 = (x: number, y: number, z: number): V3 => ({ x, y, z })
export const soma3 = (a: V3, b: V3): V3 => v3(a.x + b.x, a.y + b.y, a.z + b.z)
export const sub3 = (a: V3, b: V3): V3 => v3(a.x - b.x, a.y - b.y, a.z - b.z)
export const esc3 = (a: V3, k: number): V3 => v3(a.x * k, a.y * k, a.z * k)
export const ponto3 = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z
export const cruz3 = (a: V3, b: V3): V3 => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
export const norma3 = (a: V3): number => Math.hypot(a.x, a.y, a.z)
export const dist3 = (a: V3, b: V3): number => norma3(sub3(a, b))

/** Quatérnio unitário (w, x, y, z). */
export interface Quat { w: number; x: number; y: number; z: number }

export function quatEixoAngulo(eixo: V3, graus: number): Quat {
  const n = norma3(eixo)
  const h = ((graus * Math.PI) / 180) / 2
  const s = Math.sin(h) / n
  return { w: Math.cos(h), x: eixo.x * s, y: eixo.y * s, z: eixo.z * s }
}

export function quatMul(a: Quat, b: Quat): Quat {
  return {
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  }
}

export function girarQ(q: Quat, p: V3): V3 {
  // p' = q p q*
  const u = v3(q.x, q.y, q.z)
  const t = esc3(cruz3(u, p), 2)
  return soma3(soma3(p, esc3(t, q.w)), cruz3(u, t))
}

/** Pose rígida: p' = R·p + t. */
export interface Pose3 { q: Quat; t: V3 }
export const POSE3_ZERO: Pose3 = { q: { w: 1, x: 0, y: 0, z: 0 }, t: v3(0, 0, 0) }

export const aplicarPose = (P: Pose3, p: V3): V3 => soma3(girarQ(P.q, p), P.t)

/** Composição: aplicar B depois A → (B∘A). */
export function comporPose(B: Pose3, A: Pose3): Pose3 {
  return { q: normalizarQ(quatMul(B.q, A.q)), t: soma3(girarQ(B.q, A.t), B.t) }
}

export function inverterPose(P: Pose3): Pose3 {
  const qi = { w: P.q.w, x: -P.q.x, y: -P.q.y, z: -P.q.z }
  return { q: qi, t: esc3(girarQ(qi, P.t), -1) }
}

function normalizarQ(q: Quat): Quat {
  const n = Math.hypot(q.w, q.x, q.y, q.z)
  return { w: q.w / n, x: q.x / n, y: q.y / n, z: q.z / n }
}

/** Ângulo de rotação da pose (graus, 0..180). */
export const anguloPose = (P: Pose3): number => (2 * Math.acos(Math.min(1, Math.abs(normalizarQ(P.q).w))) * 180) / Math.PI

function centroide3(ps: V3[]): V3 {
  return esc3(ps.reduce((s, p) => soma3(s, p), v3(0, 0, 0)), 1 / ps.length)
}

/** Autovetor do maior autovalor de uma matriz simétrica 4×4 (Jacobi). */
function maiorAutovetor4(A: number[][]): number[] {
  const a = A.map((l) => [...l])
  const V = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]
  for (let it = 0; it < 100; it++) {
    let p = 0, q = 1, max = 0
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (Math.abs(a[i][j]) > max) { max = Math.abs(a[i][j]); p = i; q = j }
    if (max < 1e-15) break
    const th = (a[q][q] - a[p][p]) / (2 * a[p][q])
    const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1))
    const c = 1 / Math.sqrt(t * t + 1), s = t * c
    for (let k = 0; k < 4; k++) {
      const akp = a[k][p], akq = a[k][q]
      a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq
    }
    for (let k = 0; k < 4; k++) {
      const apk = a[p][k], aqk = a[q][k]
      a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk
    }
    for (let k = 0; k < 4; k++) {
      const vkp = V[k][p], vkq = V[k][q]
      V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq
    }
  }
  let im = 0
  for (let i = 1; i < 4; i++) if (a[i][i] > a[im][im]) im = i
  return [V[0][im], V[1][im], V[2][im], V[3][im]]
}

/**
 * Registro rígido por pares conhecidos (Horn 1987): pose que leva `origem[i]`
 * o mais perto possível de `destino[i]` (mínimos quadrados).
 */
export function registrarPares(origem: V3[], destino: V3[]): Pose3 {
  if (origem.length !== destino.length || origem.length < 3) throw new Error('São necessários ≥ 3 pares')
  const co = centroide3(origem), cd = centroide3(destino)
  let Sxx = 0, Sxy = 0, Sxz = 0, Syx = 0, Syy = 0, Syz = 0, Szx = 0, Szy = 0, Szz = 0
  for (let i = 0; i < origem.length; i++) {
    const a = sub3(origem[i], co), b = sub3(destino[i], cd)
    Sxx += a.x * b.x; Sxy += a.x * b.y; Sxz += a.x * b.z
    Syx += a.y * b.x; Syy += a.y * b.y; Syz += a.y * b.z
    Szx += a.z * b.x; Szy += a.z * b.y; Szz += a.z * b.z
  }
  const N = [
    [Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx],
    [Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz],
    [Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy],
    [Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz],
  ]
  const e = maiorAutovetor4(N)
  const q = normalizarQ({ w: e[0], x: e[1], y: e[2], z: e[3] })
  return { q, t: sub3(cd, girarQ(q, co)) }
}

/**
 * Busca do vizinho mais próximo por grade espacial uniforme (hash de células).
 * Procura em anéis de células crescentes e para quando o anel seguinte não pode
 * ter ponto mais perto que o melhor achado: resultado EXATO, igual à força bruta.
 */
export class GradeVizinhos {
  private celulas = new Map<string, V3[]>()
  constructor(private pts: V3[], private lado: number) {
    for (const p of pts) {
      const k = this.chave(Math.floor(p.x / lado), Math.floor(p.y / lado), Math.floor(p.z / lado))
      const l = this.celulas.get(k); if (l) l.push(p); else this.celulas.set(k, [p])
    }
  }
  private chave(i: number, j: number, k: number) { return i + ',' + j + ',' + k }
  /** Índice (na lista original) do ponto mais próximo. */
  indiceMaisProximo(q: V3): number {
    if (!this.indice) { this.indice = new Map(); this.pts.forEach((p, i) => this.indice!.set(p, i)) }
    return this.indice.get(this.maisProximo(q))!
  }
  private indice?: Map<V3, number>
  maisProximo(q: V3): V3 {
    const i0 = Math.floor(q.x / this.lado), j0 = Math.floor(q.y / this.lado), k0 = Math.floor(q.z / this.lado)
    let melhor: V3 | undefined, d2 = Infinity
    for (let r = 0; r < 64; r++) {
      for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) for (let k = k0 - r; k <= k0 + r; k++) {
        if (Math.max(Math.abs(i - i0), Math.abs(j - j0), Math.abs(k - k0)) !== r) continue
        const l = this.celulas.get(this.chave(i, j, k)); if (!l) continue
        for (const p of l) { const dd = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2; if (dd < d2) { d2 = dd; melhor = p } }
      }
      // qualquer ponto no anel r+1 está a pelo menos r·lado de q
      if (melhor && d2 <= (r * this.lado) ** 2) break
    }
    if (!melhor) { for (const p of this.pts) { const dd = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2; if (dd < d2) { d2 = dd; melhor = p } } }
    return melhor!
  }
}

export interface ResultadoICP { pose: Pose3; rmsMm: number; iteracoes: number; convergiu: boolean }

/**
 * ICP ponto-a-ponto: alinha a nuvem `movel` à `fixa`. Busca do vizinho mais
 * próximo por força bruta (suficiente para a prova de conceito; em produção,
 * árvore k-d ou BVH). Converge para o mínimo LOCAL: precisa de uma pose
 * inicial razoável (ex.: alinhamento manual ou por 3 pontos).
 */
export function icp(movel: V3[], fixa: V3[], inicial: Pose3 = POSE3_ZERO, maxIt = 60, tolMm = 1e-7): ResultadoICP {
  const grade = fixa.length > 500 ? new GradeVizinhos(fixa, 3) : undefined
  let pose = inicial
  let rmsAnterior = Infinity
  for (let it = 1; it <= maxIt; it++) {
    const atual = movel.map((p) => aplicarPose(pose, p))
    const pares = atual.map((p) => {
      if (grade) return grade.maisProximo(p)
      let melhor = fixa[0], d = Infinity
      for (const f of fixa) { const dd = dist3(p, f); if (dd < d) { d = dd; melhor = f } }
      return melhor
    })
    const passo = registrarPares(atual, pares)
    pose = comporPose(passo, pose)
    const novo = movel.map((p) => aplicarPose(pose, p))
    let soma = 0
    for (let i = 0; i < novo.length; i++) soma += dist3(novo[i], pares[i]) ** 2
    const rms = Math.sqrt(soma / novo.length)
    if (Math.abs(rmsAnterior - rms) < tolMm) return { pose, rmsMm: rms, iteracoes: it, convergiu: true }
    rmsAnterior = rms
  }
  return { pose, rmsMm: rmsAnterior, iteracoes: maxIt, convergiu: false }
}

/** Espelha pelo plano sagital x = x0 (reconstrução pelo lado contralateral). */
export function espelharSagital(p: V3, x0 = 0): V3 {
  return v3(2 * x0 - p.x, p.y, p.z)
}

// ------------------------------------------------------------------ ponto a plano com poda
/** Resolve A x = b (n×n) por eliminação de Gauss com pivotamento parcial. */
function resolverN(A: number[][], b: number[]): number[] {
  const n = b.length, M = A.map((l, i) => [...l, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    ;[M[c], M[p]] = [M[p], M[c]]
    if (Math.abs(M[c][c]) < 1e-14) throw new Error('Sistema degenerado (superfície sem informação em alguma direção)')
    for (let r = c + 1; r < n; r++) { const k = M[r][c] / M[c][c]; for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j] }
  }
  const x = new Array(n).fill(0)
  for (let r = n - 1; r >= 0; r--) { let t = M[r][n]; for (let j = r + 1; j < n; j++) t -= M[r][j] * x[j]; x[r] = t / M[r][r] }
  return x
}

/**
 * ICP ponto-a-plano (Chen & Medioni) com poda dos piores pares (trimmed): a cada iteração,
 * linearização de pequena rotação e mínimos quadrados 6×6 sobre (p×n, n)·(ω, t) = (q−p)·n.
 * Converge mais rápido e não "desliza" ao longo de superfícies que o ponto-a-ponto resolve mal,
 * mas precisa de um começo razoável: use marcos (registrarPares) e/ou ponto-a-ponto antes.
 */
export function icpPontoPlano(movel: V3[], fixa: V3[], normais: V3[], inicial: Pose3 = POSE3_ZERO, maxIt = 40, fracaoMantida = 0.9, tolGraus = 1e-6): ResultadoICP {
  const grade = new GradeVizinhos(fixa, 3)
  let pose = inicial, rms = Infinity, it = 0
  for (it = 1; it <= maxIt; it++) {
    const atual = movel.map((p) => aplicarPose(pose, p))
    const pares = atual.map((p) => { const i = grade.indiceMaisProximo(p); const r = ponto3(sub3(fixa[i], p), normais[i]); return { p, i, r } })
    const ordem = [...pares].sort((a, b) => Math.abs(a.r) - Math.abs(b.r))
    const usados = ordem.slice(0, Math.max(6, Math.floor(ordem.length * fracaoMantida)))
    const A = Array.from({ length: 6 }, () => new Array(6).fill(0)), b = new Array(6).fill(0)
    for (const { p, i, r } of usados) {
      const n = normais[i], c = cruz3(p, n)
      const lin = [c.x, c.y, c.z, n.x, n.y, n.z]
      for (let a = 0; a < 6; a++) { b[a] += lin[a] * r; for (let k = 0; k < 6; k++) A[a][k] += lin[a] * lin[k] }
    }
    const x = resolverN(A, b)
    const w = v3(x[0], x[1], x[2]), ang = norma3(w)
    const passo: Pose3 = { q: ang > 1e-15 ? quatEixoAngulo(esc3(w, 1 / ang), (ang * 180) / Math.PI) : POSE3_ZERO.q, t: v3(x[3], x[4], x[5]) }
    pose = comporPose(passo, pose)
    rms = Math.sqrt(usados.reduce((t, u) => t + u.r * u.r, 0) / usados.length)
    if ((ang * 180) / Math.PI < tolGraus && Math.hypot(x[3], x[4], x[5]) < 1e-7) break
  }
  return { pose, rmsMm: rms, iteracoes: Math.min(it, maxIt), convergiu: it <= maxIt }
}
