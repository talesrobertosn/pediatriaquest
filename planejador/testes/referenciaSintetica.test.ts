import { describe, expect, it } from 'vitest'
import { aplicarUnidade, lerMalha, malhaDeGltf, medirMalha } from '../../src/planejador/nucleo/malhaImplante'
import { blocoReferencia, conferirDimensoes, paraGlb, paraObj, paraStlBinario, REFERENCIA_MM } from '../../src/planejador/nucleo/referenciaSintetica'

const enc = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer
const dims = (tri: Float32Array) => { const m = medirMalha(tri); return [m.comprimentoMm, m.larguraMm, m.espessuraMm] as [number, number, number] }

/** lê o GLB sem three.js: confere o cabeçalho e devolve as posições (em metros) */
function lerGlbSimples(b: ArrayBuffer): Float32Array {
  const d = new DataView(b)
  expect(d.getUint32(0, true)).toBe(0x46546c67); expect(d.getUint32(4, true)).toBe(2); expect(d.getUint32(8, true)).toBe(b.byteLength)
  const lj = d.getUint32(12, true); const json = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, lj)))
  expect(json.asset.version).toBe('2.0'); expect(json.accessors[0].type).toBe('VEC3')
  const o = 20 + lj; expect(d.getUint32(o + 4, true)).toBe(0x004e4942)
  return new Float32Array(b.slice(o + 8, o + 8 + d.getUint32(o, true)))
}

describe('peça de referência sintética', () => {
  const tri = blocoReferencia()
  it('mede 40 × 20 × 10 mm, estanque, área 2800 mm² e volume 8000 mm³', () => {
    const m = medirMalha(tri)
    expect(dims(tri)).toEqual(REFERENCIA_MM)
    expect(m.estanque).toBe(true); expect(m.orientacaoInvertida).toBe(false)
    expect(m.areaMm2).toBeCloseTo(2800, 6); expect(m.volumeMm3).toBeCloseTo(8000, 6)
  })
  it('reabre em STL binário e OBJ com as mesmas medidas (mm)', () => {
    for (const [nome, dados] of [['ref.stl', paraStlBinario(tri)], ['ref.obj', enc(paraObj(tri))]] as const) {
      const l = lerMalha(nome, dados)
      expect(l.unidadeAssumida).toBe('mm'); expect(dims(l.tri)).toEqual(REFERENCIA_MM)
      expect(medirMalha(l.tri).volumeMm3).toBeCloseTo(8000, 3)
    }
  })
  it('GLB sai em metros e, com a unidade assumida (m), volta a 40 × 20 × 10 mm', () => {
    const l = malhaDeGltf(lerGlbSimples(paraGlb(tri)))
    expect(l.unidadeAssumida).toBe('m')
    const d = dims(aplicarUnidade(l.tri, l.unidadeAssumida))
    d.forEach((v, i) => expect(v).toBeCloseTo(REFERENCIA_MM[i], 3))
  })
  it('OBJ gravado em metros, lido como mm, não confere e sugere metro', () => {
    const l = lerMalha('ref-m.obj', enc(paraObj(tri, 0.001)))
    const c = conferirDimensoes(dims(aplicarUnidade(l.tri, 'mm')), REFERENCIA_MM, 'mm')
    expect(c.confere).toBe(false); expect(c.sugestao).toBe('m')
    expect(conferirDimensoes(dims(aplicarUnidade(l.tri, 'm')), REFERENCIA_MM, 'm').confere).toBe(true)
  })
  it('conferência: ordem não importa, tolerância de 1%, sem sugestão quando nenhuma unidade explica', () => {
    expect(conferirDimensoes([10, 40.3, 20], REFERENCIA_MM, 'mm').confere).toBe(true)
    const c = conferirDimensoes([43, 20, 10], REFERENCIA_MM, 'mm')
    expect(c.confere).toBe(false); expect(c.sugestao).toBeUndefined(); expect(c.desviosPct[0]).toBeCloseTo(7.5, 6)
    expect(conferirDimensoes([4, 2, 1], REFERENCIA_MM, 'mm').sugestao).toBe('cm')
  })
})

describe('peça girada no arquivo', () => {
  it('girada 30° em Z: medidas da caixa mudam, não confere, sem sugestão de unidade e com aviso de girada', async () => {
    const { girarZ } = await import('../../src/planejador/nucleo/referenciaSintetica')
    const g = girarZ(blocoReferencia(), 30); const m = medirMalha(g)
    expect(m.comprimentoMm).toBeGreaterThan(40.5) // a caixa nos eixos do arquivo cresce
    expect(m.volumeMm3).toBeCloseTo(8000, 2) // o volume não muda
    const c = conferirDimensoes([m.comprimentoMm, m.larguraMm, m.espessuraMm], REFERENCIA_MM, 'mm', 1, m.volumeMm3)
    expect(c.confere).toBe(false); expect(c.sugestao).toBeUndefined(); expect(c.girada).toBe(true)
  })
  it('unidade errada continua sugerindo a unidade, não "girada"', () => {
    const c = conferirDimensoes([4, 2, 1], REFERENCIA_MM, 'mm', 1, 8)
    expect(c.sugestao).toBe('cm'); expect(c.girada).toBeUndefined()
  })
})
