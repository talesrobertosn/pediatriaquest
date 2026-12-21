import { describe, expect, it } from 'vitest'
import { nomeMarco } from '../../src/planejador/modulos/nomesMarcos'

// todas as chaves de marcos arrastáveis da bancada têm nome falado (o leitor de tela não lê "refA")
const CHAVES = ['quadril', 'joelhoFemur', 'joelhoTibia', 'tornozelo', 'condiloMedial', 'condiloLateral', 'planaltoMedial', 'planaltoLateral', 'dobradica', 'entrada', 'reguaA', 'reguaB',
  'femurDiafiseProximal', 'femurDiafiseDistal', 'tibiaDiafiseProximal', 'tibiaDiafiseDistal',
  'patelaSup', 'patelaInf', 'articularSup', 'articularInf', 'tuberosidade', 'cantoTibia', 'planaltoA', 'planaltoP', 'eixoProx', 'eixoDist',
  'refA', 'refB', 'fragA', 'fragB', 'bordaTibia', 'bordaFemur', 'placaA', 'placaB', 'opostaA', 'opostaB', 'largA', 'largB', 'pl', 'pm', 'nivel', 'af', 'fl', 'fm']

describe('nomes dos marcos para teclado e leitor de tela', () => {
  it('cada chave tem nome próprio, diferente da chave', () => {
    for (const c of CHAVES) expect(nomeMarco(c), c).not.toBe(c)
  })
  it('pares do mesmo módulo não repetem o nome', () => {
    const vistos = new Map<string, string>()
    for (const c of CHAVES) { const n = nomeMarco(c); expect(vistos.has(n), `${c} repete "${n}" de ${vistos.get(n)}`).toBe(false); vistos.set(n, c) }
  })
})
