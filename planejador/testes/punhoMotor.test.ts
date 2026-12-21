import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { deRGBA } from '../../src/planejador/nucleo/motor/cinza'
import { desempacotar, fundirPunho, medirPunho, validarPunho } from '../../src/planejador/nucleo/motor/punho'
import { PUNHO_PA, PUNHO_PERFIL } from '../../src/planejador/nucleo/motor/punhoModelos'

const cv = createRequire(resolve(__dirname, '../../package.json'))('@napi-rs/canvas')
async function ler(nome: string, vista: 'PA' | 'perfil', espelhar = false) {
  const im = await cv.loadImage(resolve(__dirname, '../public/casos', nome))
  const k = Math.min(1, 1024 / Math.max(im.width, im.height))
  const w = Math.round(k * im.width), h = Math.round(k * im.height)
  const g = cv.createCanvas(w, h).getContext('2d')
  if (espelhar) { g.translate(w, 0); g.scale(-1, 1) }
  g.drawImage(im, 0, 0, w, h)
  const { md, lr, limiares } = desempacotar(vista === 'PA' ? PUNHO_PA : PUNHO_PERFIL)
  const r = medirPunho(deRGBA(g.getImageData(0, 0, w, h).data, w, h), md, lr, limiares)
  const pontos = validarPunho(r?.marcos ?? [], vista, w, h)
  return fundirPunho(pontos, pontos).filter(m => m.confianca >= 0.45)
}

describe('punho no Medir sozinho', () => {
  it('não oferece eixos de outras regiões como se fossem rádio', { timeout: 60000 }, async () => {
    expect(await ler('joelho-perfil.jpg', 'perfil')).toEqual([])
    expect(await ler('pe-ap.jpg', 'PA')).toEqual([])
    expect(await ler('tornozelo-weber-b-direito-ap.jpg', 'PA')).toEqual([])
  })
  it.each([true, false])('recusa a borda clara do filme como ulna (espelho %s)', { timeout: 60000 }, async espelho => {
    expect(await ler('punho-crianca-7-anos.jpg', 'PA', espelho)).toEqual([])
  })
  it('localiza bordas do rádio no perfil', { timeout: 60000 }, async () => {
    expect((await ler('punho-perfil.jpg', 'perfil')).map(m => m.id)).toContain('bordaVolar')
  })
  it('rejeita pontos fora da imagem e mantém os demais marcos do atlas', () => {
    const m = { id: 'estiloide', p: { x: 2, y: 3 }, motivo: '', prob: 0.9, confianca: 0.6 }
    expect(validarPunho([{ ...m, confianca: 0.98 }], 'PA', 10, 10)[0].confianca).toBeLessThan(0.75)
    expect(validarPunho([m], 'PA', 2, 4)).toEqual([])
    expect(validarPunho([m], 'perfil', 10, 10)).toEqual([])
    const atlas = [{ ...m, p: null }, { ...m, id: 'outro' }]
    expect(fundirPunho(atlas, [m])).toEqual([m, atlas[1]])
    expect(atlas[0].p).toBeNull()
  })
})

describe('canto ulnar do rádio na PA', () => {
  const ponto = (id: string, x: number, y: number) => ({ id, p: { x, y }, motivo: '', prob: 0.9, confianca: 0.6 })
  const atlas = [ponto('cantoUlnar', 163, 112)]
  it.each([1, -1])('reconhece o lado da ulna mesmo com a PA espelhada (%i)', sinal => {
    // Eixo inclinado e erro do ponto 4 conforme a captura de P3a, em pixels.
    const pa = (id: string, x: number, y: number) => ponto(id, sinal === 1 ? x : 640 - x, y)
    const base = [pa('eixoA', 276, 514), pa('eixoB', 213, 141), pa('estiloide', 163, 112)]
    const ulna = pa('cabecaUlna', 312, 131), canto = pa('cantoUlnar', 275, 136)
    expect(fundirPunho(atlas, [...base, ulna, canto])[0].p).toEqual(canto.p)
    for (const incorreto of [pa('cantoUlnar', 163, 112), pa('cantoUlnar', 320, 130)]) {
      expect(fundirPunho(atlas, [...base, ulna, incorreto])[0].p).toBeNull()
    }
    expect(fundirPunho(atlas, [...base, canto])[0].p).toBeNull()
    expect(fundirPunho(atlas, [...base, canto, { ...ulna, confianca: 0.1 }])[0].p).toBeNull()
  })
  it('sem leitura ou sem eixo, não reaproveita o lado do exemplo', () => {
    expect(fundirPunho(atlas, null)[0].p).toBeNull()
    expect(fundirPunho(atlas, [ponto('cabecaUlna', 300, 120), ...atlas])[0].p).toBeNull()
  })
})
