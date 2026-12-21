/**
 * Corta uma malha fechada num plano horizontal (z = z0): duas metades com bordas limpas e as tampas da secção
 * (para pintar a face da osteotomia). Só desenho; nenhum número clínico sai daqui.
 */
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export interface MalhaCortada { abaixo: THREE.BufferGeometry; acima: THREE.BufferGeometry; tampaAbaixo: THREE.BufferGeometry; tampaAcima: THREE.BufferGeometry }

export function cortarEmZ(geoEntrada: THREE.BufferGeometry, z0: number): MalhaCortada {
  const so = new THREE.BufferGeometry()
  so.setAttribute('position', geoEntrada.getAttribute('position').clone())
  if (geoEntrada.index) so.setIndex(geoEntrada.index.clone())
  const geo = mergeVertices(so, 1e-4)
  so.dispose()
  const p = geo.getAttribute('position'), ix = geo.index!
  const pos: number[] = Array.from(p.array as Float32Array)
  const z = (i: number) => pos[3 * i + 2] - z0
  const cruz = new Map<string, number>()
  const ponto = (a: number, b: number) => {
    const k = a < b ? `${a},${b}` : `${b},${a}`
    let i = cruz.get(k)
    if (i === undefined) {
      const da = z(a), db = z(b), t = da / (da - db)
      pos.push(pos[3 * a] + (pos[3 * b] - pos[3 * a]) * t, pos[3 * a + 1] + (pos[3 * b + 1] - pos[3 * a + 1]) * t, z0)
      i = pos.length / 3 - 1
      cruz.set(k, i)
    }
    return i
  }
  const baixo: number[] = [], cima: number[] = []
  const segs: [number, number][] = []
  for (let f = 0; f < ix.count; f += 3) {
    const v = [ix.getX(f), ix.getX(f + 1), ix.getX(f + 2)]
    const em = v.map((i) => z(i) >= 0)
    const nCima = em.filter(Boolean).length
    if (nCima === 3) { cima.push(...v); continue }
    if (nCima === 0) { baixo.push(...v); continue }
    // o vértice sozinho de um lado: gira para que seja v[0]
    const sozinho = nCima === 1 ? em.indexOf(true) : em.indexOf(false)
    const a = v[sozinho], b = v[(sozinho + 1) % 3], c = v[(sozinho + 2) % 3]
    const pab = ponto(a, b), pca = ponto(c, a)
    const tri = [a, pab, pca], quad = [[pab, b, c], [pab, c, pca]]
    const ladoA = nCima === 1 ? cima : baixo, ladoB = nCima === 1 ? baixo : cima
    ladoA.push(...tri); for (const q of quad) ladoB.push(...q)
    segs.push([pab, pca])
  }
  const parte = (ind: number[]) => {
    const mapa = new Map<number, number>(), pp: number[] = [], ii: number[] = []
    for (const i of ind) {
      let j = mapa.get(i)
      if (j === undefined) { j = pp.length / 3; mapa.set(i, j); pp.push(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]) }
      ii.push(j)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); g.setIndex(ii); g.computeVertexNormals()
    return g
  }
  // laços da secção
  const viz = new Map<number, number[]>()
  for (const [a, b] of segs) { (viz.get(a) ?? viz.set(a, []).get(a)!).push(b); (viz.get(b) ?? viz.set(b, []).get(b)!).push(a) }
  const usado = new Set<number>()
  const lacos: number[][] = []
  for (const ini of viz.keys()) {
    if (usado.has(ini)) continue
    const laco = [ini]; usado.add(ini)
    let ant = -1, at = ini
    for (;;) {
      const prox = (viz.get(at) ?? []).find((x) => x !== ant && !usado.has(x))
      if (prox === undefined) break
      laco.push(prox); usado.add(prox); ant = at; at = prox
    }
    if (laco.length >= 3) lacos.push(laco)
  }
  const tampa = (paraCima: boolean) => {
    const pp: number[] = [], ii: number[] = []
    for (const l of lacos) {
      const v2 = l.map((i) => new THREE.Vector2(pos[3 * i], pos[3 * i + 1]))
      const base = pp.length / 3
      for (const q of v2) pp.push(q.x, q.y, z0)
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v2, [])) {
        // normal +z quando os três pontos giram anti-horário
        const ccw = (v2[b].x - v2[a].x) * (v2[c].y - v2[a].y) - (v2[b].y - v2[a].y) * (v2[c].x - v2[a].x) > 0
        if (ccw === paraCima) ii.push(base + a, base + b, base + c); else ii.push(base + a, base + c, base + b)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); g.setIndex(ii); g.computeVertexNormals()
    return g
  }
  const out = { abaixo: parte(baixo), acima: parte(cima), tampaAbaixo: tampa(true), tampaAcima: tampa(false) }
  geo.dispose()
  return out
}
