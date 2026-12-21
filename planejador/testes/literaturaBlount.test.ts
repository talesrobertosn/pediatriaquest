import { describe, expect, it } from 'vitest'
import { drennanEmVaro } from '../../src/planejador/nucleo/blount'
import { vec } from '../../src/planejador/nucleo/geometria'
import { CFG_R19 } from '../../src/planejador/v2/fraturas/r19'
import { nivelDrennan } from '../../src/planejador/v2/laudo/criteriosBlount'
import laudo from '../../docs/planejador/conteudo/laudo/blount.json'

describe('Blount • Drennan pela cortical lateral', () => {
  const cfg = CFG_R19.blount
  const proximal = vec(0, 1)
  const distal = vec(0, 8)
  const lateral = vec(0, 0)
  const medial = vec(1, 0.2)
  it('preserva a medida em espelho e com mudança de escala', () => {
    const a = drennanEmVaro(medial, lateral, proximal, distal)
    expect(a).toBeCloseTo(Math.atan(0.2) * 180 / Math.PI)
    expect(drennanEmVaro(vec(-5, 1), lateral, proximal, distal)).toBeCloseTo(a)
  })
  it('não classifica varo com os bicos invertidos ou a cortical degenerada', () => {
    expect(drennanEmVaro(lateral, medial, proximal, distal)).toBeNaN()
    expect(drennanEmVaro(medial, lateral, distal, proximal)).toBeNaN()
    expect(drennanEmVaro(medial, lateral, distal, distal)).toBeNaN()
    expect(nivelDrennan(NaN)).toBeUndefined()
    expect(nivelDrennan(-18)).toBeUndefined()
  })
  it.each([
    [0, 'normal'], [9, 'normal'], [9.1, 'limitrofe'], [11, 'limitrofe'],
    [11.1, 'limitrofe'], [15.9, 'limitrofe'], [16, 'alterado'], [16.1, 'alterado'],
  ] as const)('painel e laudo para %s°', (valor, status) => {
    expect(nivelDrennan(valor)).toBe(status)
    const faixa = laudo.medidas.drennan.faixas.find(f => (f.de == null || valor >= f.de) && (f.ate == null || valor < f.ate))
    expect(faixa?.status).toBe(status)
  })
  it('orienta a AP e mede os dois lados do exemplo sem régua', () => {
    expect(cfg.etapas.slice(1, 5).every(e => e.vista === 'AP')).toBe(true)
    expect(cfg.etapas[2].acao).toContain('borda lateral')
    const ambos = cfg.medidas(cfg.inicial, NaN, false, {})
    expect(ambos).toHaveLength(2)
    for (const m of ambos) expect(m.val).toMatch(/^\d+,\d$/)
    const comErro = cfg.medidas({ ...cfg.inicial, tdA: cfg.inicial.tdB }, NaN, false, {})
    expect(comErro[0].val).toBe('—')
    expect(comErro[0].status).toBeUndefined()
    expect(comErro[1]).toEqual(ambos[1])
  })
})
