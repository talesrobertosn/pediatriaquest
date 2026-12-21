import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import { desserializar } from '../../src/planejador/nucleo/historico'
import { contornoHasteImg, implanteForaDaImagem, textoForaDaImagem } from '../../src/planejador/nucleo/plano'

const arq = desserializar(fs.readFileSync('planejador/public/casos/pelve-ap-normal-1.plano.json', 'utf8'))

describe('implante fora da imagem', () => {
  it('no exemplo (630 × 510), a ponta da haste passa da borda de baixo nos planos A e B; a cúpula fica dentro', () => {
    for (const p of arq.planos.slice(0, 2)) {
      const f = implanteForaDaImagem(p, 630, 510)
      expect(f.map((x) => x.peca)).toEqual(['haste'])
      expect(f[0].bordas).toEqual(['inferior'])
      expect(f[0].mm).toBeGreaterThan(35); expect(f[0].mm).toBeLessThan(50)
    }
  })
  it('só mede: o contorno da haste é o mesmo antes e depois', () => {
    const p = arq.planos[0]; const antes = JSON.stringify(contornoHasteImg(p))
    implanteForaDaImagem(p, 630, 510)
    expect(JSON.stringify(contornoHasteImg(p))).toBe(antes)
  })
  it('caso todo contido: numa imagem que cobre o implante, nada é sinalizado', () => {
    expect(implanteForaDaImagem(arq.planos[0], 630, 700)).toEqual([])
  })
  it('o aviso é em português e diz que o trecho não pode ser avaliado', () => {
    const t = textoForaDaImagem(implanteForaDaImagem(arq.planos[0], 630, 510)[0])
    expect(t).toMatch(/^A haste passa cerca de \d+ mm da borda de baixo da radiografia/)
    expect(t).toMatch(/não pode ser avaliado/)
  })
})
