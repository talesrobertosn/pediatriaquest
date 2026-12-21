import { expect, it } from 'vitest'
import { vec } from '../../src/planejador/nucleo/geometria'
import { fiosNoFoco } from '../../src/planejador/nucleo/supracondiliana'
import { CFG_R12B } from '../../src/planejador/v2/fraturas/r12b'
import { resumoPennock } from '../../src/planejador/v2/laudo/criterios'
import { fraseDoPonto } from '../../src/planejador/v2/tutorial/frases'

it('não trata uma linha no terço anterior como diagnóstico sem a idade', () => {
  const cfg = CFG_R12B.supracondiliana
  const p = { ...cfg.inicial, corA: vec(5, 20), corB: vec(5, 15), post: vec(-15, 15), cap1: vec(-10, 0), cap2: vec(0, 10), cap3: vec(10, 0) }
  const m = cfg.medidas(p, 1, true, {})[0]
  expect(m.val).toBe('Terço anterior')
  expect(m.atencao).toBeFalsy()
  expect(m.mais).toContain('4 anos')
  expect(cfg.medidas({ ...p, corA: vec(15, 20), corB: vec(15, 15) }, 1, true, {})[0].atencao).toBe(true)
})

it('distingue os ângulos de Baumann complementares e a tolerância do estudo', () => {
  const cfg = CFG_R12B['supracondiliana:ap']
  const m = cfg.medidas(cfg.inicial, 1, true, {})[0]
  expect(m.nota).toContain('perpendicular')
  expect(m.mais).toContain('7°')
  expect(fraseDoPonto(cfg.rota, 'fiseB')).toContain('fise')
})

it('aplica as duas alternativas de Pennock sem usar escala ilustrativa ou largura ausente', () => {
  const a = vec(0, 0), b = vec(30, 0)
  const fios = [5, 15].map(x => ({ entrada: vec(x, -10), ponta: vec(x, 10) }))
  const medidas = fiosNoFoco(a, b, a, b, fios, 1)
  expect(resumoPennock(medidas.pennock, true)).toContain('fração')
  expect(resumoPennock({ porMm: true, porFracao: false }, false)).toContain('escala real')
  expect(resumoPennock({ porMm: true, porFracao: false }, true)).toContain('milímetros')
  const faltam = fiosNoFoco(a, b, a, a, fios, NaN).pennock
  expect(faltam).toEqual({ porMm: null, porFracao: null })
  expect(resumoPennock(faltam, true)).toContain('Confira')
})
