import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { detectarTabelas, montarCupula, type ItemTexto } from '../../src/planejador/nucleo/tabelasPdf'

async function itensDoPdf(caminho: string): Promise<ItemTexto[]> {
  const doc = await getDocument({ data: new Uint8Array(readFileSync(caminho)), useSystemFonts: false, disableFontFace: true }).promise
  const out: ItemTexto[] = []
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent()
    for (const it of tc.items) if ('str' in it) out.push({ pagina: p, x: it.transform[4], y: it.transform[5], texto: it.str })
  }
  return out
}
describe('Implant Studio: tabelas de catálogo PDF', () => {
  it('acha as duas tabelas do catálogo fictício e monta a cúpula sem inventar números', async () => {
    const tabs = detectarTabelas(await itensDoPdf('planejador/public/catalogos/cupula-exemplo-x-ficticio.pdf'))
    expect(tabs).toHaveLength(2)
    expect(tabs[0].cabecalho).toEqual(['Tamanho', 'Diam. externo', 'Diam. interno', 'Espessura', 'Cabecas'])
    expect(tabs[0].linhas).toHaveLength(11)
    expect(tabs[0].titulo).toContain('Tabela 1')
    const c = montarCupula(tabs[0], ['rotulo', 'diametroExternoMm', 'diametroInternoMm', 'espessuraMm', 'cabecasCompativeisMm'], { nome: 'Exemplo X', fabricante: 'Fictício', referencia: 'teste', versao: '1', arquivo: 'x.pdf' })
    expect(c.problemas).toEqual([])
    expect(c.tamanhos.map((t) => t.diametroExternoMm)).toEqual([44, 46, 48, 50, 52, 54, 56, 58, 60, 62, 64])
    expect(c.tamanhos[5].cabecasCompativeisMm).toEqual([28, 32, 36])
    expect(c.procedencia.validacaoDimensional).toBe('pendente')
  })
  it('aponta incoerência em vez de corrigir', async () => {
    const tabs = detectarTabelas(await itensDoPdf('planejador/public/catalogos/cupula-exemplo-x-ficticio.pdf'))
    const errado = montarCupula(tabs[0], ['rotulo', 'diametroExternoMm', 'espessuraMm', 'diametroInternoMm', 'cabecasCompativeisMm'], { nome: 'X', fabricante: 'F', referencia: 'r', versao: '1', arquivo: 'x' })
    expect(errado.problemas.length).toBeGreaterThan(0)
  })
})
