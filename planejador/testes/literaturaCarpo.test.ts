import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { lerLinhas } from '../../src/planejador/v2/laudo/avaliar'
import { LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { fraseEspecifica } from '../../src/planejador/v2/tutorial/frases'

describe('Carpo na PA e no perfil', () => {
  const pa = CFG['carpo:pa']
  const p = {
    ...pa.inicial, slE: { x: 0, y: 0 }, slS: { x: 4, y: 0 },
    baseM3: { x: 0, y: 0 }, eixoM3: { x: 0, y: -50 }, radio: { x: 40, y: 122 },
    capP: { x: 7, y: 100 }, capD: { x: 7, y: 0 },
  }
  it('projeta a altura no eixo do terceiro metacarpo e usa o capitato inteiro para Nattrass', () => {
    const [, razao, altura] = pa.medidas(p, 1, true, {})
    expect(razao.val).toBe('1,22')
    expect(razao.atencao).toBeFalsy()
    expect(parseFloat(altura.val)).toBe(122)
    const [, curta, mesma] = pa.medidas({ ...p, capD: { x: 7, y: 50 } }, 1, true, {})
    expect(curta.val).toBe('2,44')
    expect(mesma.val).toBe(altura.val)
  })
  it('não interpreta a distância em milímetros na escala de exemplo', () => {
    expect(pa.medidas(p, 1, false, {})[0].atencao).toBe(false)
    expect(pa.medidas(p, 1, true, {})[0].atencao).toBe(true)
    expect(pa.medidas(p, 0.5, true, {})[0].atencao).toBe(false)
    expect(pa.medidas(p, 0.5, true, {})[1].val).toBe('1,22')
  })
  it('não usa as faixas de Youm para a altura em mm nem para a razão de Nattrass', () => {
    const medidas = pa.medidas(p, 1, true, {}).map(m => ({ id: m.ajuda?.id, rot: String(m.rot), val: m.val, un: m.un }))
    const linhas = lerLinhas(LAUDOS.carpo, medidas)
    expect(linhas.slice(1).map(l => [l.id, l.status])).toEqual([['nattrass', 'sem-referencia'], ['altura-carpo', 'sem-referencia']])
  })
  it.each(['carpo', 'carpo:pa'])('orienta cada ponto em %s', rota => {
    const cfg = CFG[rota]
    const marcos = cfg.etapas.slice(1, -1).flatMap(e => e.marcos)
    expect(marcos.length).toBeGreaterThan(0)
    for (const marco of marcos) {
      expect(cfg.inicial[marco]).toBeDefined()
      expect(fraseEspecifica(cfg.rota, marco), marco).toBeTruthy()
    }
  })
})
