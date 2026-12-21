import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import dados from '../../docs/planejador/conteudo/laudo/cora.json'
import { CFG_CORA } from '../../src/planejador/v2/fraturas/cora'
import { avaliarLaudo, avaliarLinha } from '../../src/planejador/v2/laudo/avaliar'
import { referenciaMedida, SEM_REFERENCIA, textoReferencia } from '../../src/planejador/v2/laudo/referencias'
import type { DadosLaudo } from '../../src/planejador/v2/laudo/tipos'
import { fraseEspecifica } from '../../src/planejador/v2/tutorial/frases'

const cfg = CFG_CORA.cora
const sim = cfg.implante!
const p = { ...cfg.inicial, ...sim.inicial }
const laudo = dados as DadosLaudo

describe('CORA na panorâmica AP em carga', () => {
  it('explica cada ponto e mantém separados os dois centros do joelho', () => {
    const ids = [...cfg.etapas.flatMap(e => e.marcos), ...sim.marcos]
    for (const id of ids) expect(fraseEspecifica('cora', id), id).not.toBe('')
    expect(fraseEspecifica('cora', 'joelhoF')).toContain('incisura')
    expect(fraseEspecifica('cora', 'joelhoT')).toContain('espinhas')
  })

  it.each(['mldfa', 'mpta'])('usa os extremos inclusivos e o valor antes do arredondamento de %s', id => {
    for (const valorExato of [84.999, 85, 87, 90, 90.001]) {
      const m = { id, rot: id, val: valorExato.toFixed(1), valorExato, un: '°' }
      const estado = valorExato < 85 || valorExato > 90 ? 'alterado' : 'normal'
      expect(avaliarLinha(m, laudo.medidas[id]).status).toBe(estado)
      const ref = referenciaMedida('cora', m)
      expect(ref.estado).toBe(estado)
      expect(ref.fonte).toMatch(/Feucht.*3300.*852/)
      expect(ref.texto).toContain('85 a 90°')
    }
    expect(textoReferencia('cora', { id, un: 'mm' })).toBe(SEM_REFERENCIA)
  })

  it('não atribui deformidade ou nível ao cruzamento quando faltam marcos', () => {
    const r = avaliarLaudo(laudo, [{ rot: 'CORA', val: '4,3', un: '°' }])
    expect(r.linhas[0].frase).toContain('eixos femoral e tibial')
    expect(r.sintese.frase).not.toMatch(/deformidade de|mm do planalto/i)
    const x = cfg.medidas({ ...p, condM: p.condL }, 1, true, {})
    expect(x.find(m => m.rot === 'mLDFA')?.val).toBe('—')
    expect(x.find(m => m.rot === 'mMPTA')?.val).not.toBe('—')
    expect(x.find(m => m.rot === 'Ângulos fora da faixa')?.val).toBe('—')
  })

  it('aceita marcos coincidentes durante o arraste sem travar o desenho', () => {
    for (const q of [{ ...p, platM: p.platL }, { ...p, joelhoF: p.quadril }, { ...p, aca: p.corteA }, { ...p, joelhoT: p.tornozelo }]) {
      expect(() => cfg.extras?.(q, 1, 1, 'conferir', '', true, {})).not.toThrow()
      expect(() => cfg.medidas(q, 1, true, {})).not.toThrow()
      expect(sim.fundo?.(q, sim.opcoes, null, 1, 1)).toBeNull()
      expect(sim.medidas(q, 1, sim.opcoes)[0].val).toBe('—')
    }
  })

  it('com eixos quase paralelos mantém a magnitude, sem nível, regra nem giro', () => {
    const q = { ...p, quadril: { x: 0, y: 0 }, joelhoF: { x: 0, y: 100 }, joelhoT: { x: 3, y: 110 }, tornozelo: { x: 4, y: 210 } }
    const x = cfg.medidas(q, 1, true, {})
    expect(x[0].val).not.toBe('—')
    expect(x[0].nota).toContain('instabilidade')
    expect(x[1].val).toBe('—')
    expect(sim.medidas(q, 1, sim.opcoes).map(m => m.val)).toEqual(['—'])
    expect(sim.aviso?.(q, 1, sim.opcoes)).toBeNull()
    expect(sim.fundo?.(q, sim.opcoes, null, 1, 1)).toBeNull()
  })

  it('mantém o sinal do nível com a ordem dos pontos invertida e o suprime sem escala', () => {
    const o = { eixos: 1 }
    const q = { ...p, tA: p.tB, tB: p.tA }
    const nivel = cfg.medidas(p, 1, true, o)[1].val
    expect(nivel).not.toBe('—')
    expect(cfg.medidas(q, 1, true, o)[1].val).toBe(nivel)
    expect(cfg.medidas(p, 0, false, o)[1].val).toBe('—')
    expect(sim.medidas(p, 0, sim.opcoes)[0].val).toBe('—')
  })

  it('não interpreta a regra de Paley como normalidade e explicita o sinal do nível', () => {
    for (const val of ['1', '2', '3']) {
      const m = { rot: 'Regra de Paley', val }
      expect(avaliarLinha(m, laudo.medidas['regra-paley']).status).toBe('sem-referencia')
      expect(textoReferencia('cora', m)).toContain('31-17')
    }
    const m = { rot: 'Nível do CORA', val: '−15', un: 'mm' }
    expect(avaliarLinha(m, laudo.medidas['nivel-cora']).frase).toContain('negativo acima')
    expect(textoReferencia('cora', m)).toBe(SEM_REFERENCIA)
    const x = sim.medidas(p, 1, sim.opcoes)
    expect(x.filter(m => m.faixa === 'hka-interno')).toHaveLength(2)
    expect(x.find(m => m.rot === 'Cunha')?.un).toBe('mm')
  })
})
