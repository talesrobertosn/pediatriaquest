import { describe, expect, it } from 'vitest'
import { planoVazio } from '../../src/planejador/nucleo/plano'
import { PANORAMICA, CURTO, PLACA, pontosDaMedida } from '../../src/planejador/v2/etapasMedidas'
import { etapaAtq, MEDIDAS_ATQ } from '../../src/planejador/v2/atq/etapasAtq'
import { corEtapa } from '../../src/planejador/v2/fraturas/coresMarcar'
import { CASO_KITCHEN } from '../../src/planejador/modulos/casoSchatzkerReal'
import { MARCOS_RX } from '../../src/planejador/modulos/casoJoelhoCurto'
import { CASOS } from '../../src/planejador/modulos/casoPanoramica'

describe('Marcar uma medida por vez', () => {
  for (const [nome, etapas, pontos] of [
    ['panorâmica e osteotomia', PANORAMICA, CASOS[0].lados.D!],
    ['joelho curto', CURTO, MARCOS_RX],
    ['placa', PLACA, CASO_KITCHEN.marcos],
  ] as const) {
    it(nome + ' inclui todos os pontos uma única vez e atribui uma cor por medida', () => {
      expect(etapas.flatMap(e => [...e.ids]).sort()).toEqual(Object.keys(pontos).sort())
      expect(new Set(etapas.map((_, i) => corEtapa(i))).size).toBe(etapas.length)
    })
  }
  it('não desenha pontos do exemplo nem antecipa sugestões de outra etapa', () => {
    const ids = PANORAMICA[0].ids
    expect([...pontosDaMedida(ids, new Set(), {}).visiveis]).toEqual([])
    const sugestoes = { quadril: { x: 17, y: 10 }, joelhoFemur: { x: 12, y: 50 }, tornozelo: { x: 7, y: 90 } }
    const inicio = pontosDaMedida(ids, new Set(), sugestoes)
    expect([...inicio.visiveis]).toEqual(['quadril'])
    const segunda = pontosDaMedida(ids, new Set(['quadril']), sugestoes)
    expect(segunda.alvo).toBe('joelhoFemur')
    expect([...segunda.visiveis]).toEqual([...ids])
  })
  it('ao remarcar o segundo ponto, esconde a sugestão do primeiro mesmo se ele estiver pendente', () => {
    const ids = PANORAMICA[0].ids
    const sugestoes = { quadril: { x: 17, y: 10 }, joelhoFemur: { x: 12, y: 50 } }
    const segunda = pontosDaMedida(ids, new Set(), sugestoes, 'joelhoFemur')
    expect(segunda.alvo).toBe('joelhoFemur')
    expect([...segunda.visiveis]).toEqual(['joelhoFemur'])
    expect(pontosDaMedida(ids, new Set(), sugestoes, 'tornozelo').alvo).toBe('quadril')
  })
  it('na ATQ, separa o lado marcado, conserva as duas lágrimas e não altera o plano', () => {
    const p = planoVazio('A', 'Exemplo')
    p.marcos.E.bordaCabeca.push({ x: 5, y: 7 })
    p.marcos.lagrimaD = { x: 12, y: 40 }
    const antes = structuredClone(p)
    const etapas = MEDIDAS_ATQ.map(e => etapaAtq(p, 'D', e.id))
    expect(new Set(etapas.map(e => e.cor)).size).toBe(etapas.length)
    expect(etapas[0].pts.map(x => x.id)).toEqual(['lagrimaD', 'lagrimaE'])
    expect(etapas[1].pts[0].p).toBeUndefined()
    expect(etapaAtq(p, 'E', 'cabeca').pts[0].p).toEqual({ x: 5, y: 7 })
    expect(p).toEqual(antes)
  })
})
