/**
 * Corte de malha por plano com manifold-3d (Apache-2.0, WASM). Devolve o volume de cada lado
 * (mm³) com malha fechada garantida, o que o recorte visual (clipping) não dá.
 */
import Module from 'manifold-3d'
import wasmUrl from 'manifold-3d/manifold.wasm?url'

type Wasm = Awaited<ReturnType<typeof Module>>
let wasm: Promise<Wasm> | undefined
export function carregarManifold(): Promise<Wasm> {
  wasm ??= Module({ locateFile: () => wasmUrl }).then((w) => { w.setup(); return w })
  return wasm
}

export interface ResultadoCorte { volumeTotalMm3: number; removidoMm3: number; restanteMm3: number; fechada: boolean; status: string; ms: number }

/** Corta a malha (posições xyz em mm, índices opcionais) pelo plano n·x = d; "removido" é o lado n·x > d. */
export async function cortarPorPlano(pos: Float32Array, idx: Uint32Array | undefined, n: [number, number, number], d: number): Promise<ResultadoCorte> {
  const w = await carregarManifold()
  const t0 = performance.now()
  const tri = idx ?? Uint32Array.from({ length: pos.length / 3 }, (_, i) => i)
  const mesh = new w.Mesh({ numProp: 3, vertProperties: pos, triVerts: tri })
  mesh.merge()
  const m = new w.Manifold(mesh)
  const status = String(m.status())
  const total = m.volume()
  const [fora, dentro] = m.splitByPlane(n, d)
  const r = { volumeTotalMm3: total, removidoMm3: fora.volume(), restanteMm3: dentro.volume(), fechada: status === 'NoError' || status === '0', status, ms: performance.now() - t0 }
  for (const x of [m, fora, dentro]) x.delete()
  return r
}
