/**
 * Peça de REFERÊNCIA SINTÉTICA do Estúdio de implantes: um bloco retangular com medidas conhecidas,
 * gerado por código (sem implante, sem catálogo, sem paciente). Serve para conferir escala, unidade e
 * dimensões do leitor de malhas e para testar a reabertura em STL, OBJ e GLB.
 * Os gravadores escrevem o mesmo bloco: STL e OBJ em milímetros; GLB em metros (como pede o glTF).
 */
import { FATOR_MM, type MalhaLida, type Unidade } from './malhaImplante'

export const REFERENCIA_MM: [number, number, number] = [40, 20, 10]
export const NOME_REFERENCIA = 'referencia-sintetica-40x20x10'
export const ROTULO_REFERENCIA = 'Peça de referência sintética (bloco 40 × 20 × 10 mm) · não é implante'

/** Bloco estanque com normais para fora, em mm: 12 triângulos. */
export function blocoReferencia([c, l, e]: [number, number, number] = REFERENCIA_MM): Float32Array {
  const v = [[0, 0, 0], [c, 0, 0], [c, l, 0], [0, l, 0], [0, 0, e], [c, 0, e], [c, l, e], [0, l, e]]
  const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [2, 3, 7], [2, 7, 6], [1, 2, 6], [1, 6, 5], [3, 0, 4], [3, 4, 7]]
  return Float32Array.from(f.flatMap((t) => t.flatMap((i) => v[i])))
}

/** A mesma peça girada `graus` em torno do eixo Z (para conferir que a medida segue os eixos do arquivo). */
export function girarZ(tri: Float32Array, graus: number): Float32Array {
  const a = (graus * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), out = new Float32Array(tri.length)
  for (let i = 0; i < tri.length; i += 3) { out[i] = tri[i] * c - tri[i + 1] * s; out[i + 1] = tri[i] * s + tri[i + 1] * c; out[i + 2] = tri[i + 2] }
  return out
}

export function malhaReferencia(): MalhaLida {
  return { tri: blocoReferencia(), formato: 'referencia', unidadeAssumida: 'mm', avisos: [] }
}

export function paraStlBinario(tri: Float32Array): ArrayBuffer {
  const n = tri.length / 9; const b = new ArrayBuffer(84 + 50 * n); const d = new DataView(b)
  const cab = 'OrtoQuestoes referencia sintetica (mm)'
  for (let i = 0; i < cab.length; i++) d.setUint8(i, cab.charCodeAt(i))
  d.setUint32(80, n, true)
  for (let t = 0; t < n; t++) for (let k = 0; k < 9; k++) d.setFloat32(84 + 50 * t + 12 + 4 * k, tri[t * 9 + k], true)
  return b
}

export function paraObj(tri: Float32Array, escala = 1): string {
  const l = ['# OrtoQuestoes referencia sintetica']
  for (let i = 0; i < tri.length; i += 3) l.push(`v ${+(tri[i] * escala).toPrecision(7)} ${+(tri[i + 1] * escala).toPrecision(7)} ${+(tri[i + 2] * escala).toPrecision(7)}`)
  for (let t = 0; t < tri.length / 9; t++) l.push(`f ${3 * t + 1} ${3 * t + 2} ${3 * t + 3}`)
  return l.join('\n') + '\n'
}

/** GLB 2.0 mínimo (uma malha, só posições), com as coordenadas em metros. */
export function paraGlb(triMm: Float32Array): ArrayBuffer {
  const p = triMm.map((x) => x / 1000)
  const mn = [0, 1, 2].map((k) => { let m = Infinity; for (let i = k; i < p.length; i += 3) m = Math.min(m, p[i]); return m })
  const mx = [0, 1, 2].map((k) => { let m = -Infinity; for (let i = k; i < p.length; i += 3) m = Math.max(m, p[i]); return m })
  const json = { asset: { version: '2.0', generator: 'OrtoQuestoes referencia sintetica' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }], buffers: [{ byteLength: p.byteLength }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: p.byteLength }], accessors: [{ bufferView: 0, componentType: 5126, count: p.length / 3, type: 'VEC3', min: mn, max: mx }] }
  let js = new TextEncoder().encode(JSON.stringify(json)); const pad = (4 - (js.length % 4)) % 4
  if (pad) { const q = new Uint8Array(js.length + pad).fill(0x20); q.set(js); js = q }
  const total = 12 + 8 + js.length + 8 + p.byteLength
  const b = new ArrayBuffer(total); const d = new DataView(b); const u = new Uint8Array(b)
  d.setUint32(0, 0x46546c67, true); d.setUint32(4, 2, true); d.setUint32(8, total, true)
  d.setUint32(12, js.length, true); d.setUint32(16, 0x4e4f534a, true); u.set(js, 20)
  const o = 20 + js.length; d.setUint32(o, p.byteLength, true); d.setUint32(o + 4, 0x004e4942, true); u.set(new Uint8Array(p.buffer, p.byteOffset, p.byteLength), o + 8)
  return b
}

/** `girada`: as medidas não conferem, nenhuma unidade explica, mas o volume confere: a peça deve estar
 *  girada no arquivo (as medidas seguem os eixos do arquivo). Nada é corrigido sozinho. */
export interface Conferencia { confere: boolean; desviosPct: [number, number, number]; sugestao?: Unidade; girada?: boolean }
/**
 * Compara as três dimensões medidas (mm, na unidade escolhida) com as esperadas, ambas em ordem
 * decrescente. Tolerância de 1%. Se não conferir, sugere a unidade que faria conferir (se houver).
 */
export function conferirDimensoes(medidasMm: [number, number, number], esperadoMm: [number, number, number], unidadeAtual: Unidade, tolPct = 1, volumeMm3?: number): Conferencia {
  const ord = (v: number[]) => [...v].sort((a, b) => b - a) as [number, number, number]
  const m = ord(medidasMm), e = ord(esperadoMm)
  const desvio = (x: number[]) => x.map((v, i) => (e[i] > 0 ? (100 * (v - e[i])) / e[i] : NaN)) as [number, number, number]
  const desviosPct = desvio(m)
  const confere = desviosPct.every((d) => Number.isFinite(d) && Math.abs(d) <= tolPct)
  if (confere) return { confere, desviosPct }
  const sugestao = (Object.keys(FATOR_MM) as Unidade[]).find((u) => u !== unidadeAtual && desvio(m.map((v) => (v * FATOR_MM[u]) / FATOR_MM[unidadeAtual])).every((d) => Math.abs(d) <= tolPct))
  const volEsperado = e[0] * e[1] * e[2]
  const girada = !sugestao && volumeMm3 !== undefined && volEsperado > 0 && Math.abs(volumeMm3 - volEsperado) / volEsperado <= 0.02
  return { confere, desviosPct, ...(sugestao ? { sugestao } : {}), ...(girada ? { girada } : {}) }
}
