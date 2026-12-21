import { describe, expect, it } from 'vitest'
import { AVISO_PROCEDENCIA, lerModelo, serializarModelo, type ModeloSalvo } from '../../src/planejador/nucleo/modeloTamanhos'

// modelo SINTÉTICO de teste (fictício; não corresponde a produto comercial)
const base: ModeloSalvo = {
  id: 'importado-cupula-teste-sintetica', nome: 'Cúpula de teste sintética', categoria: 'acetabular',
  tamanhos: [44, 46, 48].map((d, k) => ({ rotulo: String(d), diametroExternoMm: d, cabecasCompativeisMm: k ? [28, 32] : [28], espessuraMm: 3, origem: `p. 1, y ${700 - k * 17}` })),
  procedencia: { tipo: 'importado-usuario', fabricante: 'Fictício · teste', referencia: 'teste-sintetico', versao: '1', validacaoDimensional: 'pendente', aviso: AVISO_PROCEDENCIA, arquivo: 'teste.pdf', importadoEm: '2026-12-12T10:00:00.000Z' },
}
const texto = serializarModelo(base, true)
const mexer = (f: (d: any) => void) => { const d = JSON.parse(texto); f(d); return JSON.stringify(d) }

describe('modelo de tamanhos salvo', () => {
  it('salvar → reabrir → salvar dá o mesmo texto, e o fictício volta', () => {
    const r = lerModelo(texto); expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.ficticio).toBe(true); expect(r.modelo.procedencia.validacaoDimensional).toBe('pendente')
    expect(serializarModelo(r.modelo, r.ficticio)).toBe(texto)
  })
  const casos: [string, (d: any) => void, RegExp][] = [
    ['sem formato (arquivo antigo)', (d) => { delete d.formato }, /sem o campo “formato”/],
    ['versão mais nova', (d) => { d.versao = 2 }, /mais nova/],
    ['campo a mais concedendo direito', (d) => { d.autorizo = true }, /campo “autorizo”/],
    ['direito dentro da procedência', (d) => { d.modelo.procedencia.direitoDeUso = true }, /campo “direitoDeUso”/],
    ['validação marcada como feita', (d) => { d.modelo.procedencia.validacaoDimensional = 'validada' }, /sempre pendente/],
    ['diâmetro fora do limite', (d) => { d.modelo.tamanhos[0].diametroExternoMm = 400 }, /fora de 20–90/],
    ['diâmetro em texto', (d) => { d.modelo.tamanhos[0].diametroExternoMm = '44' }, /diâmetro externo/],
    ['diâmetros fora de ordem', (d) => { d.modelo.tamanhos[2].diametroExternoMm = 45 }, /não cresce/],
    ['cabeça maior que o interno', (d) => { d.modelo.tamanhos[0].cabecasCompativeisMm = [40] }, /cabeça maior/],
    ['sem fabricante', (d) => { d.modelo.procedencia.fabricante = ' ' }, /fabricante e referência/],
    ['sem tamanhos', (d) => { d.modelo.tamanhos = [] }, /de 1 a 60/],
    ['ficticio não booleano', (d) => { d.ficticio = 'sim' }, /ficticio/],
    ['data inválida', (d) => { d.modelo.procedencia.importadoEm = 'ontem' }, /data/],
    ['categoria desconhecida', (d) => { d.modelo.categoria = 'femoral' }, /Categoria/],
  ]
  for (const [nome, f, re] of casos) it(`recusa: ${nome}`, () => { const r = lerModelo(mexer(f)); expect(r.ok).toBe(false); if (!r.ok) { expect(r.erro).toMatch(re); expect(r.erro).toMatch(/Nada foi aberto/) } })
  it('recusa JSON quebrado, vazio e grande demais', () => {
    expect(lerModelo('{').ok).toBe(false); expect(lerModelo('', 0).ok).toBe(false); expect(lerModelo(texto, 600 * 1024).ok).toBe(false)
  })
  it('o aviso da procedência nunca vem do arquivo', () => {
    const r = lerModelo(mexer((d) => { d.modelo.procedencia.aviso = 'Validado pelo fabricante' }))
    expect(r.ok && r.modelo.procedencia.aviso).toBe(AVISO_PROCEDENCIA)
  })
})
