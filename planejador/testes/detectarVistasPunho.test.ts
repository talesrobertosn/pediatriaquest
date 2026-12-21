import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { analisarVistasPunho, compararVistasPunho, estimarFrontalPunho } from '../../src/planejador/v2/fraturas/detectarVistasPunho'

const cv = createRequire(resolve(__dirname, '../../package.json'))('@napi-rs/canvas')
const carregar = (nome: string) => cv.loadImage(resolve(__dirname, '../public/casos', nome + '.jpg'))

/** Só usa as imagens públicas já incluídas no planejador, sem salvar a montagem. */
async function montar(primeira: string, segunda?: string, eixo: 'x' | 'y' = 'x') {
  const a = await carregar(primeira), b = segunda && await carregar(segunda)
  const horizontal = eixo === 'x'
  const largura = b ? horizontal ? a.width + b.width : Math.max(a.width, b.width) : a.width
  const altura = b ? horizontal ? Math.max(a.height, b.height) : a.height + b.height + 10 : a.height
  const k = 512 / Math.max(largura, altura)
  const w = Math.round(largura * k), h = Math.round(altura * k)
  const tela = cv.createCanvas(w, h)
  const g = tela.getContext('2d')
  g.fillStyle = 'black'
  g.fillRect(0, 0, w, h)
  g.scale(k, k)
  g.drawImage(a, 0, 0)
  if (b) g.drawImage(b, horizontal ? a.width : 0, horizontal ? 0 : a.height + 10)
  const pixels = g.getImageData(0, 0, w, h).data
  const cinza = Uint8Array.from({ length: w * h }, (_, i) => (pixels[4*i] + 2*pixels[4*i+1] + pixels[4*i+2]) / 4)
  return { cinza, w, h, divisa: horizontal ? a.width / largura : a.height / altura }
}

describe('Reconhecer duas vistas do punho', () => {
  it('não recorta imagem única, vazia, uniforme ou com tamanho incorreto', async () => {
    for (const vista of ['punho-ap', 'punho-perfil']) {
      const { cinza, w, h } = await montar(vista)
      expect(analisarVistasPunho(cinza, w, h)).toBeNull()
    }
    expect(analisarVistasPunho(new Uint8Array(0), 0, 0)).toBeNull()
    expect(analisarVistasPunho(new Uint8Array(160 * 120).fill(128), 160, 120)).toBeNull()
    expect(analisarVistasPunho(new Uint8Array(10), 160, 120)).toBeNull()
    expect(estimarFrontalPunho(new Uint8Array(0), 0, 0)).toBeNull()
  })

  it('não inventa ordem por exclusão, vistas repetidas ou evidência insuficiente', () => {
    for (const par of [[0.8, null], [null, 0.2], [0.7, 0.91], [0.22, 0.27], [0.46, 0.48]]) {
      expect(compararVistasPunho(par[0], par[1])).toBeNull()
    }
  })

  it('prefere o filete no vão preto a um corte fixo na metade e mantém a ordem pendente', () => {
    const w = 301, h = 140, d = new Uint8Array(w * h)
    for (let j = 0; j < h; j++) {
      d.fill(150, j * w + 30, j * w + 111)
      d.fill(170, j * w + 192, j * w + 260)
      d[j * w + 170] = 85
    }
    const resultado = analisarVistasPunho(d, w, h)
    expect(resultado?.eixo).toBe('x')
    expect(resultado?.frontalPrimeira).toBeNull()
    expect(Math.abs(resultado!.corte * w - 170)).toBeLessThanOrEqual(1)
  })

  for (const [pa, perfil] of [['punho-ap', 'punho-perfil'], ['radio-distal-colles-esquerdo-pa', 'radio-distal-colles-esquerdo-perfil']]) {
    it('compara as duas vistas isoladas de ' + pa + ' pelas faixas do antebraço', async () => {
      const a = await montar(pa), b = await montar(perfil)
      const x = estimarFrontalPunho(a.cinza, a.w, a.h)
      const y = estimarFrontalPunho(b.cinza, b.w, b.h)
      expect(compararVistasPunho(x, y)).toBe(true)
      expect(compararVistasPunho(y, x)).toBe(false)
    })

    for (const eixo of ['x', 'y'] as const) {
      it('acha a separação em ' + eixo + ' e as duas ordens de ' + pa, async () => {
        for (const frontalPrimeira of [true, false]) {
          const { cinza, w, h, divisa } = await montar(frontalPrimeira ? pa : perfil, frontalPrimeira ? perfil : pa, eixo)
          const res = analisarVistasPunho(cinza, w, h)
          expect(res?.eixo).toBe(eixo)
          expect(res?.frontalPrimeira).toBe(frontalPrimeira)
          expect(Math.abs(res!.corte - divisa)).toBeLessThan(0.05)
        }
      })
    }
  }
})
