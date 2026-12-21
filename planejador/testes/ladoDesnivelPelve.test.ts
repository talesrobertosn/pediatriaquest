import { describe, expect, it } from 'vitest'
import { deslocamentoVertical } from '../../src/planejador/nucleo/acetabuloPelve'
import { ladoMaisAltaNaImagem } from '../../src/planejador/v2/fraturas/ladoImagem'

const v = (x: number, y: number) => ({ x, y })
const lado = (sacro: ReturnType<typeof v>, meio: ReturnType<typeof v>, gD: ReturnType<typeof v>, gE: ReturnType<typeof v>) =>
  ladoMaisAltaNaImagem(deslocamentoVertical(sacro, meio, gD, gE, 0.35).maisCranial, gD, gE, meio)

describe('lado do desnível vertical pela posição na imagem', () => {
  it('caso comum (gotaD à esquerda da imagem): a mais alta à esquerda e à direita', () => {
    expect(lado(v(600, 320), v(600, 622), v(412, 640), v(772, 660))).toBe('esquerda da imagem')
    expect(lado(v(600, 320), v(600, 622), v(412, 660), v(772, 640))).toBe('direita da imagem')
  })
  it('caso do ramo púbico (gotaD à direita da imagem): sai o lado real, não o do nome do marco', () => {
    // pontos iniciais: gotaD (612,503), gotaE (291,489): a da esquerda da imagem está mais alta
    expect(lado(v(452, 230), v(452, 545), v(612, 503), v(291, 489))).toBe('esquerda da imagem')
    expect(lado(v(452, 230), v(452, 545), v(612, 480), v(291, 489))).toBe('direita da imagem')
  })
  it('gotas na mesma altura', () => {
    expect(lado(v(452, 230), v(452, 545), v(612, 500), v(291, 500))).toBe('iguais')
  })
})
