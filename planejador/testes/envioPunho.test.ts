import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  entregarArquivo, incidenciaDoArquivo, prepararEnvioRx, registrarParPunho,
  segundaDoPunho, temArquivoPendente, tomarArquivo,
} from '../../src/planejador/v2/catalogo/entrega'
import { SubirRadiografia } from '../../src/planejador/v2/inicio/SubirRadiografia'

const arquivo = (nome: string) => new File(['imagem'], nome, { type: 'image/png' })

describe('Envio de radiografias do punho', () => {
  it('aceita seleção múltipla no Início e mantém a câmera para uma captura', () => {
    const tela = renderToStaticMarkup(createElement(SubirRadiografia))
    expect(tela).toContain('até 2 arquivos')
    expect(tela.match(/type="file"/g)).toHaveLength(2)
    expect(tela.match(/multiple=""/g)).toHaveLength(1)
    expect(tela).toContain('capture="environment"')
  })

  it('preserva a ordem de seleção sem inferir a incidência pelo nome ou pela posição', () => {
    const perfil = arquivo('perfil.png'), pa = arquivo('pa.png')
    const f = prepararEnvioRx({ 0: perfil, 1: pa, length: 2 }, true)!
    expect(f).toBe(perfil)
    expect(segundaDoPunho(f)).toBe(pa)
    expect(incidenciaDoArquivo(f)).toBe('ap-perfil')
    expect(incidenciaDoArquivo(pa)).toBe('nao-sei')
  })

  it('entrega o par pelo mesmo caminho de uma imagem, sem perder a segunda nem reabrir depois', () => {
    const a = arquivo('imagem.png'), b = arquivo('imagem.png')
    entregarArquivo(registrarParPunho(a, b))
    expect(temArquivoPendente()).toBe(true)
    const recebido = tomarArquivo()!
    expect(recebido).toBe(a)
    expect(segundaDoPunho(recebido)).toBe(b)
    expect(incidenciaDoArquivo(recebido)).toBe('ap-perfil')
    expect(tomarArquivo()).toBeNull()
    expect(segundaDoPunho(arquivo('imagem.png'))).toBeUndefined()
  })

  it('não reaproveita o par se a primeira imagem for escolhida sozinha', () => {
    const a = arquivo('imagem.png')
    registrarParPunho(a, arquivo('outra.png'))
    expect(prepararEnvioRx([a], true)).toBe(a)
    expect(segundaDoPunho(a)).toBeUndefined()
    expect(incidenciaDoArquivo(a)).toBe('nao-sei')
    entregarArquivo(a, 'perfil')
    expect(incidenciaDoArquivo(tomarArquivo()!)).toBe('perfil')
  })

  it('não descarta arquivos excedentes nem permite um par em outra ferramenta', () => {
    const a = arquivo('a.png'), b = arquivo('b.png'), c = arquivo('c.png')
    expect(() => prepararEnvioRx([a, b, c], true)).toThrow('até dois')
    expect(() => prepararEnvioRx([a, b], false)).toThrow('um arquivo por vez')
    expect(() => prepararEnvioRx([a, a], true)).toThrow('diferentes')
    expect(segundaDoPunho(a)).toBeUndefined()
    expect(prepararEnvioRx([a], false)).toBe(a)
    expect(prepararEnvioRx([], true)).toBeUndefined()
    expect(prepararEnvioRx(null, true)).toBeUndefined()
  })
})
