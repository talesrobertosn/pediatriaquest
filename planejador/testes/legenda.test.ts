import './laudosDeTeste'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { baixarLaudo, type FormatoLaudo } from '../../src/planejador/v2/exportar'
import { corDaLinha } from '../../src/planejador/v2/laudo/legenda'
import { comReferencia, linhasReferencia } from '../../src/planejador/v2/linhasReferencia'
import { SEM_REFERENCIA } from '../../src/planejador/v2/laudo/referencias'

function simularCanvas(formato: FormatoLaudo, linhas: string[], credito = '') {
  const textos: { texto: string; x: number; y: number }[] = []
  const cores: string[] = [], tipos: string[] = [], faixas: number[] = []
  const arquivos: string[] = []
  const ctx = {
    fillStyle: '',
    drawImage(_imagem: unknown, _x: number, y: number) { faixas.push(y) },
    fillRect() { cores.push(ctx.fillStyle) },
    arc() {}, beginPath() {}, fill() {},
    measureText: (t: string) => ({ width: t.length * 11 }),
    fillText: (texto: string, x: number, y: number) => textos.push({ texto, x, y }),
  }
  const canvas = () => ({
    width: 0, height: 0, getContext: () => ctx,
    toDataURL(tipo: string) { tipos.push(tipo); return 'data:image/jpeg;base64,YQ==' },
  })
  vi.stubGlobal('document', { createElement: (tag: string) => tag === 'canvas' ? canvas() : {
    download: '', click() { arquivos.push(this.download) },
  } })
  baixarLaudo({ formato, nome: 'plano', titulo: 'OrtoQuestões Planejador · ATQ · uso educacional',
    fonte: {} as CanvasImageSource, w: 630, h: 1600, linhas, cores: { Haste: '#ffb347', 'Inclinação da cúpula': '#5fd4ff' }, credito })
  return { textos, cores, tipos, arquivos, faixas }
}

afterEach(() => vi.unstubAllGlobals())

describe('Imagem com laudo e relatório em PDF', () => {
  it('distingue nomes parecidos e respeita o começo da palavra', () => {
    const cores = { HKA: '#fff', 'HKA depois': '#eee', Haste: '#aaa' }
    expect(corDaLinha('HKA depois 178°', cores)).toBe('#eee')
    expect(corDaLinha('HKA 176°', cores)).toBe('#fff')
    expect(corDaLinha('hastes', cores)).toBeUndefined()
    expect(corDaLinha('Planejado × realizado · Haste: 6 → 5', cores)).toBe('#aaa')
  })
  it('mantém os dois formatos idênticos na identificação, legenda, selo, tamanho, fonte e pendência', () => {
    const linhas = [
      comReferencia('Inclinação da cúpula 40°', 'quadril', { id: 'inclinacao-cupula', un: '°' }),
      comReferencia('Haste 6 Padrão', 'quadril'),
    ]
    const png = simularCanvas('png', linhas)
    const pdf = simularCanvas('pdf', linhas)
    expect(png.tipos).toEqual(['image/png'])
    expect(pdf.tipos).toEqual(['image/jpeg'])
    expect(png.arquivos).toEqual(['plano.png'])
    expect(pdf.arquivos).toEqual(['plano.pdf'])
    expect(png.cores).toEqual(pdf.cores)
    expect(png.cores).toEqual(expect.arrayContaining(['#5fd4ff', '#ffb347']))
    expect(png.textos).toEqual(pdf.textos)
    const texto = png.textos.map(t => t.texto).join(' ')
    for (const item of ['Conferir', 'Legenda', 'ATQ', 'Haste 6 Padrão', 'Campbell 15ª', 'p. 271', SEM_REFERENCIA]) expect(texto).toContain(item)
    expect(texto).not.toContain('Implantes genéricos')
  })
  it.each(['png', 'pdf'] as const)('restringe a fonte do degrau ao traço lateral confirmado e calibrado em %s', formato => {
    const medir = (confirmado: boolean, exemplo: boolean) => {
      const linhas = linhasReferencia('planalto-tibial', [
        { rot: 'Degrau no traço', faixa: confirmado ? 'degrau-lateral-confirmado' : undefined, val: '4', un: 'mm' },
        { rot: 'Fenda no traço', faixa: 'fenda-planalto-ap', val: '2', un: 'mm' },
      ], exemplo)
      return simularCanvas(formato, linhas).textos.map(t => t.texto).join(' ')
    }
    const comFonte = medir(true, false)
    expect(comFonte).toContain('Honkonen, 1994, p. 199')
    expect(comFonte).toContain('Vaartjes et al., 2022, figura 1')
    for (const semCriterio of [medir(false, false), medir(true, true)]) {
      expect(semCriterio).not.toContain('Honkonen')
      expect(semCriterio).toContain(SEM_REFERENCIA)
    }
  })
  it('preserva o último bloco e uma URL longa em todas as páginas, com um único download', () => {
    const credito = 'https://exemplo.org/' + 'a'.repeat(260)
    const linhas = Array.from({ length: 80 }, (_, i) => 'Haste ' + i + ' · ' + SEM_REFERENCIA)
    const png = simularCanvas('png', linhas, credito)
    const pdf = simularCanvas('pdf', linhas, credito)
    expect(pdf.tipos.length).toBeGreaterThan(1)
    expect(png.textos).toEqual(pdf.textos)
    expect(png.tipos).toEqual(['image/png'])
    expect(png.arquivos).toHaveLength(1)
    expect(png.faixas.slice(1)).toEqual(pdf.tipos.map((_, i) => i * 1754))
    const texto = png.textos.map(t => t.texto).join('')
    expect(texto).toContain('Haste 79')
    expect(texto.split(credito).length - 1).toBe(pdf.tipos.length)
    expect(png.textos.filter(t => t.texto === 'Conferir')).toHaveLength(pdf.tipos.length)
    expect(png.textos.every(({ y }) => y > 0 && y < 1754)).toBe(true)
  })
})
