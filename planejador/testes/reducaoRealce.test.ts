import { describe, expect, it } from 'vitest'
import { aplanarFundo, borrarCaixa, clahe, realcar } from '../../src/planejador/v2/reducao/realce'

/** Imagem de teste: rampa de fundo (a "sombra do gesso") com uma faixa fina mais clara (a "cortical"). */
function teste(w = 64, h = 48) {
  const v = new Uint8ClampedArray(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) v[y * w + x] = 60 + x * 1.5 + (x >= 30 && x <= 32 ? 25 : 0)
  return { v, w, h }
}

describe('realce (só exibição)', () => {
  it('borrão em caixa preserva uma imagem constante', () => {
    const v = new Uint8ClampedArray(20 * 10).fill(90)
    expect(Array.from(borrarCaixa(v, 20, 10, 4)).every((x) => Math.abs(x - 90) < 1e-9)).toBe(true)
  })
  it('tirar o fundo achata a rampa e destaca a faixa', () => {
    const { v, w, h } = teste()
    const r = aplanarFundo(v, w, h, 6)
    const linha = Array.from(r.slice(20 * w, 21 * w))
    const faixa = linha[31], longe = (linha[10] + linha[50]) / 2
    expect(faixa - longe).toBeGreaterThan(60)
    // sem a rampa: as bordas esquerda e direita ficam próximas
    expect(Math.abs(linha[12] - linha[52])).toBeLessThan(40)
  })
  it('CLAHE mantém o tamanho, a faixa 0–255 e a ordem local', () => {
    const { v, w, h } = teste()
    const r = clahe(v, w, h, { ladrilhos: 4, recorte: 2.5 })
    expect(r.length).toBe(v.length)
    expect(r[20 * w + 31]).toBeGreaterThan(r[20 * w + 26])
  })
  it('realçar não altera a imagem de entrada (os pontos e as medidas usam a original)', () => {
    const { v, w, h } = teste()
    const copia = Uint8ClampedArray.from(v)
    realcar(v, w, h, { contrasteLocal: true, aplanar: true })
    expect(Array.from(v)).toEqual(Array.from(copia))
  })
})
