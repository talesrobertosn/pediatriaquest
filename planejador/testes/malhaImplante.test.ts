import { describe, expect, it } from 'vitest'
import { aplicarUnidade, ErroMalha, lerMalha, lerObj, medirMalha, projecoesImplante, projetar } from '../../src/planejador/nucleo/malhaImplante'

/** Cubo de lado `s` com faces para fora (12 triângulos). */
function trianguloCubo(s: number): number[][][] {
  const v = [[0, 0, 0], [s, 0, 0], [s, s, 0], [0, s, 0], [0, 0, s], [s, 0, s], [s, s, s], [0, s, s]]
  const f = [[0, 3, 2], [0, 2, 1], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]]
  return f.map((t) => t.map((i) => v[i]))
}
function stlAscii(tris: number[][][]): string {
  return 'solid cubo\n' + tris.map((t) => `facet normal 0 0 0\n outer loop\n${t.map((p) => `  vertex ${p[0]} ${p[1]} ${p[2]}`).join('\n')}\n endloop\nendfacet`).join('\n') + '\nendsolid cubo\n'
}
function stlBinario(tris: number[][][]): ArrayBuffer {
  const b = new ArrayBuffer(84 + 50 * tris.length)
  const dv = new DataView(b)
  dv.setUint32(80, tris.length, true)
  tris.forEach((t, i) => t.flat().forEach((x, k) => dv.setFloat32(84 + 50 * i + 12 + 4 * k, x, true)))
  return b
}
const buf = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer
const planos = (tris: number[][][]) => Float32Array.from(tris.flat(2))
function areaCasco(p: { x: number; y: number }[]): number {
  let s = 0
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a.x * b.y - b.x * a.y }
  return s / 2
}

describe('malha de implante importada', () => {
  it('cubo STL ASCII de 10 mm: volume 1000, área 600, caixa 10×10×10, estanque', () => {
    const m = lerMalha('cubo.stl', buf(stlAscii(trianguloCubo(10))))
    expect(m.formato).toBe('stl-ascii'); expect(m.unidadeAssumida).toBe('mm')
    const r = medirMalha(aplicarUnidade(m.tri, 'mm'))
    expect(r.triangulos).toBe(12)
    expect(r.volumeMm3).toBeCloseTo(1000, 6); expect(r.areaMm2).toBeCloseTo(600, 6)
    expect(r.caixaMm.tamanho).toEqual([10, 10, 10])
    expect(r.estanque).toBe(true); expect(r.orientacaoInvertida).toBe(false)
  })
  it('cubo STL binário de 10 mm dá os mesmos números', () => {
    const m = lerMalha('cubo.STL', stlBinario(trianguloCubo(10)))
    expect(m.formato).toBe('stl-binario')
    const r = medirMalha(m.tri)
    expect(r.volumeMm3).toBeCloseTo(1000, 4); expect(r.areaMm2).toBeCloseTo(600, 4)
    expect(r.comprimentoMm).toBe(10); expect(r.espessuraMm).toBe(10); expect(r.estanque).toBe(true)
  })
  it('trocar a unidade escala tudo: cubo de 1 cm = 10 mm; 1 polegada = 25,4 mm', () => {
    const m = lerMalha('c.stl', stlBinario(trianguloCubo(1)))
    expect(medirMalha(aplicarUnidade(m.tri, 'cm')).volumeMm3).toBeCloseTo(1000, 3)
    expect(medirMalha(aplicarUnidade(m.tri, 'in')).caixaMm.tamanho[0]).toBeCloseTo(25.4, 4)
  })
  it('OBJ de tetraedro: volume = a³/6, 4 faces, estanque; polígono em leque e índices negativos', () => {
    const obj = 'v 0 0 0\nv 6 0 0\nv 0 6 0\nv 0 0 6\nf 1 3 2\nf 1 2 4\nf 1 4 3\nf 2 3 4\n'
    const r = medirMalha(lerObj(obj))
    expect(r.triangulos).toBe(4); expect(r.volumeMm3).toBeCloseTo(36, 6); expect(r.estanque).toBe(true)
    const quad = 'v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nf -4/1/1 -3/2/1 -2/3/1 -1/4/1\n'
    expect(lerObj(quad).length / 9).toBe(2)
  })
  it('malha aberta é detectada e avisada', () => {
    const r = medirMalha(planos(trianguloCubo(10).slice(0, 10)))
    expect(r.estanque).toBe(false); expect(r.arestasAbertas).toBeGreaterThan(0)
    expect(r.avisos.join(' ')).toMatch(/não estanque/)
  })
  it('normais invertidas dão volume negativo detectado', () => {
    const invertido = trianguloCubo(10).map((t) => [t[0], t[2], t[1]])
    const r = medirMalha(planos(invertido))
    expect(r.orientacaoInvertida).toBe(true); expect(r.volumeMm3).toBeCloseTo(1000, 6)
  })
  it('arquivos truncados ou malformados são rejeitados com mensagem clara', () => {
    const b = stlBinario(trianguloCubo(10))
    expect(() => lerMalha('x.stl', b.slice(0, b.byteLength - 20))).toThrow(ErroMalha)
    expect(() => lerMalha('x.stl', b.slice(0, 40))).toThrow(/truncado/)
    const asc = stlAscii(trianguloCubo(10))
    expect(() => lerMalha('x.stl', buf(asc.slice(0, asc.length - 120)))).toThrow(/truncado|malformado/)
    expect(() => lerMalha('x.obj', buf('v 0 0 0\nv 1 0 0\nf 1 2 9\n'))).toThrow(/não existe/)
    expect(() => lerMalha('x.obj', buf('v 0 0 0\n'))).toThrow(/sem faces/)
    expect(() => lerMalha('x.stl', new ArrayBuffer(0))).toThrow(/vazio/)
    expect(() => lerMalha('x.ply', buf('ply'))).toThrow(/não suportada/)
  })
  it('limite de tamanho', () => {
    expect(() => lerMalha('x.stl', new ArrayBuffer(61 * 1024 * 1024))).toThrow(/grande demais/)
  })
  it('projeções: peça em T tem contorno côncavo (área real) e casco maior', () => {
    const bloco = (x0: number, y0: number, x1: number, y1: number, z1: number) =>
      trianguloCubo(1).map((t) => t.map(([x, y, z]) => [x0 + x * (x1 - x0), y0 + y * (y1 - y0), z * z1]))
    const tri = planos([...bloco(7, 0, 17, 32, 4), ...bloco(0, 32, 24, 40, 4)])
    const r = medirMalha(tri)
    expect(r.comprimentoMm).toBeCloseTo(40, 4); expect(r.larguraMm).toBeCloseTo(24, 4); expect(r.espessuraMm).toBeCloseTo(4, 4)
    const { ap, lateral } = projecoesImplante(tri, r)
    expect(ap.larguraMm).toBeCloseTo(24, 4); expect(ap.alturaMm).toBeCloseTo(40, 4)
    expect(Math.abs(ap.areaMm2 - 512)).toBeLessThan(0.08 * 512)
    expect(Math.abs(areaCasco(ap.casco))).toBeGreaterThan(ap.areaMm2 + 40)
    expect(lateral.larguraMm).toBeCloseTo(4, 4); expect(lateral.alturaMm).toBeCloseTo(40, 4)
    expect(Math.abs(lateral.areaMm2 - 160)).toBeLessThan(0.1 * 160)
  })
  it('projeção de cubo é um quadrado de 10 mm', () => {
    const p = projetar(planos(trianguloCubo(10)), 'x', 'y')
    expect(p.areaMm2).toBeCloseTo(100, 3); expect(p.contorno.length).toBe(4)
  })
})
