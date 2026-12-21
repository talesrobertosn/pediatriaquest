import { describe, expect, it } from 'vitest'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { dadosDiscussaoRD, medidasParciaisRD } from '../../src/planejador/v2/fraturas/medidasParciaisRD'
import { tiltVolar } from '../../src/planejador/nucleo/radioDistal'
import type { Incidencia } from '../../src/planejador/v2/catalogo/entrega'

const cfg = CFG['radio-distal'], p = cfg.inicial
const todos = new Set(Object.keys(p)), itens = cfg.medidas(p, 0.1, true, {})
const mostrar = (inc: Incidencia, postos = todos, escala?: 'ap' | 'perfil') => medidasParciaisRD(itens, inc, postos, escala).map((m) => m.rot)
describe('rádio distal com confirmações parciais', () => {
  it('libera ângulos sem calibração só na vista declarada', () => {
    expect(mostrar('nao-sei')).toEqual([])
    expect(mostrar('ap')).toEqual(['Inclinação radial'])
    expect(mostrar('perfil')).toEqual(['Inclinação no perfil', 'Gota de lágrima'])
  })
  it('separa as duas escalas e exige as duas pontas de calibração', () => {
    expect(mostrar('ap', todos, 'ap')).toEqual(['Inclinação radial', 'Altura radial', 'Variância ulnar', 'Degrau articular', 'Afastamento articular'])
    expect(mostrar('perfil', todos, 'perfil')).toEqual(['Inclinação no perfil', 'Gota de lágrima', 'Distância AP'])
    expect(mostrar('ap-perfil', todos, 'ap')).not.toContain('Distância AP')
    for (const rot of ['Degrau articular', 'Afastamento articular']) {
      expect(mostrar('ap-perfil', todos, 'perfil')).not.toContain(rot)
    }
    expect(mostrar('ap', new Set([...todos].filter((x) => x !== 'calA')), 'ap')).toEqual(['Inclinação radial'])
  })
  it('cada medida depende apenas dos pontos que usa', () => {
    const s = new Set(['eixoA', 'eixoB', 'degA', 'degB', 'calA', 'calB'])
    expect(mostrar('ap', s, 'ap')).toEqual(['Degrau articular', 'Afastamento articular'])
    s.delete('degA')
    expect(mostrar('ap', s, 'ap')).toEqual([])
    expect(mostrar('perfil', new Set(['eixoLA', 'eixoLB', 'bordaVolar', 'bordaDorsal']))).toEqual(['Inclinação no perfil'])
  })
  it('não passa gabarito nem escala de outra vista para a discussão', () => {
    for (const inc of ['ap', 'perfil', 'ap-perfil', 'nao-sei'] as const) {
      const d = dadosDiscussaoRD(p, inc, new Set(), 0.1, 'ap', false)
      expect(d.medidas.tiltDorsalGraus).toBeUndefined()
      expect(d.medidas.degrauArticularMm).toBeUndefined()
      expect(d.calibrada).toBe(false)
    }
    const d = dadosDiscussaoRD(p, 'perfil', todos, 0.1, 'perfil', false)
    expect(d.medidas.tiltDorsalGraus).toBe(-tiltVolar({ prox: p.eixoLA, dist: p.eixoLB }, p.bordaVolar, p.bordaDorsal))
    expect(d.medidas.degrauArticularMm).toBeUndefined()
    const ap = dadosDiscussaoRD(p, 'ap', todos, 0.1, 'ap', false)
    expect(ap.medidas.tiltDorsalGraus).toBeUndefined()
    expect(ap.medidas.degrauArticularMm).toBeGreaterThanOrEqual(0)
  })
})
