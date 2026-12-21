/**
 * Geometria de DESENHO dos implantes 3D (placa moldada à superfície do osso, parafusos com rosca, fios do anel).
 * Só aparência: nenhum número clínico sai daqui. Quem chama já decidiu onde entram os parafusos e com que
 * comprimento (núcleo/módulo); aqui só se desenha a peça nesse lugar.
 */
import * as THREE from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Aço/titânio fosco: metal acetinado, sem espelho. */
export const materialPlaca = () => new THREE.MeshStandardMaterial({ color: 0xaeb6bd, metalness: 1, roughness: 0.42 })
export const materialParafuso = () => new THREE.MeshStandardMaterial({ color: 0xc4cad0, metalness: 1, roughness: 0.32 })

/** Aparelho modesto (celular, pouca memória): menos polígonos nas peças. */
export const aparelhoModesto = () => {
  if (typeof window === 'undefined') return false
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  return window.matchMedia?.('(pointer: coarse)').matches || (mem !== undefined && mem <= 4)
}

// ------------------------------------------------------------------ parafuso
/**
 * Parafuso com cabeça (bloqueada: cônica com rosca; cortical: abaulada), recesso, haste com rosca helicoidal e ponta.
 * Origem no topo da cabeça; o eixo vai para +Y (comprimento total = `comprimento`, cabeça incluída, como no catálogo).
 */
export function parafuso3D(comprimento: number, { diametro = 3.5, bloqueado = true, modesto = false } = {}): THREE.BufferGeometry {
  const rExt = diametro / 2, rAlma = rExt * 0.72, passo = diametro <= 4 ? 1.25 : 1.75
  const hCab = bloqueado ? 3.2 : 2.6, rCab = bloqueado ? 2.75 : 3.0
  // cabeça por torno (perfil r, y), com recesso hexalobular aproximado por cone raso
  const perfil: THREE.Vector2[] = []
  const rRec = 1.25, fundo = 1.5
  perfil.push(new THREE.Vector2(0.001, fundo), new THREE.Vector2(rRec * 0.55, fundo), new THREE.Vector2(rRec, 0.35), new THREE.Vector2(rRec + 0.15, 0))
  if (bloqueado) {
    // topo chanfrado e cone com 4 sulcos de rosca
    perfil.push(new THREE.Vector2(rCab - 0.35, 0), new THREE.Vector2(rCab, 0.35))
    const n = 4
    for (let i = 0; i < n; i++) {
      const y0 = 0.35 + ((hCab - 0.35) * i) / n, y1 = 0.35 + ((hCab - 0.35) * (i + 0.5)) / n
      const r0 = rCab - ((rCab - rExt * 1.05) * i) / n
      perfil.push(new THREE.Vector2(r0, y0), new THREE.Vector2(r0 - 0.28, y1))
    }
    perfil.push(new THREE.Vector2(rExt * 1.02, hCab))
  } else {
    for (let i = 0; i <= 6; i++) { const a = (i / 6) * (Math.PI / 2); perfil.push(new THREE.Vector2(rRec + 0.15 + (rCab - rRec - 0.15) * Math.sin(a), 0.9 * (1 - Math.cos(a)) * 0.7)) }
    perfil.push(new THREE.Vector2(rCab, 1.2), new THREE.Vector2(rCab * 0.8, hCab), new THREE.Vector2(rAlma, hCab))
  }
  perfil.push(new THREE.Vector2(rAlma, hCab + 0.01))
  const cab = new THREE.LatheGeometry(perfil, modesto ? 16 : 28)

  // haste: malha em torno do eixo com raio = alma + filete triangular que corre em hélice; some na ponta
  const lHaste = Math.max(4, comprimento - hCab)
  const voltas = modesto ? 12 : 20
  const porPasso = modesto ? 5 : 8
  const linhas = Math.max(8, Math.round((lHaste / passo) * porPasso))
  const pos: number[] = [], idx: number[] = []
  const lPonta = Math.min(2.6, lHaste * 0.3)
  for (let j = 0; j <= linhas; j++) {
    const y = hCab + (lHaste * j) / linhas
    const yLocal = y - hCab
    const ponta = Math.max(0, (yLocal - (lHaste - lPonta)) / lPonta) // 0..1 nos últimos mm
    for (let i = 0; i <= voltas; i++) {
      const th = (i / voltas) * Math.PI * 2
      const fase = ((yLocal / passo - th / (Math.PI * 2)) % 1 + 1) % 1
      const filete = fase < 0.5 ? fase * 2 : (1 - fase) * 2 // dente triangular
      const crista = Math.min(1, yLocal / 1.2) // rosca começa logo abaixo da cabeça
      let r = rAlma + (rExt - rAlma) * Math.pow(filete, 1.4) * crista
      r *= 1 - 0.82 * ponta * ponta
      pos.push(Math.cos(th) * r, y, Math.sin(th) * r)
    }
  }
  for (let j = 0; j < linhas; j++) for (let i = 0; i < voltas; i++) {
    const a = j * (voltas + 1) + i, b = a + voltas + 1
    idx.push(a, a + 1, b, a + 1, b + 1, b)
  }
  // tampa da ponta
  const centroPonta = pos.length / 3
  pos.push(0, hCab + lHaste + 0.25, 0)
  const ultima = linhas * (voltas + 1)
  for (let i = 0; i < voltas; i++) idx.push(ultima + i, ultima + i + 1, centroPonta)
  const haste = new THREE.BufferGeometry()
  haste.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  haste.setIndex(idx)
  haste.computeVertexNormals()
  cab.deleteAttribute('uv')
  return juntar([cab, haste])
}

/** junta geometrias indexadas (posição e normal) */
function juntar(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], ind: number[] = []
  for (const g of gs) {
    const base = pos.length / 3
    const p = g.getAttribute('position'), n = g.getAttribute('normal')
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)) }
    const ix = g.index
    if (ix) for (let i = 0; i < ix.count; i++) ind.push(base + ix.getX(i))
    else for (let i = 0; i < p.count; i++) ind.push(base + i)
    g.dispose()
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  out.setIndex(ind)
  return out
}

/** Põe um parafuso com o topo da cabeça em `cabeca`, apontando para `dir`. */
export function posarParafuso(m: THREE.Object3D, cabeca: THREE.Vector3, dir: THREE.Vector3) {
  m.position.copy(cabeca)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
}

// ------------------------------------------------------------------ placa moldada
type P2 = [number, number]
export interface FuroPlaca { s: number; t: number; tipo: 'bloqueado' | 'combinado' | 'fio' }
export interface PlacaMoldadaOpcoes {
  /** malhas do osso sobre as quais a placa assenta (posição de mundo) */
  alvos: THREE.Mesh[]
  /** origem da coordenada s: y do topo do osso; s cresce para distal (+Y) */
  y0: number
  /** linha média da placa: z em função de s (mm) */
  zMeio: (s: number) => number
  /** contorno: extensão para t negativo e para t positivo em função de s (mm); s de `sIni` a `sFim` */
  largura: (s: number) => [number, number]
  sIni: number
  sFim: number
  furos: FuroPlaca[]
  espessura?: number
  folga?: number
  modesto?: boolean
}

/**
 * Placa lateral moldada: um "campo de altura" x(y, z) do lado lateral (−X) do osso, tirado dos vértices da malha,
 * suavizado sem entrar no osso; a placa é um contorno 2D (cabeça alargada, corpo estreito, furos) refinado em
 * triângulos pequenos e dobrado sobre essa superfície, com espessura pela normal e bordas arredondadas.
 */
export function placaMoldada(o: PlacaMoldadaOpcoes): THREE.BufferGeometry {
  const T = o.espessura ?? 3.5, folga = o.folga ?? 0.35
  const passo = 0.75
  // ---------- campo de altura (x mínimo = mais lateral) por célula y,z
  const zs: number[] = []
  for (let s = o.sIni; s <= o.sFim; s += 2) zs.push(o.zMeio(s))
  const zMin = Math.min(...zs) - 36, zMax = Math.max(...zs) + 36
  const yMin = o.y0 + o.sIni - 6, yMax = o.y0 + o.sFim + 6
  const NY = Math.ceil((yMax - yMin) / passo) + 1, NZ = Math.ceil((zMax - zMin) / passo) + 1
  const bruto = new Float32Array(NY * NZ).fill(Infinity)
  // rasteriza cada triângulo no plano (y, z) e guarda o x mais lateral (o que se vê de −X)
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3()
  for (const m of o.alvos) {
    m.updateWorldMatrix(true, false)
    const p = m.geometry.getAttribute('position'), ix = m.geometry.index
    const nT = ix ? ix.count / 3 : p.count / 3
    for (let f = 0; f < nT; f++) {
      const ia = ix ? ix.getX(3 * f) : 3 * f, ib = ix ? ix.getX(3 * f + 1) : 3 * f + 1, ic = ix ? ix.getX(3 * f + 2) : 3 * f + 2
      A.fromBufferAttribute(p, ia).applyMatrix4(m.matrixWorld); B.fromBufferAttribute(p, ib).applyMatrix4(m.matrixWorld); C.fromBufferAttribute(p, ic).applyMatrix4(m.matrixWorld)
      const y0 = Math.max(0, Math.ceil((Math.min(A.y, B.y, C.y) - yMin) / passo)), y1 = Math.min(NY - 1, Math.floor((Math.max(A.y, B.y, C.y) - yMin) / passo))
      const z0 = Math.max(0, Math.ceil((Math.min(A.z, B.z, C.z) - zMin) / passo)), z1 = Math.min(NZ - 1, Math.floor((Math.max(A.z, B.z, C.z) - zMin) / passo))
      if (y0 > y1 || z0 > z1) continue
      const det = (B.y - A.y) * (C.z - A.z) - (C.y - A.y) * (B.z - A.z)
      if (Math.abs(det) < 1e-9) continue
      for (let iy = y0; iy <= y1; iy++) for (let iz = z0; iz <= z1; iz++) {
        const py = yMin + iy * passo - A.y, pz = zMin + iz * passo - A.z
        const u = (py * (C.z - A.z) - (C.y - A.y) * pz) / det, w = ((B.y - A.y) * pz - py * (B.z - A.z)) / det
        if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue
        const x = A.x + u * (B.x - A.x) + w * (C.x - A.x)
        const k = iy * NZ + iz
        if (x < bruto[k]) bruto[k] = x
      }
    }
  }
  // preenche células vazias pelos vizinhos (difusão só nas vazias)
  const campo = Float32Array.from(bruto)
  for (let it = 0; it < 60; it++) {
    let faltam = 0
    const prox = Float32Array.from(campo)
    for (let iy = 0; iy < NY; iy++) for (let iz = 0; iz < NZ; iz++) {
      const k = iy * NZ + iz
      if (Number.isFinite(campo[k])) continue
      let s = 0, n = 0
      for (const [dy, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const y = iy + dy, z = iz + dz
        if (y < 0 || z < 0 || y >= NY || z >= NZ) continue
        const w = campo[y * NZ + z]
        if (Number.isFinite(w)) { s += w; n++ }
      }
      if (n) prox[k] = s / n; else faltam++
    }
    campo.set(prox)
    if (!faltam) break
  }
  for (let k = 0; k < campo.length; k++) if (!Number.isFinite(campo[k])) campo[k] = 0
  // perto da borda do platô a superfície lateral "foge" para medial: de distal para proximal ela só pode recuar devagar
  for (let iz = 0; iz < NZ; iz++) for (let iy = NY - 2; iy >= 0; iy--) {
    const k = iy * NZ + iz
    campo[k] = Math.min(campo[k], campo[k + NZ] + 0.35 * passo)
  }
  const borrar = (a: Float32Array, raio: number) => {
    const t = new Float32Array(a.length), out = new Float32Array(a.length)
    for (let iy = 0; iy < NY; iy++) for (let iz = 0; iz < NZ; iz++) {
      let s = 0, n = 0
      for (let d = -raio; d <= raio; d++) { const z = iz + d; if (z >= 0 && z < NZ) { s += a[iy * NZ + z]; n++ } }
      t[iy * NZ + iz] = s / n
    }
    for (let iy = 0; iy < NY; iy++) for (let iz = 0; iz < NZ; iz++) {
      let s = 0, n = 0
      for (let d = -raio; d <= raio; d++) { const y = iy + d; if (y >= 0 && y < NY) { s += t[y * NZ + iz]; n++ } }
      out[iy * NZ + iz] = s / n
    }
    return out
  }
  // superfície lisa que não entra no osso: suaviza, mede onde passou para dentro, recua o máximo local
  let liso = borrar(borrar(campo, 3), 3)
  const entrou = new Float32Array(campo.length)
  for (let k = 0; k < campo.length; k++) entrou[k] = Math.max(0, liso[k] - campo[k])
  const maxLocal = new Float32Array(campo.length)
  const R = 4
  for (let iy = 0; iy < NY; iy++) for (let iz = 0; iz < NZ; iz++) {
    let m = 0
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
      const y = iy + a, z = iz + b
      if (y >= 0 && z >= 0 && y < NY && z < NZ) m = Math.max(m, entrou[y * NZ + z])
    }
    maxLocal[iy * NZ + iz] = m
  }
  const recuo = borrar(maxLocal, 3)
  liso = liso.map((x, k) => x - recuo[k] - folga)
  const xEm = (y: number, z: number) => {
    const fy = Math.min(NY - 1.001, Math.max(0, (y - yMin) / passo)), fz = Math.min(NZ - 1.001, Math.max(0, (z - zMin) / passo))
    const iy = Math.floor(fy), iz = Math.floor(fz), a = fy - iy, b = fz - iz
    const g = (y2: number, z2: number) => liso[y2 * NZ + z2]
    return (g(iy, iz) * (1 - a) + g(iy + 1, iz) * a) * (1 - b) + (g(iy, iz + 1) * (1 - a) + g(iy + 1, iz + 1) * a) * b
  }

  // ---------- mapa (s, t) → ponto na superfície, com t em comprimento de arco ao longo de z
  const tMax = 26, dS = 1, dT = 1
  const nS = Math.ceil((o.sFim - o.sIni + 4) / dS) + 1, nT = Math.round((2 * tMax) / dT) + 1
  const s0 = o.sIni - 2
  const grade: THREE.Vector3[] = []
  for (let i = 0; i < nS; i++) {
    const s = s0 + i * dS, y = o.y0 + s, zc = o.zMeio(s)
    // arco ao longo de z, para os dois lados
    const linha: THREE.Vector3[] = new Array(nT)
    const meio = (nT - 1) / 2
    linha[meio] = new THREE.Vector3(xEm(y, zc), y, zc)
    for (const lado of [1, -1]) {
      let z = zc, x = xEm(y, z), arco = 0, j = 1
      while (j <= meio) {
        const z2 = z + lado * 0.1, x2 = xEm(y, z2)
        const d = Math.hypot(z2 - z, x2 - x)
        if (arco + d >= j * dT) {
          const f = (j * dT - arco) / d
          linha[meio + lado * j] = new THREE.Vector3(x + (x2 - x) * f, y, z + (z2 - z) * f)
          j++
        }
        arco += d; z = z2; x = x2
      }
    }
    grade.push(...linha)
  }
  const P = (i: number, j: number) => grade[Math.min(nS - 1, Math.max(0, i)) * nT + Math.min(nT - 1, Math.max(0, j))]
  const normais: THREE.Vector3[] = grade.map((_, k) => {
    const i = Math.floor(k / nT), j = k % nT
    const ds = P(i + 1, j).clone().sub(P(i - 1, j)), dt = P(i, j + 1).clone().sub(P(i, j - 1))
    const n = new THREE.Vector3().crossVectors(ds, dt).normalize()
    if (n.x > 0) n.negate() // para fora = lateral (−X)
    return n
  })
  const mapa = (s: number, t: number, h: number, out: THREE.Vector3) => {
    const fi = Math.min(nS - 1.001, Math.max(0, (s - s0) / dS)), fj = Math.min(nT - 1.001, Math.max(0, (t + tMax) / dT))
    const i = Math.floor(fi), j = Math.floor(fj), a = fi - i, b = fj - j
    const w = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b]
    const ks = [i * nT + j, (i + 1) * nT + j, i * nT + j + 1, (i + 1) * nT + j + 1]
    out.set(0, 0, 0)
    const n = new THREE.Vector3()
    for (let q = 0; q < 4; q++) { out.addScaledVector(grade[ks[q]], w[q]); n.addScaledVector(normais[ks[q]], w[q]) }
    return out.addScaledVector(n.normalize(), h)
  }

  // ---------- contorno 2D (s, t) e furos
  const contorno: P2[] = []
  const passos = o.modesto ? 70 : 120
  const lado = (sinal: number) => {
    const pts: P2[] = []
    for (let k = 0; k <= passos; k++) {
      const s = o.sIni + ((o.sFim - o.sIni) * k) / passos
      const [neg, pos] = o.largura(s)
      pts.push([s, sinal > 0 ? pos : -neg])
    }
    return pts
  }
  for (const p of [...lado(1), ...lado(-1).reverse()]) {
    const u = contorno[contorno.length - 1]
    if (!u || Math.hypot(p[0] - u[0], p[1] - u[1]) > 1e-4) contorno.push(p)
  }
  if (Math.hypot(contorno[0][0] - contorno[contorno.length - 1][0], contorno[0][1] - contorno[contorno.length - 1][1]) < 1e-4) contorno.pop()
  const lmax = o.modesto ? 2.4 : 1.7
  const suave = reamostrar(chaikin(chaikin(contorno)), lmax * 0.8)
  const furos: P2[][] = o.furos.map((f) => contornoFuro(f, Math.max(o.modesto ? 12 : 16, Math.round((2 * Math.PI * (f.tipo === 'fio' ? 1 : 3)) / (o.modesto ? 0.9 : 0.6)))))
  // ---------- triângulos do topo: Delaunay de contorno + furos + pontos internos em malha hexagonal
  const lacos = [suave, ...furos]
  const vs: P2[] = lacos.flat()
  const dentro = (p: P2) => lacos.reduce((n, l) => n + (dentroPoligono(p, l) ? 1 : 0), 0) % 2 === 1
  const sMin = Math.min(...suave.map((p) => p[0])), sMax = Math.max(...suave.map((p) => p[0]))
  const tMin = Math.min(...suave.map((p) => p[1])), tMax2 = Math.max(...suave.map((p) => p[1]))
  const hy = lmax * 0.866
  for (let r = 0, s = sMin; s <= sMax; s += hy, r++) for (let t = tMin + (r % 2 ? lmax / 2 : 0); t <= tMax2; t += lmax) {
    const p: P2 = [s, t]
    if (!dentro(p)) continue
    let perto = false
    for (const l of lacos) { for (const q of l) if (Math.hypot(q[0] - s, q[1] - t) < lmax * 0.62) { perto = true; break } if (perto) break }
    if (!perto) vs.push(p)
  }
  const faces = delaunay(vs).filter(([a, b, c]) => dentro([(vs[a][0] + vs[b][0] + vs[c][0]) / 3, (vs[a][1] + vs[b][1] + vs[c][1]) / 3]))
    .map(([a, b, c]) => (area(vs[a], vs[b], vs[c]) > 0 ? [a, b, c] : [a, c, b]) as [number, number, number])
  // ---------- bordas: arestas de contorno (usadas por um só triângulo), com normal 2D para fora do material
  const usos = new Map<string, [number, number]>()
  for (const [a, b, c] of faces) for (const [p, q] of [[a, b], [b, c], [c, a]]) {
    const k = p < q ? `${p},${q}` : `${q},${p}`
    if (usos.has(k)) usos.delete(k); else usos.set(k, [p, q])
  }
  const borda = [...usos.values()]
  const n2 = new Map<number, P2>()
  for (const [p, q] of borda) {
    const d: P2 = [vs[q][0] - vs[p][0], vs[q][1] - vs[p][1]]
    const l = Math.hypot(...d) || 1
    const nn: P2 = [d[1] / l, -d[0] / l]
    for (const i of [p, q]) { const a = n2.get(i) ?? [0, 0]; n2.set(i, [a[0] + nn[0], a[1] + nn[1]]) }
  }
  for (const [i, a] of n2) { const l = Math.hypot(...a) || 1; n2.set(i, [a[0] / l, a[1] / l]) }
  // perfil da borda (afastamento, altura): canto de baixo pequeno, de cima maior
  const rb = 0.5, rt = 1.1
  const perfil: P2[] = []
  for (let k = 0; k <= 3; k++) { const a = (k / 3) * (Math.PI / 2); perfil.push([rb * Math.sin(a), rb * (1 - Math.cos(a))]) }
  for (let k = 0; k <= 4; k++) { const a = (k / 4) * (Math.PI / 2); perfil.push([rt * Math.cos(a), T - rt + rt * Math.sin(a)]) }

  const pos: number[] = []
  const ind: number[] = []
  const tmp = new THREE.Vector3()
  const add = (s: number, t: number, h: number) => { mapa(s, t, h, tmp); pos.push(tmp.x, tmp.y, tmp.z); return pos.length / 3 - 1 }
  const topo = vs.map((p) => add(p[0], p[1], T))
  const base = vs.map((p) => add(p[0], p[1], 0))
  for (const [a, b, c] of faces) { ind.push(topo[a], topo[b], topo[c]); ind.push(base[a], base[c], base[b]) }
  // anéis da borda: k = 0 é a base, o último é o topo (compartilham os vértices das faces)
  const aneis = new Map<number, number[]>()
  for (const i of n2.keys()) {
    const [nx, ny] = n2.get(i)!
    aneis.set(i, perfil.map(([d, h], k) => (k === 0 ? base[i] : k === perfil.length - 1 ? topo[i] : add(vs[i][0] + nx * d, vs[i][1] + ny * d, h))))
  }
  for (const [p, q] of borda) {
    const A = aneis.get(p)!, B = aneis.get(q)!
    for (let k = 0; k < perfil.length - 1; k++) ind.push(A[k], B[k], B[k + 1], A[k], B[k + 1], A[k + 1])
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(ind)
  // orientação: o topo deve olhar para fora (−X); se não, inverte tudo
  const [a, b, c] = [ind[0], ind[1], ind[2]].map((i) => new THREE.Vector3(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]))
  const nTopo = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a))
  if (nTopo.x > 0) { for (let i = 0; i < ind.length; i += 3) { const x = ind[i + 1]; ind[i + 1] = ind[i + 2]; ind[i + 2] = x } g.setIndex(ind) }
  g.computeVertexNormals()
  return g
}

const area = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

/** pontos igualmente espaçados ao longo de um contorno fechado */
function reamostrar(pts: P2[], passo: number): P2[] {
  const seg = pts.map((a, i) => { const b = pts[(i + 1) % pts.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]) })
  const total = seg.reduce((x, y) => x + y, 0)
  const n = Math.max(8, Math.round(total / passo))
  const out: P2[] = []
  let i = 0, acum = 0
  for (let k = 0; k < n; k++) {
    const alvo = (k * total) / n
    while (acum + seg[i] < alvo) { acum += seg[i]; i++ }
    const a = pts[i], b = pts[(i + 1) % pts.length], f = seg[i] ? (alvo - acum) / seg[i] : 0
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f])
  }
  return out
}

function chaikin(pts: P2[]): P2[] {
  const out: P2[] = []
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]
    out.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]])
  }
  return out
}

/** contorno do furo: bloqueado = círculo; combinado = círculo + fenda de compressão para distal; fio = círculo pequeno */
function contornoFuro(f: FuroPlaca, n: number): P2[] {
  const dentro = (s: number, t: number) => {
    const dc = Math.hypot(s - f.s, t - f.t)
    if (f.tipo === 'fio') return dc <= 1.0
    if (f.tipo === 'bloqueado') return dc <= 2.9
    if (dc <= 2.8) return true
    const u = Math.min(Math.max(s - f.s, 0), 3.4) // fenda de f.s a f.s + 3,4
    return Math.hypot(s - (f.s + u), t - f.t) <= 2.35
  }
  const cs = f.tipo === 'combinado' ? f.s + 1.5 : f.s
  const pts: P2[] = []
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2, ds = Math.cos(a), dt = Math.sin(a)
    let lo = 0, hi = 8
    for (let it = 0; it < 22; it++) { const m = (lo + hi) / 2; if (dentro(cs + ds * m, f.t + dt * m)) lo = m; else hi = m }
    pts.push([cs + ds * lo, f.t + dt * lo])
  }
  return pts
}

function dentroPoligono(p: P2, l: P2[]): boolean {
  let d = false
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
    const [xi, yi] = l[i], [xj, yj] = l[j]
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) d = !d
  }
  return d
}

/** Delaunay (Bowyer-Watson) simples: bom para ~2 mil pontos */
function delaunay(pts: P2[]): [number, number, number][] {
  const n = pts.length
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  const mx = Math.min(...xs), Mx = Math.max(...xs), my = Math.min(...ys), My = Math.max(...ys)
  const d = Math.max(Mx - mx, My - my) * 20, cx = (mx + Mx) / 2, cy = (my + My) / 2
  const P: P2[] = [...pts, [cx - d, cy - d], [cx + d, cy - d], [cx, cy + d]]
  type Tri = { v: [number, number, number]; cx: number; cy: number; r2: number }
  const circ = (a: number, b: number, c: number): Tri => {
    const [ax, ay] = P[a], [bx, by] = P[b], [cx2, cy2] = P[c]
    const D = 2 * (ax * (by - cy2) + bx * (cy2 - ay) + cx2 * (ay - by)) || 1e-12
    const ux = ((ax * ax + ay * ay) * (by - cy2) + (bx * bx + by * by) * (cy2 - ay) + (cx2 * cx2 + cy2 * cy2) * (ay - by)) / D
    const uy = ((ax * ax + ay * ay) * (cx2 - bx) + (bx * bx + by * by) * (ax - cx2) + (cx2 * cx2 + cy2 * cy2) * (bx - ax)) / D
    return { v: [a, b, c], cx: ux, cy: uy, r2: (ax - ux) ** 2 + (ay - uy) ** 2 }
  }
  let tris: Tri[] = [circ(n, n + 1, n + 2)]
  for (let i = 0; i < n; i++) {
    const [px, py] = P[i]
    const ruins: Tri[] = [], ficam: Tri[] = []
    for (const t of tris) ((px - t.cx) ** 2 + (py - t.cy) ** 2 < t.r2 ? ruins : ficam).push(t)
    const arestas = new Map<string, [number, number]>()
    for (const t of ruins) for (const [a, b] of [[t.v[0], t.v[1]], [t.v[1], t.v[2]], [t.v[2], t.v[0]]]) {
      const k = a < b ? `${a},${b}` : `${b},${a}`
      if (arestas.has(k)) arestas.delete(k); else arestas.set(k, [a, b])
    }
    for (const [a, b] of arestas.values()) ficam.push(circ(a, b, i))
    tris = ficam
  }
  return tris.filter((t) => t.v.every((k) => k < n)).map((t) => t.v)
}

// ------------------------------------------------------------------ componente femoral da ATJ (genérico)
/**
 * Componente femoral genérico (incisura aberta): côndilos com o perfil sagital em "J" (arco distal e posterior
 * contínuos), bordas arredondadas, escudo anterior com o sulco troclear, incisura intercondilar e dois pinos.
 * Referencial da peça: Y proximal, Z anterior, origem no centro da face do corte distal (como o .glb que substitui).
 */
export function femoralGenerico(modesto = false): THREE.BufferGeometry {
  // perfil sagital (u = z anterior, v = y proximal): de cima do escudo, pela face externa, até o alto do côndilo posterior
  const externo = new THREE.SplineCurve([
    new THREE.Vector2(26.5, 43), new THREE.Vector2(28, 32), new THREE.Vector2(28.6, 20), new THREE.Vector2(26.5, 8),
    new THREE.Vector2(20.5, -2.5), new THREE.Vector2(11, -8.4), new THREE.Vector2(0, -9.8), new THREE.Vector2(-10, -9.4),
    new THREE.Vector2(-19, -7), new THREE.Vector2(-27, -1.5), new THREE.Vector2(-32.5, 6.5), new THREE.Vector2(-34.6, 15),
    new THREE.Vector2(-33.6, 23), new THREE.Vector2(-30.5, 29.5),
  ]).getPoints(modesto ? 40 : 70)
  // cortes ósseos (face interna): posterior, chanfro posterior, distal, chanfro anterior, anterior
  const cortes = [new THREE.Vector2(-27.6, 30), new THREE.Vector2(-27.6, 9), new THREE.Vector2(-18, 0), new THREE.Vector2(12, 0), new THREE.Vector2(22, 10), new THREE.Vector2(22, 43)]
  // A flange é única. Evitar sobrepor dois escudos sólidos ao sulco central.
  const perfil = new THREE.Shape([...externo.filter(p => p.x <= 12), ...cortes.slice(0, 4)])
  const bevel = { bevelEnabled: true, bevelThickness: 3.2, bevelSize: 1.2, bevelSegments: modesto ? 3 : 5, curveSegments: 8 }
  const extrudarX = (forma: THREE.Shape, x0: number, x1: number) => {
    const g = new THREE.ExtrudeGeometry(forma, { ...bevel, depth: Math.max(0.1, x1 - x0 - 2 * bevel.bevelThickness), steps: 1 })
    g.translate(0, 0, bevel.bevelThickness)
    g.rotateY(-Math.PI / 2) // (u, v, w) → x = −w, z = u
    g.translate(x1, 0, 0)
    return g.index ? g.toNonIndexed() : g
  }
  const lateral = extrudarX(perfil, -34.5, -8)
  const medial = extrudarX(perfil, 8, 34.5)
  // escudo anterior inteiro (só a parte da frente do perfil), com o sulco troclear escavado no meio
  const frente = new THREE.Shape([...externo.filter((p) => p.x > 9), new THREE.Vector2(9, -6.5), new THREE.Vector2(12, 0), new THREE.Vector2(22, 10), new THREE.Vector2(22, 43)])
  const escudo = new THREE.ExtrudeGeometry(frente, { ...bevel, depth: 69 - 2 * bevel.bevelThickness, steps: modesto ? 14 : 28 })
  escudo.translate(0, 0, bevel.bevelThickness); escudo.rotateY(-Math.PI / 2); escudo.translate(34.5, 0, 0)
  const pe = escudo.getAttribute('position')
  for (let i = 0; i < pe.count; i++) {
    const x = pe.getX(i), y = pe.getY(i), z = pe.getZ(i)
    if (z < 23) continue // só a face articular
    const fundo = 3.6 * Math.exp(-((x / 9.5) ** 2)) * Math.min(1, Math.max(0, (46 - y) / 10))
    pe.setZ(i, z - fundo)
  }
  // O inserto da cena não tem poste. Deixar a incisura aberta entre os dois côndilos.
  const pino = (x: number) => { const g = new THREE.CylinderGeometry(3, 3.3, 11, modesto ? 12 : 20); g.translate(x, 5.5, 2); return g }
  const semIndice = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g) // ExtrudeGeometry já vem sem índice
  const partes = [lateral, medial, semIndice(escudo), semIndice(pino(-19)), semIndice(pino(19))]
  for (const p of partes) { p.deleteAttribute('uv'); p.deleteAttribute('normal') }
  const total = partes.reduce((s, g) => s + g.getAttribute('position').count, 0)
  const arr = new Float32Array(total * 3)
  let o = 0
  for (const g of partes) { const a = g.getAttribute('position').array as Float32Array; arr.set(a, o); o += a.length; g.dispose() }
  // escudo anterior afinando para cima (forma de escudo, não de bloco)
  for (let i = 0; i < arr.length; i += 3) {
    const y = arr[i + 1], z = arr[i + 2]
    if (z < 9) {
      // Abaulamento distal e posterior. Parâmetros de ilustração, sem cota clínica.
      const borda = ((Math.abs(arr[i]) - 21.25) / 13.25) ** 2
      if (y < 0) arr[i + 1] *= 1 - 0.28 * borda
      if (z < -27.6) arr[i + 2] += (-27.6 - z) * 0.35 * borda
    }
    if (z < 12 || y < 12) continue
    const k = Math.min(1, (y - 12) / 31)
    arr[i] *= 1 - 0.24 * k * k
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(arr, 3))
  // normais suaves nas curvas, arestas vivas onde a forma dobra mais de ~40°
  return toCreasedNormals(out, (40 * Math.PI) / 180)
}
