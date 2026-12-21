import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { CINTURA_TC } from '../../src/planejador/v2/fraturas/EvidenciaEscafoide'
import { avaliarCriterios } from '../../src/planejador/v2/laudo/criterios'
import { avaliarLaudo } from '../../src/planejador/v2/laudo/avaliar'
import { LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { fraseEspecifica } from '../../src/planejador/v2/tutorial/frases'

const c = CFG.escafoide
const v = (x: number, y: number) => ({ x, y })
const pontos = { ...c.inicial, deanProx: v(0, 0), deanDist: v(100, 0), traco: v(28, 0),
  corA: v(20, 30), corB: v(30, 30), bProx: v(10, 10), bDist: v(12, 11) }

describe('Escafoide na radiografia', () => {
  it('reproduz f/l de 0,28 da figura 2 de Dean e separa os dois componentes na cortical radial', () => {
    const [local, degrau, afastamento] = c.medidas(pontos, 1, true, {})
    expect(local.nota).toContain('28%')
    expect(degrau.val).toMatch(/^1(,0)?$/)
    expect(afastamento.val).toMatch(/^2(,0)?$/)
    expect(degrau.atencao).toBe(false)
    expect(afastamento.atencao).toBe(true)
  })
  it('mover a referência de Dean não desloca a medida cortical usada no molde', () => {
    const movido = { ...pontos, deanDist: v(50, 0) }
    const antes = c.medidas(pontos, 1, true, {})
    const depois = c.medidas(movido, 1, true, {})
    expect(depois[0].val).not.toEqual(antes[0].val)
    expect(depois.slice(1)).toEqual(antes.slice(1))
  })
  it('não alerta pela escala de exemplo e recusa referência degenerada', () => {
    expect(c.medidas(pontos, 10, false, {}).some(m => m.atencao)).toBe(false)
    const ms = c.medidas({ ...pontos, corA: pontos.corB }, 1, true, {})
    expect(ms.slice(1, 3).map(m => m.val)).toEqual(['—', '—'])
  })
  it.each([0.2, 1, 3])('não deduz Cooney ou o critério de TC da PA a %s mm por pixel', k => {
    const medidas = c.medidas(pontos, k, true, {}).map(m => ({ rot: String(m.rot), val: m.val, un: m.un, id: m.ajuda?.id }))
    const r = avaliarLaudo(LAUDOS.escafoide, medidas)
    expect(r.classificacoes.find(x => x.def.id === 'estabilidade-cooney')?.sugerida).toBeNull()
    expect(r.linhas.filter(l => l.id?.startsWith('2.2-'))).toHaveLength(2)
    expect(avaliarCriterios(CINTURA_TC, { '2.2-desvio-foco': k }).tendencia).toBe('incompleta')
  })
  it('pede um ponto de cada vez nos dois exames', () => {
    for (const caso of [c, CFG['escafoide:herbert-pos']]) {
      for (const id of caso.etapas.slice(1, -1).flatMap(e => e.marcos)) expect(fraseEspecifica(caso.rota, id), id).toBeTruthy()
    }
  })
})
