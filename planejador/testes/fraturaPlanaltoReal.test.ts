import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { lerPlano, montarPlano, serializarPlano, type EsperadoPlano } from '../../src/planejador/nucleo/planoBancada'

// exemplo de #/trauma: a radiografia real do caso 2 da placa (LottieLattes, Commons, CC BY-SA 4.0)
const arquivo = new URL('../public/casos/joelho-planalto-lateral-afundamento-ap.jpg', import.meta.url)

describe('exemplo real da fratura do planalto (#/trauma)', () => {
  const bytes = readFileSync(arquivo)
  it('é o JPEG registrado em docs/planejador/ORIGEM-IMAGENS.md (mesmo SHA-256)', () => {
    expect(bytes[0]).toBe(0xff); expect(bytes[1]).toBe(0xd8)
    expect(createHash('sha256').update(bytes).digest('hex')).toBe('10df0c4b996816d02e13a8adb4c9d0b481cd36c69b4a939c45fe94dbee5eb931')
  })
  const marcos = ['refA', 'refB', 'fragA', 'fragB', 'bordaTibia', 'bordaFemur', 'placaA', 'placaB', 'opostaA', 'opostaB', 'largA', 'largB']
  const base = (caso: string, imagemLocal: boolean): EsperadoPlano => ({ modulo: 'fratura-planalto', nomeModulo: 'Fratura do planalto', caso, nomeCaso: caso, lado: null, marcos, numeros: { larguraPlanalto: [40, 120], margem: [0, 10] }, opcoes: {}, imagem: { largura: 1643, altura: 1195 }, imagemLocal })
  const valores = { marcos: Object.fromEntries(marcos.map((m, i) => [m, { x: 400 + i * 50, y: 700 + i * 20 }])), numeros: { larguraPlanalto: 80, margem: 2 }, opcoes: {} }
  it('plano do exemplo reabre no exemplo e é recusado numa radiografia do aparelho do mesmo tamanho', () => {
    const texto = serializarPlano(montarPlano(base('exemplo-real-afundamento-v1', false), valores))
    expect(lerPlano(texto, base('exemplo-real-afundamento-v1', false)).ok).toBe(true)
    expect(lerPlano(texto, base('imagem-local-1643x1195', true)).ok).toBe(false)
  })
  it('plano de radiografia do aparelho não abre no exemplo', () => {
    const texto = serializarPlano(montarPlano(base('imagem-local-1643x1195', true), valores))
    expect(lerPlano(texto, base('exemplo-real-afundamento-v1', false)).ok).toBe(false)
  })
  it('plano do antigo exemplo sintético não abre no exemplo real', () => {
    const antigo = { ...base('exemplo-sintetico-v1', false), imagem: { largura: 545, altura: 870 } }
    const texto = serializarPlano(montarPlano(antigo, valores))
    expect(lerPlano(texto, base('exemplo-real-afundamento-v1', false)).ok).toBe(false)
  })
})
