import './laudosDeTeste'
import { afterEach, describe, expect, it, vi } from 'vitest'
import exemplo from '../public/casos/pelve-ap-normal-1.plano.json'
import { avaliar, planoVazio, type Plano } from '../../src/planejador/nucleo/plano'
import { resumoAtq } from '../../src/planejador/v2/atq/exportarAtq'
import { baixarJpeg, baixarLaudo } from '../../src/planejador/v2/exportar'

const plano = exemplo.planos[0] as Plano
const av = avaliar(plano)
const dados = {
  plano, av, chave: 'quadril:pelve-1', exemploEscala: true, textoFora: [],
  medidas: [
    { id: 'discrepancia', rot: 'Discrepância', val: '−1,2', un: 'mm' },
    { id: 'inclinacao-cupula', rot: 'Inclinação da cúpula', val: '40', un: '°' },
    { id: 'offset', rot: 'Diferença de offset', val: '−2,5', un: 'mm' },
  ],
}

function simularCanvas() {
  const textos: { texto: string; x: number; y: number }[] = []
  const ctx = {
    drawImage() {}, fillRect() {}, arc() {}, beginPath() {}, fill() {},
    measureText: (t: string) => ({ width: t.length * 13 }),
    fillText: (texto: string, x: number, y: number) => textos.push({ texto, x, y }),
  }
  const canvas = { width: 0, height: 0, getContext: () => ctx, toDataURL: () => 'data:image/jpeg;base64,YQ==' }
  vi.stubGlobal('document', { createElement: (tag: string) => tag === 'canvas' ? canvas : { click() {} } })
  return { canvas, textos }
}
afterEach(() => vi.unstubAllGlobals())

describe('ATQ · exportação de imagem e laudo', () => {
  it('mantém os nomes da tela e só leva resultados finais ao rodapé', () => {
    const { jpeg, pdf } = resumoAtq(dados)
    for (const linhas of [jpeg, pdf]) {
      const t = linhas.join(' ')
      expect(t).toContain('Escala de exemplo')
      expect(t).toContain('Haste 6 Padrão')
      expect(t).toContain('Cobertura lateral')
      expect(t).toContain('Offset global')
      expect(t).not.toMatch(/hipotética|STD|trocânter menor|acima 41/i)
    }
  })
  it('usa as faixas e fontes da ficha da ATQ sem inventar uma classificação', () => {
    const t = resumoAtq(dados).pdf.join(' ')
    expect(t).toContain('Lewinnek')
    expect(t).toContain('Campbell 15ª · p. 268')
    expect(t).toContain('Sem classificação definida')
    expect(t).toContain('Diferença de offset −2,5 mm')
  })
  it('não compara pixels com as faixas em milímetros', () => {
    const vazio = planoVazio()
    const { pdf } = resumoAtq({ ...dados, plano: vazio, av: avaliar(vazio), exemploEscala: false, medidas: dados.medidas.slice(0, 1) })
    expect(pdf.join(' ')).toContain('Sem medidas para avaliar')
    expect(pdf.join(' ')).not.toMatch(/Campbell|−1,2/)
  })
  it('quebra a última linha e o crédito sem comprimir nem cortar o JPEG', () => {
    const { canvas, textos } = simularCanvas()
    const credito = 'https://exemplo.org/' + 'a'.repeat(260)
    baixarJpeg({} as CanvasImageSource, { largura: 630, altura: 510, linhas: ['Imagem', 'última linha '.repeat(23)], nome: 'exemplo', credito })
    expect(canvas.width).toBe(1600)
    expect(textos.length).toBeGreaterThan(5)
    expect(textos.map(t => t.texto).join('')).toContain(credito)
    for (const { x, y, texto } of textos) {
      expect(x + texto.length * 13).toBeLessThan(canvas.width)
      expect(y).toBeGreaterThan(510 * 1600 / 630)
      expect(y).toBeLessThan(canvas.height)
    }
  })
  it('o PDF traz identificação em branco e a última fonte mesmo em imagem alta', () => {
    const { textos } = simularCanvas()
    const { pdf, titulo } = resumoAtq(dados)
    baixarLaudo({ formato: 'pdf', laudo: true, nome: 'exemplo', fonte: {} as CanvasImageSource, w: 1000, h: 2400, titulo, linhas: pdf })
    const t = textos.map(x => x.texto).join(' ')
    for (const item of ['Paciente ___', 'Data ___', 'Cirurgião ___', 'Artroplastia total do quadril', 'Campbell 15ª · p. 269']) expect(t).toContain(item)
  })
})
