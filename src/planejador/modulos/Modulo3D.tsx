import { ORIGENS_ATJ_3D } from './referenciasAtj3d'
import { ajustarBandeja, perfilLocal, secaoTibial } from './ajusteTibial3d'
import { ativo } from '../ativos'
/**
 * Cena 3D com os ossos REAIS do Atlas 3D (Z-Anatomy / BodyParts3D, CC BY-SA), exportados pelo
 * Blender (bench/3d-atlas/exportar.py) em mm, eixos do Blender: X mediolateral (lateral = −X no
 * lado direito), Y longitudinal (proximal = −Y), Z anteroposterior (anterior = −Z).
 *
 * Dois modos:
 *  - ATJ: corte femoral distal e tibial perpendiculares aos eixos mecânicos 3D (centro da cabeça
 *    femoral por ajuste de esfera; centro do joelho; centro do tornozelo), com a ressecção medida
 *    em mm na malha, por compartimento.
 *  - Schatzker II: fragmentos gerados por booleana na tíbia real; redução manual (controle) ou
 *    automática por ICP (núcleo rigido3d) contra o molde contralateral espelhado; placa genérica
 *    e comprimento de parafuso por raio contra a malha (Raycaster).
 * Todo número sai do núcleo determinístico ou da geometria da malha. Educacional.
 */
import { useEffect, useRef, useState } from 'react'
import { areaUtil, BarraDesfazer } from './ui'
import { BarraPlano } from '../ui/BarraPlano'
import { useHistoricoValores } from './historicoValores'
import type { LimitesValores, ValoresModulo } from '../nucleo/valoresSessao'
import * as THREE from 'three'
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { novoCarregadorGltf } from './gltf'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { cortarPorPlano, type ResultadoCorte } from '../nucleo/booleanas'
import { aparelhoModesto, femoralGenerico, materialParafuso, materialPlaca, parafuso3D, placaMoldada, posarParafuso, type FuroPlaca } from './implantes3d'
import { aplicarPose, dist3, icp, icpPontoPlano, POSE3_ZERO, quatEixoAngulo, registrarPares, soma3, v3, type Pose3, type V3 } from '../nucleo/rigido3d'

type Modo = 'atj' | 'schatzker'
/** faixas dos controles (o arquivo e a sessão não trazem nada que a tela não aceitaria) */
export const LIMITES_ATLAS: Record<Modo, LimitesValores> = {
  atj: { numeros: { femurDistal: [0, 40], tibia: [0, 40] }, opcoes: { componentes: ['sim', 'nao'] } },
  schatzker: { numeros: { reducao: [0, 1] }, opcoes: {} },
}
const reduzirUrl = () => { const v = Number(new URLSearchParams(location.search).get('reduzir') ?? 0); return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0 }
export const EXEMPLO_ATLAS: Record<Modo, () => ValoresModulo> = {
  atj: () => ({ numeros: { femurDistal: 9, tibia: 10 }, opcoes: { componentes: 'sim' } }),
  schatzker: () => ({ numeros: { reducao: reduzirUrl() }, opcoes: {} }),
}
const CASO_ATLAS: Record<Modo, { caso: string; nome: string }> = {
  atj: { caso: 'atlas-atj', nome: 'cortes de ATJ no modelo do Atlas' },
  schatzker: { caso: 'atlas-schatzker', nome: 'Schatzker II sintético no modelo do Atlas' },
}
const CHAVE_MODO = 'oq-sp-atlas3d:modo'
const modoInicial = (): Modo => {
  const u = new URLSearchParams(location.search).get('modo3d')
  if (u === 'schatzker' || u === 'atj') return u
  try { const s = sessionStorage.getItem(CHAVE_MODO); if (s === 'schatzker' || s === 'atj') return s } catch { /* sem sessão */ }
  return 'atj'
}
const limitar = (v: number, [a, b]: [number, number]) => Math.min(b, Math.max(a, v))
const f1 = (x: number) => x.toFixed(1).replace('.', ',')

function verticesMundo(m: THREE.Mesh): THREE.Vector3[] {
  m.updateWorldMatrix(true, false)
  const p = m.geometry.getAttribute('position')
  const out: THREE.Vector3[] = []
  for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld))
  return out
}

/** Ajuste algébrico de esfera (mínimos quadrados): x²+y²+z² = 2ax+2by+2cz+d. */
function ajustarEsfera(pts: THREE.Vector3[]): { c: THREE.Vector3; r: number } {
  const A = Array.from({ length: 4 }, () => new Array(4).fill(0))
  const b = new Array(4).fill(0)
  for (const p of pts) {
    const row = [2 * p.x, 2 * p.y, 2 * p.z, 1]
    const w = p.x * p.x + p.y * p.y + p.z * p.z
    for (let i = 0; i < 4; i++) { b[i] += row[i] * w; for (let j = 0; j < 4; j++) A[i][j] += row[i] * row[j] }
  }
  // Gauss
  const n = 4, M = A.map((l, i) => [...l, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    ;[M[c], M[p]] = [M[p], M[c]]
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k] }
  }
  const x = new Array(n).fill(0)
  for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]; x[r] = s / M[r][r] }
  const c = new THREE.Vector3(x[0], x[1], x[2])
  return { c, r: Math.sqrt(x[3] + c.lengthSq()) }
}

const centro = (ps: THREE.Vector3[]) => ps.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / ps.length)

export interface DadosATJ { hip: THREE.Vector3; raioCabeca: number; joelhoF: THREE.Vector3; joelhoT: THREE.Vector3; tornozelo: THREE.Vector3; femur: THREE.Mesh; tibia: THREE.Mesh }
export interface ResATJ { femurM: number; femurL: number; tibiaM: number; tibiaL: number; hka: number; raioCabeca: number; planos: { nF: [number, number, number]; dF: number; nT: [number, number, number]; dT: number } }

export function montarATJ(cena: THREE.Scene, membro: THREE.Group): { dados: DadosATJ; aplicar: (espF: number, espT: number) => ResATJ } {
  const femur = membro.getObjectByName('femur_r') as THREE.Mesh
  const tibia = membro.getObjectByName('tibia_r') as THREE.Mesh
  const vf = verticesMundo(femur), vt = verticesMundo(tibia)
  const yminF = Math.min(...vf.map((v) => v.y)), ymaxF = Math.max(...vf.map((v) => v.y))
  const xsF = vf.map((v) => v.x); const xMed = (Math.min(...xsF) + Math.max(...xsF)) / 2
  // cabeça femoral: pontos proximais do lado medial (+X no lado direito) → esfera
  const cabeca = ajustarEsfera(vf.filter((v) => v.y < yminF + 45 && v.x > xMed))
  const distF = vf.filter((v) => v.y > ymaxF - 15)
  const joelhoF = centro(distF)
  const yminT = Math.min(...vt.map((v) => v.y)), ymaxT = Math.max(...vt.map((v) => v.y))
  const joelhoT = centro(vt.filter((v) => v.y < yminT + 10))
  const tornozelo = centro(vt.filter((v) => v.y > ymaxT - 8))
  const dados: DadosATJ = { hip: cabeca.c, raioCabeca: cabeca.r, joelhoF, joelhoT, tornozelo, femur, tibia }

  // eixos mecânicos (unitários) apontando para a articulação do joelho
  const eF = joelhoF.clone().sub(cabeca.c).normalize() // proximal → distal
  const eT = joelhoT.clone().sub(tornozelo).normalize() // distal → proximal
  const medial = new THREE.Vector3(1, 0, 0)
  const plF = new THREE.Plane(), plT = new THREE.Plane()
  const fantasmaF = femur.clone(); const fantasmaT = tibia.clone()
  const matOsso = (femur.material as THREE.MeshStandardMaterial)
  const matCorte = new THREE.MeshStandardMaterial({ color: 0xff7a70, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  const plFinv = new THREE.Plane(), plTinv = new THREE.Plane()
  fantasmaF.material = matCorte.clone(); (fantasmaF.material as THREE.Material).clippingPlanes = [plFinv]
  fantasmaT.material = matCorte.clone(); (fantasmaT.material as THREE.Material).clippingPlanes = [plTinv]
  femur.material = matOsso.clone(); (femur.material as THREE.Material).clippingPlanes = [plF]
  tibia.material = matOsso.clone(); (tibia.material as THREE.Material).clippingPlanes = [plT]
  cena.add(fantasmaF, fantasmaT)
  // linha dos eixos
  const linha = (a: THREE.Vector3, b: THREE.Vector3, cor: number) => {
    const g = new THREE.BufferGeometry().setFromPoints([a, b])
    const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color: cor, dashSize: 6, gapSize: 4, depthTest: false }))
    l.computeLineDistances(); l.renderOrder = 10; cena.add(l)
  }
  linha(cabeca.c, tornozelo, 0xff7a70)
  linha(cabeca.c, joelhoF, 0x4fb3a5); linha(joelhoT, tornozelo, 0x4fb3a5)
  const bola = new THREE.Mesh(new THREE.SphereGeometry(cabeca.r, 32, 16), new THREE.MeshBasicMaterial({ color: 0xf4cf7c, wireframe: true, transparent: true, opacity: 0.35 }))
  bola.position.copy(cabeca.c); cena.add(bola)

  const aplicar = (espF: number, espT: number): ResATJ => {
    // fêmur: nível do ponto MAIS distal ao longo do eixo; corte espF acima dele
    const profF = vf.map((v) => v.clone().sub(joelhoF).dot(eF))
    const maxF = Math.max(...profF)
    const nivelF = maxF - espF
    // plano mantém o que fica ACIMA (proximal): normal = −eF, constante tal que n·p + c = 0 no nível
    const pF = joelhoF.clone().add(eF.clone().multiplyScalar(nivelF))
    plF.setFromNormalAndCoplanarPoint(eF.clone().negate(), pF)
    plFinv.setFromNormalAndCoplanarPoint(eF.clone(), pF)
    const ladoF = (med: boolean) => Math.max(0, ...vf.filter((v) => (v.x > joelhoF.x) === med && v.clone().sub(joelhoF).dot(eF) > nivelF - 30).map((v) => v.clone().sub(joelhoF).dot(eF) - nivelF))
    const profT = vt.map((v) => v.clone().sub(joelhoT).dot(eT))
    const maxT = Math.max(...profT)
    const nivelT = maxT - espT
    const pT = joelhoT.clone().add(eT.clone().multiplyScalar(nivelT))
    plT.setFromNormalAndCoplanarPoint(eT.clone().negate(), pT)
    plTinv.setFromNormalAndCoplanarPoint(eT.clone(), pT)
    const ladoT = (med: boolean) => Math.max(0, ...vt.filter((v) => (v.x > joelhoT.x) === med && v.clone().sub(joelhoT).dot(eT) > nivelT - 30).map((v) => v.clone().sub(joelhoT).dot(eT) - nivelT))
    // HKA no plano coronal (XY): ângulo entre o eixo do fêmur e o da tíbia
    const fc = new THREE.Vector2(eF.x, eF.y).normalize(), tc = new THREE.Vector2(-eT.x, -eT.y).normalize()
    const desvio = Math.atan2(fc.x * tc.y - fc.y * tc.x, fc.dot(tc)) * 180 / Math.PI
    void medial
    return { femurM: ladoF(true), femurL: ladoF(false), tibiaM: ladoT(true), tibiaL: ladoT(false), hka: 180 - Math.abs(desvio), raioCabeca: cabeca.r,
      planos: { nF: [eF.x, eF.y, eF.z], dF: eF.dot(pF), nT: [eT.x, eT.y, eT.z], dT: eT.dot(pT) } }
  }
  return { dados, aplicar }
}

// ------------------------------------------------------------------ componentes genéricos da ATJ (Blender)
/** Peças do joelho exportadas por scripts/planejador/blender/implantes.py (glTF: X médio-lateral,
 * Y proximal, Z anterior; origem no centro da face de corte; 70 mm no fêmur e 72 mm na tíbia). */
export interface ComponentesATJ3D { femur: THREE.Object3D; tibia: THREE.Object3D; inserto: THREE.Object3D }

/** Base ortonormal com y = proximal da peça e z = anterior do osso (−Z do mundo) projetado no plano de corte. */
function basePeca(proximal: THREE.Vector3): { x: THREE.Vector3; y: THREE.Vector3; z: THREE.Vector3 } {
  const y = proximal.clone().normalize()
  const ant = new THREE.Vector3(0, 0, -1)
  const z = ant.sub(y.clone().multiplyScalar(ant.dot(y))).normalize()
  return { x: new THREE.Vector3().crossVectors(y, z), y, z }
}

/** Centro e largura médio-lateral da fatia do osso logo acima do plano de corte. */
function fatia(vs: THREE.Vector3[], p: THREE.Vector3, b: { x: THREE.Vector3; y: THREE.Vector3; z: THREE.Vector3 }, altura = 4) {
  const sel = vs.map((v) => v.clone().sub(p)).filter((d) => { const h = d.dot(b.y); return h > 0 && h < altura })
  if (!sel.length) return null
  const xs = sel.map((d) => d.dot(b.x)), zs = sel.map((d) => d.dot(b.z))
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
  return { centro: p.clone().add(b.x.clone().multiplyScalar((x0 + x1) / 2)).add(b.z.clone().multiplyScalar((z0 + z1) / 2)), largura: x1 - x0, ap: z1 - z0 }
}

function pousar(o: THREE.Object3D, b: { x: THREE.Vector3; y: THREE.Vector3; z: THREE.Vector3 }, pos: THREE.Vector3, sx: number, sy: number) {
  const m = new THREE.Matrix4().makeBasis(b.x, b.y, b.z).multiply(new THREE.Matrix4().makeScale(sx, sy, sx))
  m.setPosition(pos)
  o.matrixAutoUpdate = false
  o.matrix.copy(m)
  o.matrixWorldNeedsUpdate = true
}

// Trocar a vista ou ocultar as peças não modifica o contorno do mesmo corte.
const ultimoAjuste = new WeakMap<ComponentesATJ3D, { planos: ResATJ['planos']; dados: DadosATJ; valor: ReturnType<typeof ajustarBandeja> }>()

/** Peças didáticas, sem marca. A escala transversal é apenas gráfica. O corte não
 * determina a espessura do polietileno nem o comprimento da quilha. */
export function posicionarComponentes(c: ComponentesATJ3D, d: DadosATJ, planos: ResATJ['planos'], explodida = false) {
  const nF = new THREE.Vector3(...planos.nF), nT = new THREE.Vector3(...planos.nT)
  const bF = basePeca(nF.clone().negate()), bT = basePeca(nT)
  const pF = d.joelhoF.clone().addScaledVector(nF, planos.dF - d.joelhoF.dot(nF))
  const pT = d.joelhoT.clone().addScaledVector(nT, planos.dT - d.joelhoT.dot(nT))
  const femoral = perfilLocal(c.femur)
  const dimensoes = new THREE.Box2().setFromPoints(femoral.perfil).getSize(new THREE.Vector2())
  const f = fatia(verticesMundo(d.femur), pF, bF, 25)
  const cache = ultimoAjuste.get(c)
  const ajuste = cache?.planos === planos && cache.dados === d ? cache.valor : ajustarBandeja(secaoTibial(d.tibia, pT, bT), c.tibia, c.inserto)
  ultimoAjuste.set(c, { planos, dados: d, valor: ajuste })
  if (!f || !ajuste || !(dimensoes.x > 0 && dimensoes.y > 0)) return null
  const sF = Math.min(f.ap / dimensoes.y, f.largura / dimensoes.x)
  if (!(sF > 0)) return null
  const centroT = pT.addScaledVector(bT.x, ajuste.meio.x).addScaledVector(bT.z, ajuste.meio.y)
  // Vista explodida: deslocamentos apenas visuais, relativos ao tamanho das próprias peças.
  const deslocamento = explodida ? perfilLocal(c.tibia).altura / 2 : 0
  pousar(c.femur, bF, f.centro.addScaledVector(bF.y, deslocamento), sF, sF)
  pousar(c.tibia, bT, centroT.clone().addScaledVector(bT.y, -deslocamento), ajuste.escala, 1)
  pousar(c.inserto, bT, centroT, ajuste.escala, 1)
  return { apFemur: f.ap, larguraTibia: ajuste.largura, alturaInserto: perfilLocal(c.inserto).altura }
}

// ------------------------------------------------------------------ Schatzker 3D
const DESLOC_LAT: Pose3 = { q: quatEixoAngulo(v3(0, 0, 1), -6), t: v3(-3, 5, 0) } // abre lateral, desce 5 mm, roda 6° no coronal
const DESLOC_DEP: Pose3 = { q: quatEixoAngulo(v3(1, 0, 0), 4), t: v3(0, 8, 1) } // afunda 8 mm

function poseInterpolada(p: Pose3, s: number, pivo: V3): Pose3 {
  // fração s ∈ [0,1] do deslocamento (0 = deslocado, 1 = reduzido), em torno do pivô
  const q = p.q
  const ang = 2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180 / Math.PI
  const eixo = Math.hypot(q.x, q.y, q.z) > 1e-9 ? v3(q.x, q.y, q.z) : v3(1, 0, 0)
  const qs = quatEixoAngulo(eixo, ang * (1 - s) * Math.sign(q.w || 1))
  const t = v3(p.t.x * (1 - s), p.t.y * (1 - s), p.t.z * (1 - s))
  // rotação em torno do pivô: p' = R(p − c) + c + t
  const rc = aplicarPose({ q: qs, t: v3(0, 0, 0) }, pivo)
  return { q: qs, t: v3(pivo.x - rc.x + t.x, pivo.y - rc.y + t.y, pivo.z - rc.z + t.z) }
}

function aplicarNoObjeto(o: THREE.Object3D, p: Pose3) {
  o.quaternion.set(p.q.x, p.q.y, p.q.z, p.q.w)
  o.position.set(p.t.x, p.t.y, p.t.z)
}

/** Fragmentos, molde contralateral, redução (manual e por marcos + ICP), placa e parafusos medidos por raio.
 * Extraído do Modulo3D sem mudar nenhum cálculo: usado pelo módulo anterior e pela v2 (Ossos3D). */
export interface Schatzker3D {
  frags: { lat: THREE.Mesh; dep: THREE.Mesh; pivoLat: V3; pivoDep: V3 }
  atualizar: (s: number) => void
  rodarICP: () => void
  placa: THREE.Group
  parafusos: { y: number; medido: number; sugerido: number }[]
  alvo: THREE.Vector3
}
export function montarSchatzker(cena: THREE.Scene, raizGltf: THREE.Object3D, loader: GLTFLoader, render: () => void,
  cb: { setIcpInfo: (s: string) => void; setReducao: (x: number, grupo?: string) => void }, reducaoInicial: number): Schatzker3D {
  const lat = raizGltf.getObjectByName('frag_lateral') as THREE.Mesh
  const dep = raizGltf.getObjectByName('frag_depressao') as THREE.Mesh
  ;(lat.material as THREE.MeshStandardMaterial).color.set(0xf4cf7c)
  ;(dep.material as THREE.MeshStandardMaterial).color.set(0xff9a78)
  const femur = raizGltf.getObjectByName('femur_r') as THREE.Mesh
  ;(femur.material as THREE.MeshStandardMaterial).transparent = true
  ;(femur.material as THREE.MeshStandardMaterial).opacity = 0.18
  const vLat = verticesMundo(lat), vDep = verticesMundo(dep)
  const cl = centro(vLat), cd = centro(vDep)
  const pivoLat = v3(cl.x, cl.y, cl.z), pivoDep = v3(cd.x, cd.y, cd.z)
  const frags = { lat, dep, pivoLat, pivoDep }
  const restante = raizGltf.getObjectByName('tibia_restante') as THREE.Mesh
  // molde contralateral: tíbia ESQUERDA do Atlas espelhada no plano sagital (x → −x), carregada à parte
  let molde: V3[] = [], normaisMolde: V3[] = []
  loader.load(ativo('ossos/tibia_e.glb'), (ge) => {
    ge.scene.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return
      const mm = o as THREE.Mesh
      mm.geometry.computeVertexNormals()
      molde = verticesMundo(mm).map((p) => v3(-p.x, p.y, p.z))
      const nAttr = mm.geometry.getAttribute('normal')
      normaisMolde = Array.from({ length: nAttr.count }, (_, i) => v3(-nAttr.getX(i), nAttr.getY(i), nAttr.getZ(i)))
    })
  })
  const atualizar = (s: number) => {
    aplicarNoObjeto(lat, poseInterpolada(DESLOC_LAT, s, pivoLat))
    aplicarNoObjeto(dep, poseInterpolada(DESLOC_DEP, s, pivoDep))
    render()
  }
  // superfície útil do fragmento: exclui as faces da fratura (plano do traço e cilindro da
  // depressão, conhecidos pela geração em schatzker_d.json), que não existem no molde
  let superficie: THREE.Vector3[] = vLat
  let supDep: THREE.Vector3[] = vDep
  fetch(ativo('ossos/schatzker_d.json')).then((r) => r.json()).then((info) => {
    // depressão: só a face articular (fora da parede do cilindro e da tampa inferior plana)
    const cc = info.depressao.centro, rr = info.depressao.raio
    const yMax = Math.max(...vDep.map((p) => p.y))
    supDep = vDep.filter((p) => Math.abs(Math.hypot(p.x - cc[0], p.z - cc[2]) - rr) > 0.4 && p.y < yMax - 0.4)
    const p1 = info.tracoCisalhamento.p1, nl = info.tracoCisalhamento.normalLateral
    const c = info.depressao.centro, raio = info.depressao.raio
    superficie = vLat.filter((p) => {
      const dPlano = Math.abs((p.x - p1[0]) * nl[0] + (p.y - p1[1]) * nl[1])
      const dCil = Math.abs(Math.hypot(p.x - c[0], p.z - c[2]) - raio)
      return dPlano > 0.4 && dCil > 0.4
    })
  })
  const rodarICP = () => {
    if (!molde.length) { cb.setIcpInfo('O molde contralateral ainda está carregando.'); return }
    // redução de MÚLTIPLOS fragmentos: cada um (cunha lateral e depressão) é registrado no molde:
    // 4 marcos "clicados" (com erro simulado de ~1 mm) → ICP ponto a ponto → ponto a plano com poda.
    const linhas: string[] = []
    const reduzir = (nome: string, verts: THREE.Vector3[], desloc: Pose3, pivo: V3, manter: number) => {
      const atualP = poseInterpolada(desloc, 0, pivo)
      const origem = verts.map((p) => v3(p.x, p.y, p.z))
      const movel = origem.map((p) => aplicarPose(atualP, p))
      // marcos: pontos extremos do fragmento (mais proximal, mais lateral, mais anterior, mais posterior)
      const idx = [0, 1, 2, 3].map((k) => { let b = 0; origem.forEach((p, i) => { const v = [-p.y, -p.x, -p.z, p.z][k], w = [-origem[b].y, -origem[b].x, -origem[b].z, origem[b].z][k]; if (v > w) b = i }); return b })
      const ruido = [v3(0.8, -0.5, 0.3), v3(-0.6, 0.7, -0.4), v3(0.2, 0.9, -0.7), v3(-0.9, -0.3, 0.6)]
      const t0 = performance.now()
      const ini = registrarPares(idx.map((i) => movel[i]), idx.map((i, k) => soma3(origem[i], ruido[k])))
      const r1 = icp(movel, molde, ini, 30, 1e-6)
      let r2 = icpPontoPlano(movel, molde, normaisMolde, r1.pose, 30, manter)
      const ms = performance.now() - t0
      // trava de segurança que NÃO usa a verdade: o ICP não pode se afastar mais de 3 mm dos marcos
      const afastamento = Math.max(...movel.map((p) => dist3(aplicarPose(r2.pose, p), aplicarPose(ini, p))))
      const rejeitado = afastamento > 3
      if (rejeitado) r2 = { ...r2, pose: ini }
      const erroIni = Math.max(...movel.map((p, i) => dist3(aplicarPose(ini, p), origem[i])))
      const erro = Math.max(...movel.map((p, i) => dist3(aplicarPose(r2.pose, p), origem[i])))
      linhas.push(`${nome}: marcos ${f1(erroIni)} mm → ${rejeitado ? `ICP rejeitado (desviou ${f1(afastamento)} mm dos marcos), fica ${f1(erro)} mm` : `ICP ${erro < 0.05 ? erro.toFixed(3).replace('.', ',') : f1(erro)} mm`} (${movel.length} pontos, ${ms.toFixed(0)} ms)`)
    }
    reduzir('Cunha lateral', superficie, DESLOC_LAT, pivoLat, 0.9)
    reduzir('Depressão', supDep, DESLOC_DEP, pivoDep, 0.8)
    cb.setIcpInfo(linhas.join(' · '))
    cb.setReducao(1, 'icp')
    if (linhas.length) return
    // estado deslocado do fragmento lateral → ICP contra o molde → pose que leva de volta
    const atual = poseInterpolada(DESLOC_LAT, 0, pivoLat)
    const orig = superficie
    const movel = orig.map((p) => aplicarPose(atual, v3(p.x, p.y, p.z)))
    const t0 = performance.now()
    const r = icp(movel, molde, POSE3_ZERO, 80, 1e-6)
    const ms = performance.now() - t0
    // erro: compara com a posição original de cada ponto (verdade conhecida nesta simulação)
    const erro = Math.max(...movel.map((p, i) => { const q = aplicarPose(r.pose, p); return Math.hypot(q.x - orig[i].x, q.y - orig[i].y, q.z - orig[i].z) }))
    cb.setIcpInfo(`ICP em ${movel.length} pontos da superfície: ${r.iteracoes} iterações, ${ms.toFixed(0)} ms, RMS ${f1(r.rmsMm)} mm; erro máximo contra a posição verdadeira ${f1(erro)} mm`)
    cb.setReducao(1)
  }
  // placa e parafusos medidos por raio contra a malha (números inalterados); o DESENHO é uma placa lateral
  // anatômica genérica moldada à superfície e parafusos com cabeça, rosca e ponta (implantes3d.ts)
  const ymin = Math.min(...verticesMundo(restante).map((v) => v.y))
  const ray = new THREE.Raycaster()
  const alvos = [restante, lat, dep]
  const medidas: { y: number; medido: number; sugerido: number }[] = []
  const grupoPlaca = new THREE.Group(); grupoPlaca.name = 'placa'
  const cortesY = [8, 14, 20, 32, 50, 66, 82]
  const vRest = verticesMundo(restante)
  const entradas: { dy: number; x: number; z: number }[] = []
  const modesto = aparelhoModesto()
  const matParafuso = materialParafuso()
  for (const dy of cortesY) {
    const y = ymin + dy
    // centro anteroposterior do osso NESTA altura
    const fatia = vRest.filter((v) => Math.abs(v.y - y) < 2)
    const zMeio = (Math.min(...fatia.map((v) => v.z)) + Math.max(...fatia.map((v) => v.z))) / 2
    // entrada: ponto mais lateral da tíbia (restante ou fragmento reduzido) nessa altura
    ray.set(new THREE.Vector3(-200, y, zMeio), new THREE.Vector3(1, 0, 0))
    const hits = ray.intersectObjects(alvos, false)
    if (hits.length < 2) continue
    const entrada = hits[0].point
    const saida = hits[hits.length - 1].point
    const medido = saida.x - entrada.x
    const cabeca = dy < 25
    const alvoMm = cabeca ? medido - 5 : medido + 2 // jangada subcondral para antes da cortical medial; diáfise bicortical
    const catalogo = [...Array.from({ length: 26 }, (_, i) => 10 + 2 * i), ...Array.from({ length: 8 }, (_, i) => 65 + 5 * i)]
    const sugerido = [...catalogo].reverse().find((c) => c <= alvoMm) ?? 10
    medidas.push({ y: dy, medido, sugerido })
    // mesmo eixo e mesma entrada de antes: topo da cabeça 3,5 mm fora do osso (espessura da placa), rumo +X
    const pf = new THREE.Mesh(parafuso3D(sugerido, { bloqueado: true, modesto }), matParafuso)
    posarParafuso(pf, new THREE.Vector3(entrada.x - 3.5, y, zMeio), new THREE.Vector3(1, 0, 0))
    pf.name = `parafuso-${dy}`
    grupoPlaca.add(pf)
    entradas.push({ dy, x: entrada.x, z: zMeio })
  }
  if (entradas.length >= 2) {
    // linha média da placa passa pelos furos dos parafusos (interpolada em s = distância do topo)
    const zMeioDe = (s: number) => {
      if (s <= entradas[0].dy) return entradas[0].z
      for (let i = 1; i < entradas.length; i++) if (s <= entradas[i].dy) {
        const a = entradas[i - 1], b = entradas[i], k = 0.5 - 0.5 * Math.cos(((s - a.dy) / (b.dy - a.dy)) * Math.PI)
        return a.z + (b.z - a.z) * k
      }
      return entradas[entradas.length - 1].z
    }
    const sIni = 4, sFim = Math.max(...entradas.map((e) => e.dy)) + 12
    // cabeça alargada para anterior (t < 0; o colo da fíbula fica atrás), pescoço que afina, corpo estreito, ponta redonda
    const corpo = 6.2, rc = 4
    const lado = (s: number, cab: number) => {
      let w = s < 24 ? cab : s < 40 ? corpo + (cab - corpo) * (0.5 + 0.5 * Math.cos(((s - 24) / 16) * Math.PI)) : corpo
      if (s - sIni < rc) w = w - rc + Math.sqrt(Math.max(0, rc * rc - (rc - (s - sIni)) ** 2))
      if (sFim - s < corpo) w = Math.sqrt(Math.max(0, corpo * corpo - (corpo - (sFim - s)) ** 2)) * (w / corpo)
      return Math.max(0, w)
    }
    const largura = (s: number): [number, number] => [lado(s, 18), lado(s, 8)]
    const furos: FuroPlaca[] = entradas.map((e) => ({ s: e.dy, t: 0, tipo: e.dy < 25 ? 'bloqueado' : 'combinado' }))
    // furos da cabeça sem parafuso (bloqueados em leque para anterior) e furos de fio de Kirschner
    furos.push({ s: 9.5, t: -9.5, tipo: 'bloqueado' }, { s: 18.5, t: -8.5, tipo: 'bloqueado' }, { s: 14, t: -14, tipo: 'bloqueado' })
    furos.push({ s: 6.6, t: -14, tipo: 'fio' }, { s: 6.4, t: 4.6, tipo: 'fio' }, { s: 42, t: 0, tipo: 'fio' }, { s: sFim - 3.2, t: 0, tipo: 'fio' })
    const geo = placaMoldada({ alvos, y0: ymin, zMeio: zMeioDe, largura, sIni, sFim, furos, espessura: 3.5, modesto })
    const placa = new THREE.Mesh(geo, materialPlaca())
    placa.name = 'placa-lateral'
    grupoPlaca.add(placa)
  }
  grupoPlaca.visible = reducaoInicial > 0.99
  cena.add(grupoPlaca)
  const alvo = new THREE.Vector3(cl.x + 15, cl.y + 25, cl.z)
  atualizar(reducaoInicial)
  return { frags, atualizar, rodarICP, placa: grupoPlaca, parafusos: medidas, alvo }
}

export function Modulo3D() {
  const raiz = useRef<HTMLDivElement>(null)
  const [modo, setModoEstado] = useState<Modo>(modoInicial)
  const setModo = (m: Modo) => { try { sessionStorage.setItem(CHAVE_MODO, m) } catch { /* sem sessão */ } setModoEstado(m) }
  // um histórico por caso: desfazer, refazer, sessão ao voltar e plano salvo (valores do modelo, sem dado pessoal)
  const hAtj = useHistoricoValores('atlas:atj', EXEMPLO_ATLAS.atj(), LIMITES_ATLAS.atj)
  const hSch = useHistoricoValores('atlas:schatzker', EXEMPLO_ATLAS.schatzker(), LIMITES_ATLAS.schatzker)
  const hv = modo === 'atj' ? hAtj : hSch
  const espF = hAtj.v.numeros.femurDistal, espT = hAtj.v.numeros.tibia, verComp = hAtj.v.opcoes.componentes === 'sim'
  const reducao = hSch.v.numeros.reducao
  const ultimos = useRef({ espF, espT, reducao }); ultimos.current = { espF, espT, reducao }
  const setEsp = (k: 'femurDistal' | 'tibia', x: number) => { if (Number.isFinite(x)) hAtj.editar(k, { numeros: { ...hAtj.v.numeros, [k]: limitar(x, LIMITES_ATLAS.atj.numeros[k]) }, opcoes: hAtj.v.opcoes }) }
  const setVerComp = (b: boolean) => hAtj.editar('componentes', { numeros: hAtj.v.numeros, opcoes: { componentes: b ? 'sim' : 'nao' } })
  const setReducao = (x: number, grupo = 'reducao') => hSch.editar(grupo, { numeros: { reducao: limitar(x, [0, 1]) }, opcoes: {} })
  const [res, setRes] = useState<ResATJ | null>(null)
  const [icpInfo, setIcpInfo] = useState<string>('')
  const [parafusos, setParafusos] = useState<{ y: number; medido: number; sugerido: number }[]>([])
  const [carregando, setCarregando] = useState(true)
  const [vol, setVol] = useState<{ f?: ResultadoCorte; t?: ResultadoCorte; erro?: string } | null>(null)
  const estado = useRef<{ geoF?: THREE.BufferGeometry; geoT?: THREE.BufferGeometry; aplicarATJ?: (a: number, b: number) => ResATJ; frags?: { lat: THREE.Mesh; dep: THREE.Mesh; pivoLat: V3; pivoDep: V3 }; atualizarSchatzker?: (s: number) => void; rodarICP?: () => void; render?: () => void; comps?: ComponentesATJ3D; dados?: DadosATJ }>({})

  useEffect(() => {
    const el = raiz.current!
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    renderer.localClippingEnabled = true
    renderer.setClearColor(0x050807)
    el.appendChild(renderer.domElement)
    const cena = new THREE.Scene()
    cena.add(new THREE.HemisphereLight(0xffffff, 0x223330, 1.3))
    const luz = new THREE.DirectionalLight(0xffffff, 1.6); luz.position.set(-200, -300, -400); cena.add(luz)
    const cam = new THREE.PerspectiveCamera(30, 1, 1, 6000)
    cam.up.set(0, -1, 0) // proximal para cima na tela
    const ctl = new OrbitControls(cam, renderer.domElement)
    const render = () => renderer.render(cena, cam)
    ctl.addEventListener('change', render)
    const tamanho = () => { const { w, h } = areaUtil(el); renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); render() }
    const ro = new ResizeObserver(tamanho); ro.observe(el)
    const matOsso = new THREE.MeshStandardMaterial({ color: 0xe9e2cf, roughness: 0.75, metalness: 0, side: THREE.DoubleSide })
    const loader = novoCarregadorGltf()
    let vivo = true
    const arquivo = modo === 'atj' ? ativo('ossos/membro_d.glb') : ativo('ossos/schatzker_d.glb')
    loader.load(arquivo, (g) => {
      if (!vivo) return
      g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).material = matOsso.clone(); (o as THREE.Mesh).geometry.computeVertexNormals() } })
      cena.add(g.scene)
      if (modo === 'atj') {
        const { dados, aplicar } = montarATJ(cena, g.scene)
        estado.current.aplicarATJ = aplicar
        estado.current.geoF = dados.femur.geometry; estado.current.geoT = dados.tibia.geometry
        const alvo = dados.joelhoF.clone().lerp(dados.joelhoT, 0.5)
        ctl.target.copy(alvo); cam.position.set(alvo.x, alvo.y - 40, alvo.z - 900); ctl.update()
        estado.current.dados = dados
        setRes(aplicar(ultimos.current.espF, ultimos.current.espT))
        // componentes genéricos (Blender): metal com reflexo de estúdio, polietileno fosco
        const pm = new THREE.PMREMGenerator(renderer)
        const amb = pm.fromScene(new RoomEnvironment(), 0.04).texture
        const metal = new THREE.MeshPhysicalMaterial({ color: 0xd9dee2, metalness: 1, roughness: 0.16, envMap: amb, envMapIntensity: 1.1, clearcoat: 0.3 })
        const tray = new THREE.MeshPhysicalMaterial({ color: 0xc3c9ce, metalness: 1, roughness: 0.32, envMap: amb })
        const pe = new THREE.MeshStandardMaterial({ color: 0xf0ece0, roughness: 0.42, metalness: 0, envMap: amb, envMapIntensity: 0.4 })
        const pecas: Partial<Record<keyof ComponentesATJ3D, THREE.Object3D>> = {}
        const pegar = (nome: keyof ComponentesATJ3D, mat: THREE.Material) => loader.load(ativo(`implantes/joelho-${nome}.glb`), (gc) => {
          if (!vivo) return
          gc.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = mat })
          gc.scene.name = `componente-${nome}`
          pecas[nome] = gc.scene
          if (pecas.femur && pecas.tibia && pecas.inserto) {
            const c = pecas as ComponentesATJ3D
            cena.add(c.femur, c.tibia, c.inserto)
            estado.current.comps = c
            setRes((r) => (r ? { ...r } : r))
          }
        })
        const femoral = new THREE.Group()
        femoral.add(new THREE.Mesh(femoralGenerico(aparelhoModesto()), metal))
        pecas.femur = femoral
        pegar('tibia', tray); pegar('inserto', pe)
      } else {
        const sz = montarSchatzker(cena, g.scene, loader, render, { setIcpInfo, setReducao }, ultimos.current.reducao)
        estado.current.frags = sz.frags
        estado.current.atualizarSchatzker = sz.atualizar
        estado.current.rodarICP = sz.rodarICP
        setParafusos(sz.parafusos)
        ctl.target.copy(sz.alvo); cam.position.set(sz.alvo.x - 90, sz.alvo.y - 70, sz.alvo.z - 260); ctl.update()
      }
      estado.current.render = render
      ;(window as unknown as Record<string, unknown>).__cena3d = { cena, cam, ctl, render, renderer }
      tamanho(); setCarregando(false)
    })
    return () => { vivo = false; ro.disconnect(); renderer.dispose(); renderer.domElement.remove() } // só o canvas: o aviso "Carregando" é do React (apagar tudo derrubava o módulo ao trocar de caso)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo])

  useEffect(() => { if (estado.current.aplicarATJ) { setRes(estado.current.aplicarATJ(espF, espT)); estado.current.render?.() } }, [espF, espT])
  useEffect(() => {
    const { comps, dados } = estado.current
    if (!comps || !dados || !res) return
    const ajuste = posicionarComponentes(comps, dados, res.planos)
    for (const o of [comps.femur, comps.tibia, comps.inserto]) o.visible = verComp && !!ajuste
    estado.current.render?.()
  }, [res, verComp, espT])
  // volume ressecado com malha fechada (manifold-3d), recalculado quando o plano muda
  useEffect(() => {
    const { geoF, geoT } = estado.current
    if (!res || !geoF || !geoT) return
    let vivo = true
    const pos = (g: THREE.BufferGeometry) => g.getAttribute('position').array as Float32Array
    const idx = (g: THREE.BufferGeometry) => (g.index ? Uint32Array.from(g.index.array as ArrayLike<number>) : undefined)
    const t = setTimeout(() => {
      Promise.all([cortarPorPlano(pos(geoF), idx(geoF), res.planos.nF, res.planos.dF), cortarPorPlano(pos(geoT), idx(geoT), res.planos.nT, res.planos.dT)])
        .then(([f, tb]) => vivo && setVol({ f, t: tb }))
        .catch((e) => vivo && setVol({ erro: String(e) }))
    }, 250)
    return () => { vivo = false; clearTimeout(t) }
  }, [res])
  useEffect(() => {
    estado.current.atualizarSchatzker?.(reducao)
    const cena = estado.current.frags?.lat.parent
    const placa = cena?.parent?.getObjectByName('placa') ?? cena?.getObjectByName('placa')
    if (placa) { placa.visible = reducao > 0.99; estado.current.render?.() }
  }, [reducao])

  return (
    <div className="modulo">
      <div className="tela3d" ref={raiz}>{carregando && <p className="carregando">Carregando os ossos do Atlas…</p>}</div>
      <aside>
        <section>
          <h3>Ossos reais em 3D</h3>
          <div className="seg">
            <button className={modo === 'atj' ? 'on' : ''} onClick={() => { setCarregando(true); setModo('atj') }}>Cortes de ATJ</button>
            <button className={modo === 'schatzker' ? 'on' : ''} onClick={() => { setCarregando(true); setModo('schatzker') }}>Schatzker II</button>
          </div>
          <p className="nota">Malhas do Atlas 3D (Z-Anatomy / BodyParts3D, CC BY-SA), em mm. Arraste para girar; roda do mouse para aproximar.</p>
        </section>
        <BarraDesfazer a={hv} objeto="valores" />
        <BarraPlano key={modo} chaveSessao={`atlas:${modo}`} conteudo={modo === 'atj' ? 'as espessuras dos cortes (fêmur distal e tíbia) e a opção de componentes' : 'o grau de redução do fragmento'}
          esperado={{ modulo: 'atlas-3d', nomeModulo: 'Ossos 3D', caso: CASO_ATLAS[modo].caso, nomeCaso: CASO_ATLAS[modo].nome, lado: 'D', marcos: [], numeros: LIMITES_ATLAS[modo].numeros, opcoes: LIMITES_ATLAS[modo].opcoes }}
          valores={() => ({ marcos: {}, ...hv.v })} padrao={{ marcos: {}, ...EXEMPLO_ATLAS[modo]() }}
          aplicarValores={(p) => hv.aplicar({ numeros: p.numeros, opcoes: p.opcoes })} marcos={hv.plano} />
        {modo === 'atj' && res && (
          <section>
            <h3>Cortes perpendiculares ao eixo mecânico</h3>
            <label className="campo">Fêmur distal <input type="number" step={0.5} value={espF} min={0} max={40} onChange={(e) => setEsp('femurDistal', +e.target.value)} /> mm</label>
            <label className="campo">Tíbia <input type="number" step={0.5} value={espT} min={0} max={40} onChange={(e) => setEsp('tibia', +e.target.value)} /> mm</label>
            <div className="linha"><span>Cabeça femoral (esfera ajustada)<small style={{ display: 'block' }}>{ORIGENS_ATJ_3D.cabeca.ref} · {ORIGENS_ATJ_3D.cabeca.fonte}</small></span><b>Ø {f1(2 * res.raioCabeca)} mm</b></div>
            <div className="linha"><span>Ressecção femoral<small style={{ display: 'block' }}>{ORIGENS_ATJ_3D.femur.ref} · {ORIGENS_ATJ_3D.femur.fonte}</small></span><b>M {f1(res.femurM)} · L {f1(res.femurL)} mm</b></div>
            <div className="linha"><span>Ressecção tibial<small style={{ display: 'block' }}>{ORIGENS_ATJ_3D.tibia.ref} · {ORIGENS_ATJ_3D.tibia.fonte}</small></span><b>M {f1(res.tibiaM)} · L {f1(res.tibiaL)} mm</b></div>
            {vol?.f && vol?.t && <div className="linha"><span>Volume ressecado (manifold)<small style={{ display: 'block' }}>{ORIGENS_ATJ_3D.volume.ref} · {ORIGENS_ATJ_3D.volume.fonte}</small></span><b>fêmur {f1(vol.f.removidoMm3 / 1000)} · tíbia {f1(vol.t.removidoMm3 / 1000)} cm³</b><small>{vol.f.fechada && vol.t.fechada ? 'malhas fechadas' : `status ${vol.f.status}/${vol.t.status}`} · {Math.round(vol.f.ms + vol.t.ms)} ms</small></div>}
            {vol?.erro && <p className="aviso">Corte booleano indisponível: {vol.erro}</p>}
            <label className="campo"><input type="checkbox" checked={verComp} onChange={(e) => setVerComp(e.target.checked)} /> Mostrar componentes genéricos</label>
            {verComp && <p className="nota">Molde genérico. A bandeja depende do contorno do corte e o inserto mantém a altura da malha. Sem apoio central, as peças ficam ocultas. Só o corte distal é simulado no fêmur.</p>}
            <div className="linha"><span>HKA do modelo (coronal)<small style={{ display: 'block' }}>{ORIGENS_ATJ_3D.eixo.ref} · {ORIGENS_ATJ_3D.eixo.fonte}</small></span><b>{f1(res.hka)}°</b></div>
            <p className="nota">Em vermelho, o osso removido. A espessura vale no compartimento mais saliente; o outro mostra quanto sai dele com o mesmo plano. Modelo do Atlas: não é paciente.</p>
          </section>
        )}
        {modo === 'schatzker' && (
          <section>
            <h3>Redução</h3>
            <label className="campo">Manual <input type="range" min={0} max={1} step={0.01} value={reducao} onChange={(e) => setReducao(+e.target.value)} /></label>
            <button className="primario" onClick={() => estado.current.rodarICP?.()}>Reduzir os 2 fragmentos (marcos + ICP)</button>
            {icpInfo && <p className="nota">{icpInfo}</p>}
            <div className="linha"><span>Afundamento da depressão</span><b>{f1(8 * (1 - reducao))} mm</b></div>
            <div className="linha"><span>Descida da cunha lateral</span><b>{f1(5 * (1 - reducao))} mm</b></div>
            <h3>Parafusos medidos na malha</h3>
            {reducao < 0.99 ? <p className="nota">Reduza para ver a placa e os parafusos.</p> : (
              <ul className="bom">{parafusos.map((p) => <li key={p.y}><span>{p.y} mm</span> do planalto: osso {f1(p.medido)} mm → <b>{p.sugerido} mm</b>{p.y < 25 ? ' (jangada, para 5 mm antes da cortical)' : ' (bicortical)'}</li>)}</ul>
            )}
            <p className="nota">Comprimento por raio contra a malha 3D, arredondado para baixo no catálogo genérico. Placa e parafusos genéricos educacionais.</p>
          </section>
        )}
      </aside>
    </div>
  )
}
