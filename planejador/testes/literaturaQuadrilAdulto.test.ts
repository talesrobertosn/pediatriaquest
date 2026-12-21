import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { CFG_R19 } from '../../src/planejador/v2/fraturas/r19'
import { alertaCame } from '../../src/planejador/v2/laudo/criteriosQuadrilAdulto'
import { avaliarLinha } from '../../src/planejador/v2/laudo/avaliar'
import { LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { FRASES_TUTORIAL } from '../../src/planejador/v2/tutorial/frases'

const ap = CFG_R19['quadril-adulto']
const dunn = CFG_R19['quadril-adulto:dunn']
const medidas = (p: typeof ap.inicial) => ap.medidas(p, 1, false, {}).map(m => m.val)
describe('Quadril adulto, zona de carga e rebordo ósseo', () => {
  it('mover a borda óssea só altera Sharp e extrusão do lado marcado', () => {
    const p = ap.inicial
    const a = medidas(p), b = medidas({ ...p, ossoD: { x: 330, y: 670 } })
    expect(b.slice(0, 2)).toEqual(a.slice(0, 2))
    expect(b[2]).not.toBe(a[2])
    expect(b[3]).not.toBe(a[3])
    expect(b.slice(4)).toEqual(a.slice(4))
  })
  it('mover o fim da zona de carga muda o centro-borda e Tönnis, preservando a leitura óssea', () => {
    const p = ap.inicial
    const a = medidas(p), b = medidas({ ...p, bordaD: { x: 335, y: 600 } })
    expect(b[0]).not.toBe(a[0])
    expect(b[1]).not.toBe(a[1])
    expect(b.slice(2)).toEqual(a.slice(2))
  })
  it('cada ponto pede a incidência certa e tem frase própria', () => {
    for (const c of [ap, dunn]) for (const e of c.etapas.slice(1, -1)) {
      expect(e.vista).toBe(c === ap ? 'AP' : 'perfil')
      for (const k of e.marcos) expect(FRASES_TUTORIAL['quadril-adulto.' + k]).toBeTruthy()
    }
  })
  it.each([59.9, 60, 60.1])('alerta e laudo adotam o corte inclusivo de 60° para %s°', v => {
    const r = avaliarLinha({ rot: 'Alfa', val: String(v), un: '°' }, LAUDOS['quadril-adulto'].medidas.alfa)
    expect(alertaCame(v)).toBe(v >= 60)
    expect(r.status === 'alterado').toBe(alertaCame(v))
  })
  it('uma marcação antiga sem borda óssea não atribui Sharp ou extrusão ao fim do teto', () => {
    const p = { ...ap.inicial }
    delete p.ossoD
    const v = medidas(p)
    expect(v[0]).not.toBe('—')
    expect(v.slice(2, 4)).toEqual(['—', '—'])
  })
  it('sem círculo válido, não há alerta', () => {
    expect(alertaCame(NaN)).toBe(false)
    const [a] = dunn.medidas({ ...dunn.inicial, c1: dunn.inicial.c3 }, 1, false, {})
    expect(a.val).toBe('—')
    expect(a.atencao).toBe(false)
  })
})
