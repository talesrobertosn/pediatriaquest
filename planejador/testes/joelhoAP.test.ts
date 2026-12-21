import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { anguloEntre, dist, sub } from '../../src/planejador/nucleo/geometria'
import { A, L, centrosAP, janelaAP, mascaraAP, type Centro, type Centros } from '../../src/planejador/nucleo/motor/joelhoAP'
import manifesto from '../../docs/planejador/referencias/joelho-ap.json'

function perna() {
  const m = new Uint8Array(A * L).fill(2)
  const retangulo = (classe: number, a: number, b: number, x: number, largura: number) => {
    for (let y = a; y < b; y++) m.fill(classe, y * L + x, y * L + x + largura)
  }
  retangulo(1, 210, 530, 40, 20)
  retangulo(1, 200, 213, 70, 20)
  retangulo(1, 213, 224, 40, 62)
  retangulo(1, 525, 554, 25, 60)
  retangulo(0, 558, 579, 29, 54)
  retangulo(0, 579, 846, 42, 26)
  return m
}

describe('Medir sozinho no joelho AP', () => {
  it('separa tíbia, fêmur e fundo, sem atribuir empates a ossos', () => {
    const mapas = new Float32Array(3 * L * A)
    mapas[0] = 1
    mapas[L * A + 1] = 1
    expect([...mascaraAP(mapas).slice(0, 3)]).toEqual([0, 1, 2])
    expect(() => mascaraAP(new Float32Array(1))).toThrow()
  })
  it('reprojeta o eixo em pixels da imagem e reverte o espelho', () => {
    const a = centrosAP(perna(), 'panoramica', L, A)
    const b = centrosAP(perna(), 'panoramica', 2 * L, 2 * A, true)
    expect(Object.keys(a).sort()).toEqual([...manifesto.esquema].sort())
    for (const id of Object.keys(a) as Centro[]) {
      expect(b[id]!.x).toBeCloseTo((L - a[id]!.x) * 2)
      expect(b[id]!.y).toBeCloseTo(a[id]!.y * 2)
    }
  })
  it('não inventa quadril nem tornozelo no filme curto', () => {
    const r = centrosAP(perna(), 'curto', 256, 384)
    expect(Object.keys(r)).toEqual(['joelhoFemur', 'joelhoTibia'])
    expect(r.joelhoFemur!.y).toBe(195)
    expect(r.joelhoTibia!.y).toBe(205)
  })
  it('recusa formato incompatível, máscara truncada, fundo e diáfise interrompida', () => {
    expect(janelaAP('panoramica', L, 192)).toBeNull()
    expect(janelaAP('curto', L, A)).toBeNull()
    expect(janelaAP('curto', NaN, A)).toBeNull()
    for (const m of [new Uint8Array(1), new Uint8Array(A * L).fill(2), perna().fill(2, L * 300, L * 410)]) {
      expect(centrosAP(m, 'panoramica', L, A)).toEqual({})
    }
  })
})

// A diferença do ângulo entre eixos não atribui varo/valgo sem a orientação do platô.
const angulo = (m: Centros) => m.quadril && m.joelhoFemur && m.joelhoTibia && m.tornozelo &&
  anguloEntre(sub(m.joelhoFemur, m.quadril), sub(m.tornozelo, m.joelhoTibia))
function mediana(v: number[]) {
  const s = [...v].sort((a, b) => a - b)
  return (s[Math.floor((v.length - 1) / 2)] + s[Math.floor(v.length / 2)]) / 2
}
const pasta = process.env.MASCARAS_JOELHO
it.skipIf(!pasta)('compara as segmentações ONNX e as referências visuais OAI', () => {
  for (const curto of [false, true]) {
    const erros: Record<string, number[]> = {}, fora: Record<string, number> = {}
    const desvios: number[] = []
    for (const [i, reg] of manifesto.registros.entries()) {
      const m = readFileSync(resolve(pasta!, i + (curto ? 'c.bin' : '.bin')))
      expect(m.length).toBe(A * L)
      const r = centrosAP(m, curto ? 'curto' : 'panoramica', L, curto ? 192 : A)
      const g: Centros = {}
      for (const marco of reg.marcos) {
        if (!marco.p) continue
        const id = marco.id as Centro
        const q = g[id] = { x: marco.p.x, y: marco.p.y - (curto ? 456 : 0) }
        const p = r[id]
        if (!p) continue
        const e = dist(q, p)
        ;(erros[id] ??= []).push(e)
        fora[id] = (fora[id] ?? 0) + Number(e > marco.incertezaPx!)
      }
      const a = angulo(g), b = angulo(r)
      if (a !== undefined && b !== undefined) desvios.push(Math.abs(a - b))
    }
    expect(erros.joelhoFemur.length).toBeGreaterThan(0)
    for (const [id, e] of Object.entries(erros)) console.log(curto ? 'Recorte' : 'Panorâmica', id, e.length, fora[id], mediana(e), Math.max(...e))
    if (!curto) {
      expect(desvios.length).toBeGreaterThan(0)
      console.log('Diferença angular absoluta', desvios.length, mediana(desvios), Math.max(...desvios))
    }
  }
})
