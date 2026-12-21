import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { bordasTocadas } from '../../src/planejador/nucleo/qualidadeImagem'
import { ferramentasDaLista } from '../../src/planejador/v2/catalogo/casos'
import { conferirImagem, conferirVista, type DadosImagem } from '../../src/planejador/v2/catalogo/qualidade'
import { QualidadeImagem } from '../../src/planejador/v2/QualidadeImagem'
import { CFG, FraturaTela, cfgPropria } from '../../src/planejador/v2/fraturas/Fratura'

const imagem: DadosImagem = { escala: 'sem', altura: 80, largura: 100, pontos: [] }
describe('Conferência da radiografia própria', () => {
  it('cobre os pedidos das ferramentas disponíveis no envio', () => {
    const lista = ferramentasDaLista()
    expect(lista.length).toBeGreaterThanOrEqual(30)
    for (const { rota } of lista) {
      const h = renderToStaticMarkup(createElement(QualidadeImagem, { rota, dados: imagem }))
      expect(h, rota).toContain('O que pedir ao técnico')
      expect(h).toContain('Confirme a incidência')
      expect(h).toContain('regra do modelo, sem fonte')
      expect(h).not.toContain('undefined')
    }
  })
  it('não pede um par quando o módulo trabalha com perfil isolado', () => {
    expect(conferirVista('joelho-perfil', 'perfil')).toBeUndefined()
    expect(conferirVista('joelho-perfil', 'ap-perfil')).toContain('não corresponde')
    expect(conferirVista('joelho', 'ap')).toBeUndefined()
    expect(conferirVista('joelho', 'perfil')).toContain('não corresponde')
    expect(conferirVista('metacarpo', 'obliqua')).toContain('falta PA')
    expect(conferirVista('colo-femur', 'ap')).toContain('falta axial')
    expect(conferirVista('radio-distal', 'ap-perfil')).toBeUndefined()
  })
  it('segue a vista do exercício alternativo mesmo ao abrir imagem própria', () => {
    expect(conferirVista('pe', 'perfil', 'pe:plano')).toBeUndefined()
    expect(conferirVista('calcaneo', 'perfil', 'calcaneo:axial')).toContain('não corresponde')
    expect(conferirVista('supracondiliana', 'ap', 'supracondiliana:fios-pos')).toBeUndefined()
    expect(conferirVista('transtrocanterica', 'ap', 'transtrocanterica:dhs-pos')).toContain('falta perfil')
    expect(conferirVista('pe-trauma', 'ap', 'pe-trauma:talus')).toContain('Confirme')
    const d = conferirImagem('diafise', { ...imagem, ferramenta: 'diafise:tibia' }, {})
    expect(d.pedido).toContain('tíbia inteira')
    expect(d.dica).not.toContain('trocânteres')
  })
  it('sinaliza somente o contato com o limite do arquivo sem inventar anatomia ausente', () => {
    expect(bordasTocadas([], 100, 80)).toEqual([])
    expect(bordasTocadas([{ x: 1, y: 78.9 }, { x: NaN, y: 0 }], 100, 80)).toEqual([])
    expect(bordasTocadas([{ x: -1, y: 79 }, { x: 0.8, y: 80 }, { x: 99, y: 0 }], 100, 80))
      .toEqual(['esquerda', 'inferior', 'direita', 'superior'])
    const r = conferirImagem('placa', { ...imagem, incidencia: 'ap', pontos: [{ x: 0, y: 50 }] }, {})
    expect(r.alertas.join()).toContain('borda esquerda')
    expect(r.alertas.join()).not.toContain('Falta parte')
  })
  it('separa sinais geométricos das observações de rotação, corte e falta de marcador', () => {
    const d = { ...imagem, incidencia: 'ap' as const }
    const inicial = conferirImagem('quadril', d, {})
    expect(inicial.alertas).toEqual(['Sem escala medida'])
    expect(inicial.dica).toContain('trocânteres menores')
    expect(inicial.pedido).toContain('fêmures proximais')
    const r = conferirImagem('quadril', { ...d, inclinacaoPelve: true }, { corte: true, rotacao: true, semMarcador: true })
    for (const termo of ['interlágrimas', 'Falta parte', 'Rotação', 'Sem marcador']) expect(r.alertas.join()).toContain(termo)
    expect(conferirImagem('trauma', d, {}).dica).toContain('fíbula')
  })
  it('não transfere escala entre vistas nem pede régua para índices sem dimensão', () => {
    const d = { ...imagem, incidencia: 'ap-perfil' as const, escala: 'medida' as const }
    expect(conferirImagem('radio-distal', d, { semMarcador: true }).alertas).toEqual(['Cada vista precisa de escala própria'])
    const r = conferirImagem('joelho-perfil', { ...imagem, incidencia: 'perfil', escala: 'dispensada' }, {})
    expect(r.alertas).toEqual([])
    expect(r.pedido).not.toContain('milímetros')
    expect(conferirImagem('joelho-curto', { ...imagem, escala: 'conferir' }, {}).alertas.join()).toContain('origem da escala')
  })
  it('mostra o alerta na ferramenta sem tomar pontos do exemplo por marcos da pessoa', () => {
    const chave = 'radio-distal', rx = { w: 300, h: 200, url: 'blob:local', nome: 'exame.png' }
    const h = renderToStaticMarkup(createElement(FraturaTela, {
      rota: chave, chave, c: cfgPropria(CFG[chave], rx), propria: true, incidencia: 'ap', aoAbrir: async () => {},
    }))
    expect(h).toContain('Conferir radiografia')
    expect(h).toContain('falta perfil')
    expect(h).not.toContain('Marcação na borda')
  })
})
