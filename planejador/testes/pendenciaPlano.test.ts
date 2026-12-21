import { describe, expect, it } from 'vitest'
import { comPendencia, gravarPendencia, lerPendencia, TEXTO_PENDENCIA } from '../../src/planejador/nucleo/pendenciaPlano'
import { conferirImagem, lerPlano, montarPlano, serializarPlano, type EsperadoPlano } from '../../src/planejador/nucleo/planoBancada'
import { montarRodape, type DadosModulo } from '../../src/planejador/ui/dadosExportacao'

const memoria = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } }
const local: EsperadoPlano = { modulo: 'fratura-planalto', nomeModulo: 'Fratura', caso: 'imagem-local-600x900', nomeCaso: 'sua radiografia', lado: null, marcos: ['a'], numeros: { largura: [40, 120] }, opcoes: {}, imagem: { largura: 600, altura: 900 }, imagemLocal: true }
const val = { marcos: { a: { x: 10, y: 20 } }, numeros: { largura: 80 }, opcoes: {} }

describe('pendência de conferência', () => {
  it('fica na sessão pela chave dos marcos: trocar de imagem e voltar não a perde', () => {
    const s = memoria()
    gravarPendencia(s, 'fx:a.png:600x900', true)
    expect(lerPendencia(s, 'fx:b.png:600x900')).toBe(false)
    expect(lerPendencia(s, 'fx:a.png:600x900')).toBe(true)
    gravarPendencia(s, 'fx:a.png:600x900', false); expect(lerPendencia(s, 'fx:a.png:600x900')).toBe(false)
    expect(lerPendencia(null, 'x')).toBe(false)
  })
  it('plano salvo com pendência sai sem verificador e reabre sempre pendente, mesmo com a imagem certa', async () => {
    const p = montarPlano(local, val, new Date(2026, 11, 12), { sal: '0'.repeat(32), sha256: 'a'.repeat(64) }, true)
    expect(p.pendente).toBe(true); expect(p.verificador).toBeUndefined()
    const r = lerPlano(serializarPlano(p), local); expect(r.ok).toBe(true); if (!r.ok) return
    expect(await conferirImagem(r.plano, new ArrayBuffer(8))).toBe('nao-verificavel')
  })
  it('pendência e verificador juntos, ou pendência falsa, são recusados', () => {
    const p = { ...montarPlano(local, val), pendente: true, verificador: { sal: '0'.repeat(32), sha256: 'a'.repeat(64) } }
    expect(lerPlano(JSON.stringify(p), local).ok).toBe(false)
    expect(lerPlano(JSON.stringify({ ...montarPlano(local, val), pendente: false }), local).ok).toBe(false)
  })
  it('exportação com pendência: primeira linha do rodapé do PNG e primeiro alerta do relatório', () => {
    const d = { chave: 'x', modulo: 'Fratura', regiao: 'Joelho', lateralidade: 'Não informada', escala: { tipo: 'estimada', texto: 'estimada' }, grupos: [], avisos: ['outro'], limitacoes: [], referencias: [] } as DadosModulo
    expect(comPendencia(d, false)).toBe(d)
    const c = comPendencia(d, true)
    expect(c.pendencia).toBe(TEXTO_PENDENCIA); expect(c.avisos).toEqual([TEXTO_PENDENCIA, 'outro'])
    expect(comPendencia(c, true).avisos).toHaveLength(2)
    expect(montarRodape(c, new Date(2026, 11, 12)).linhas[0]).toBe(TEXTO_PENDENCIA)
    expect(montarRodape(d, new Date(2026, 11, 12)).linhas[0]).not.toBe(TEXTO_PENDENCIA)
  })
})
