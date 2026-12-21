/**
 * Junção do Medir sozinho na pelve AP (nucleo/motor/pelve.ts): o detector clássico da cabeça semeado pelo atlas e
 * pela rede, o eixo da diáfise da rede e a abstenção. Imagens sintéticas (um disco claro = a cabeça).
 */
import { describe, expect, it } from 'vitest'
import { fundirPelve } from '../../src/planejador/nucleo/motor/pelve'
import { ladoDoAtlas, ladoDosMarcos, refsDoLado, usaRedePelve } from '../../src/planejador/nucleo/motor/lados'
import { redeNoPlano } from '../../src/planejador/v2/motor/incidencias'
import { abstencaoMedida, acertoMedido, textoAcerto } from '../../src/planejador/v2/motor/acertoMedido'
import type { MarcoSugerido } from '../../src/planejador/nucleo/motor/contrato'
import type { ImagemCinza } from '../../src/planejador/nucleo/visao'

const W = 400, H = 400, C = { x: 150, y: 160 }, R = 40
/** disco claro (cabeça) com uma faixa escura (fenda) e um arco claro por cima (teto do acetábulo) */
function imagem(): ImagemCinza {
  const px = new Float32Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot(x - C.x, y - C.y)
    let v = 0.2
    if (d <= R) v = 0.75
    else if (d > R + 4 && d < R + 14 && y < C.y) v = 0.65
    px[y * W + x] = v + 0.02 * Math.sin(x * 0.7 + y * 1.3)
  }
  return { w: W, h: H, px }
}
const u = { x: -Math.SQRT1_2, y: -Math.SQRT1_2 }
const borda = (c: { x: number; y: number }, r: number, s: number) => ({ x: c.x + s * r * u.x, y: c.y + s * r * u.y })
const m = (id: string, p: { x: number; y: number } | null, confianca = 0.4): MarcoSugerido => ({ id, p, confianca })
const noCirculo = (p: { x: number; y: number }) => Math.abs(Math.hypot(p.x - C.x, p.y - C.y) - R)

describe('cabeça: atlas + rede + detector clássico', () => {
  // atlas um pouco fora (8 px) e com raio maior; rede com o viés para cima (centro 0,15 R alto)
  const atlas = [m('cabecaA', borda({ x: C.x + 8, y: C.y - 4 }, R * 1.1, 1)), m('cabecaB', borda({ x: C.x + 8, y: C.y - 4 }, R * 1.1, -1))]
  const cRede = { x: C.x, y: C.y - 0.15 * R }
  const rede = [m('cabecaA', borda(cRede, R, 1), 0.74), m('cabecaB', borda(cRede, R, -1), 0.74)]

  it('com a rede: as duas bordas no contorno de verdade, semelhança alta', () => {
    const r = fundirPelve(imagem(), atlas, rede)
    for (const id of ['cabecaA', 'cabecaB']) {
      const x = r.find((q) => q.id === id)!
      expect(noCirculo(x.p!)).toBeLessThan(4)
      expect(x.confianca).toBeGreaterThanOrEqual(0.75)
    }
    // a direção A → B é a do atlas (A superolateral)
    expect(r[0].p!.y).toBeLessThan(r[1].p!.y)
  })
  it('sem a rede: fica como o atlas deixou (não coloca)', () => {
    const r = fundirPelve(imagem(), atlas, null)
    expect(r).toEqual(atlas)
  })
  it('cabeça da rede longe da do atlas (outro quadril): não é usada', () => {
    const longe = { x: C.x + 200, y: C.y }
    const r = fundirPelve(imagem(), atlas, [m('cabecaCA', borda(longe, R, 1), 0.74), m('cabecaCB', borda(longe, R, -1), 0.74)])
    expect(r[0].confianca).toBeLessThan(0.45)
  })
})

describe('eixo da diáfise pela rede', () => {
  const rede = [m('diafA', { x: 120, y: 260 }, 0.74), m('diafB', { x: 124, y: 380 }, 0.74)]
  it('concordando com o atlas: alta, nas alturas do atlas, e a cortical lateral vira moderada', () => {
    const atlas = [m('diafA', { x: 122, y: 280 }), m('diafB', { x: 124, y: 360 }), m('cortLat', { x: 100, y: 300 }, 0.4)]
    const r = fundirPelve(imagem(), atlas, rede)
    const a = r.find((q) => q.id === 'diafA')!
    expect(a.confianca).toBeGreaterThanOrEqual(0.75)
    expect(a.p!.y).toBeCloseTo(280, 0)
    expect(r.find((q) => q.id === 'cortLat')!.confianca).toBeGreaterThanOrEqual(0.45)
  })
  it('pontos do atlas juntos (imagem cortada embaixo): ficam os pontos da rede', () => {
    const atlas = [m('diafA', { x: 124, y: 375 }), m('diafB', { x: 124, y: 378 })]
    const r = fundirPelve(imagem(), atlas, rede)
    expect(r[0].p).toEqual({ x: 120, y: 260 })
    expect(r[1].p).toEqual({ x: 124, y: 380 })
  })
  it('atlas longe da reta: a rede não é usada para este lado', () => {
    const atlas = [m('diafA', { x: 330, y: 280 }), m('diafB', { x: 332, y: 360 })]
    expect(fundirPelve(imagem(), atlas, rede)).toEqual(atlas)
  })
})

describe('lados e quando a rede entra', () => {
  it('lado dos marcos e do atlas; referências da rede', () => {
    expect(ladoDosMarcos({ cabecaA: { x: 100, y: 0 }, cabecaCA: { x: 900, y: 0 } }, 1000)).toBe('esq')
    expect(ladoDoAtlas([{ marcos: { a: { x: 900, y: 0 } }, w: 1000 }, { marcos: { a: { x: 800, y: 0 } }, w: 1000 }])).toBe('dir')
    const r = refsDoLado('dir', 1000, 800)
    expect(r.A.x).toBeGreaterThan(500); expect(r.C.x).toBeLessThan(500)
    expect(usaRedePelve(['cabecaA', 'cabecaB', 'diafA', 'diafB'])).toBe(true)
    expect(usaRedePelve(['eixoA', 'eixoB'])).toBe(false)
  })
  it('só na vista AP; "não sei" só quando a ferramenta só tem a AP', () => {
    expect(redeNoPlano(false, 'nao-sei', 'ap', 2, true)).toBe(true)
    expect(redeNoPlano(true, 'ap', 'ap', 2, true)).toBe(true)
    expect(redeNoPlano(true, 'nao-sei', 'ap', 1, false)).toBe(true)
    expect(redeNoPlano(true, 'nao-sei', 'ap', 2, true)).toBe(false)
    expect(redeNoPlano(true, 'axial', 'axial', 1, true)).toBe(false)
    expect(redeNoPlano(false, undefined, undefined, 1, false)).toBe(false)
  })
  it('acerto medido por nível na tela', () => {
    expect(textoAcerto(acertoMedido('transtrocanterica', true))).toMatch(/alta acertou \d+ de \d+ pontos; moderada, \d+ de \d+/)
    expect(textoAcerto(acertoMedido('colo-femur:canulados-pos', false))).toMatch(/moderada acertou/)
    expect(acertoMedido('cotovelo', false)).toBeUndefined()
    expect(abstencaoMedida('tornozelo:weber')).toMatch(/marque você/)
    expect(abstencaoMedida('transtrocanterica')).toBeUndefined()
    expect(abstencaoMedida('quadril-infantil')).toMatch(/marque você/)
    expect(abstencaoMedida('quadril-infantil:epifisiolise')).toBeUndefined()
    expect(textoAcerto(acertoMedido('pe', false, 'ap'))).toMatch(/alta acertou 60 de 60/)
  })
})
