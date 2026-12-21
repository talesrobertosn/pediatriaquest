import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { COLO_PERFIL } from '../../src/planejador/v2/fraturas/EvidenciaMetacarpo'
import { avaliarCriterios } from '../../src/planejador/v2/laudo/criterios'
import { lerLinhas } from '../../src/planejador/v2/laudo/avaliar'
import { LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { fraseEspecifica } from '../../src/planejador/v2/tutorial/frases'

const c = CFG.metacarpo
const mao = LAUDOS['metacarpos-falanges']

describe('Colo do quinto metacarpo e falange proximal', () => {
  it('mede o ângulo do canal com a reta entre o foco e a ponta da cabeça', () => {
    const p = { ...c.inicial, oDiaA: { x: 0, y: 5 }, oDiaB: { x: 0, y: 3 }, oColo: { x: 0, y: 1 }, oCab: { x: 1, y: 0 } }
    expect(c.medidas(p, 1, true, {})[0].val).toMatch(/^45(,0)?$/)
    expect(c.medidas(p, 1, true, {})[0].mais).toContain('4,09°')
    expect(c.medidas({ ...p, oCab: p.oColo }, 1, true, {})[0].val).toBe('—')
  })
  it.each(['metacarpo', 'metacarpo:fio-pos'])('não classifica o perfil por outra vista em %s', chave => {
    const caso = CFG[chave]
    const ms = caso.medidas(caso.inicial, 1, true, { contraC: 50 })
    const linhas = lerLinhas(mao, ms.map(m => ({ rot: String(m.rot), val: m.val, un: m.un, id: m.ajuda?.id })))
    expect(linhas[0].status).toBe('sem-referencia')
    expect(linhas[0].id).toBe(chave === 'metacarpo' ? 'colo-obliqua' : 'colo-pa')
    expect(linhas.some(l => l.id === '2.3-encurtamento-metacarpo')).toBe(false)
    for (const id of caso.etapas.slice(1, -1).flatMap(e => e.marcos)) expect(fraseEspecifica(caso.rota, id), id).toBeTruthy()
  })
  it('na PA pós-operatória, separa as faixas da fratura inicial do alinhamento frontal', () => {
    const pos = mao.posOperatorio!
    expect(pos.medidas).toContain('colo-pa')
    expect(pos.medidas).not.toContain('2.1-angulacao-colo-metacarpo')
    expect(pos.conduta.filter(c => /°/.test(c.texto)).every(c => /perfil/.test(c.texto))).toBe(true)
    expect(pos.sintese).toEqual([])
  })
  it('aplica o corte estrito do Green somente ao perfil', () => {
    expect(avaliarCriterios(COLO_PERFIL, { obliqua: 70 }).tendencia).toBe('incompleta')
    expect(avaliarCriterios(COLO_PERFIL, { colo5Perfil: 60 }).fora).toHaveLength(0)
    expect(avaliarCriterios(COLO_PERFIL, { colo5Perfil: 61 }).fora).toHaveLength(1)
  })
  it('não aplica o corte da osteotomia à falange fraturada', () => {
    expect(lerLinhas(mao, [{ id: '2.6-encurtamento-falange', rot: 'Falange', val: '4', un: 'mm' }])[0].status).toBe('sem-referencia')
  })
})
