import { expect, it } from 'vitest'
import { indiceAcromial } from '../../src/planejador/nucleo/ombro'
import { vec } from '../../src/planejador/nucleo/geometria'
import { avaliarOmbro } from '../../src/planejador/v2/laudo/criteriosOmbro'
import { CFG_R14 } from '../../src/planejador/v2/fraturas/r14'
import { FRASES_TUTORIAL } from '../../src/planejador/v2/tutorial/frases'

it('exige referências laterais do mesmo lado da glenoide e aceita espelhamento', () => {
  const gl = { sup: vec(50, 0), inf: vec(50, 10) }
  expect(indiceAcromial(gl, vec(55, 0), vec(60, 5))).toBe(0.5)
  expect(indiceAcromial(gl, vec(45, 0), vec(40, 5))).toBe(0.5)
  expect(indiceAcromial(gl, vec(55, 0), vec(40, 5))).toBeNaN()
  expect(indiceAcromial(gl, vec(50, 0), vec(40, 5))).toBeNaN()
})
it('distingue associações de Moor e intervalo com escala confirmada', () => {
  for (const csa of [30, 35]) expect(avaliarOmbro(csa, 7, true).map(c => c.fora)).toEqual([false, false, false])
  expect(avaliarOmbro(28, 5, false).map(c => c.fora)).toEqual([true, false, undefined])
  expect(avaliarOmbro(39, 5, true).map(c => c.fora)).toEqual([false, true, true])
})
it('guia cada marco, não atribui Hamada e recusa intervalo invertido', () => {
  const c = CFG_R14.ombro
  for (const m of c.etapas.slice(1).flatMap(e => e.marcos)) expect(FRASES_TUTORIAL['ombro.' + m]).toBeTruthy()
  const intervalo = (medido: boolean, topo = c.inicial.topo) => c.medidas({ ...c.inicial, topo }, 0.05, medido, {})[2]
  expect(intervalo(true).atencao).toBe(true)
  expect(intervalo(false).atencao).toBe(false)
  expect(intervalo(false).mais).not.toContain('compatível')
  expect(intervalo(true, vec(100, 0)).val).toBe('—')
})
