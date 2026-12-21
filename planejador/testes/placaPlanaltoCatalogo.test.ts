import { describe, expect, it } from 'vitest'
import { vec } from '../../src/planejador/nucleo/geometria'
import { comprimentosTrauLocking35, linhasPlaca, placaPorCodigo, placasTibiais, primeiraPlaca } from '../../src/planejador/nucleo/implantes/placasPlanalto'
import { medirNaCorticalMarcada, montarPlacaAnatomica, parafusosDaPlaca } from '../../src/planejador/nucleo/placaAnatomica'

const entrada = { cortical: [vec(0, 0), vec(0, 2000)], mmPx: 0.25, ladoDoOsso: vec(200, 0),
  topoY: 40, direcaoCabeca: vec(1, 0), bloqueada: true }

describe('Placas do planalto · catálogo TrauLocking p. 14 e instruções p. 43', () => {
  it.each(placasTibiais)('$rotulo · perfil reto, duas pontas e furos', referencia => {
    const p = montarPlacaAnatomica({ ...entrada, referencia })
    const y = p.contorno.map(v => v.y)
    expect(Math.min(...y)).toBeCloseTo(entrada.topoY)
    expect((Math.max(...y) - Math.min(...y)) * entrada.mmPx).toBeCloseTo(referencia.comprimentoMm)
    expect(p.espessuraMm).toBe(3)
    expect(p.furos.filter(h => h.cabeca)).toHaveLength(3)
    expect(p.furos.filter(h => !h.cabeca)).toHaveLength(referencia.furos)
    expect(new Set(p.furos.map(h => h.centro.y)).size).toBe(3 + referencia.furos)
    expect(p.template.nome).toContain(referencia.rotulo)
    expect(linhasPlaca(referencia).join(' ')).toContain('Forma aproximada')
  })
  it('separa o exemplo do modelo convencional e do código desconhecido', () => {
    expect(primeiraPlaca('Esquerdo')).toBe(434504)
    expect(primeiraPlaca('Direito')).toBe(434404)
    expect(placaPorCodigo(0)).toBeUndefined()
    expect(new Set(placasTibiais.map(x => x.codigo)).size).toBe(28)
    expect(montarPlacaAnatomica({ ...entrada, bloqueada: false, referencia: placaPorCodigo(434504) }))
      .toEqual(montarPlacaAnatomica({ ...entrada, bloqueada: false }))
  })
  it('não prolonga as corticais marcadas para sugerir parafusos', () => {
    const p = montarPlacaAnatomica({ ...entrada, referencia: placaPorCodigo(434504) })
    const x = medirNaCorticalMarcada(p, vec(0, 200), vec(200, 40), vec(200, 150), entrada.mmPx, 2)
    expect(x.filter(f => f.s)).toHaveLength(3)
    expect(x[0].s?.medidoMm).toBeCloseTo(53.2)
    expect(x.slice(3).every(f => !f.s)).toBe(true)
    expect(medirNaCorticalMarcada(p, vec(0, 200), vec(60, 40), vec(200, 40), entrada.mmPx, 2).every(f => !f.s)).toBe(true)
    expect(parafusosDaPlaca(p, { tipo: 'bloqueada', osso: [], mmPx: 0.25, margemMm: 2, alturaImg: 2000 }).geos).toHaveLength(0)
  })
  it('confere a transição de passos na tabela de parafusos, instruções p. 54', () => {
    expect(comprimentosTrauLocking35).toHaveLength(38)
    expect(comprimentosTrauLocking35.slice(-4)).toEqual([78, 80, 85, 90])
  })
})
