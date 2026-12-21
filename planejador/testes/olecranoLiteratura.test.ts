import { it, expect } from 'vitest'
import { vec } from '../../src/planejador/nucleo/geometria'
import { fracaoIncisura } from '../../src/planejador/nucleo/olecrano'
import { CFG_R12B } from '../../src/planejador/v2/fraturas/r12b'

const cfg = CFG_R12B.olecrano
it('não presume estabilidade ou ausência de cominuição antes da resposta', () => {
  const respostas = (o: Record<string, number>) => cfg.medidas(cfg.inicial, 1, true, o).slice(-2).map(m => m.val)
  expect(respostas(cfg.opcoes ?? {})).toEqual(['A conferir', 'A conferir'])
  expect(respostas({ com: 1, inst: 0 })).toEqual(['Sim', 'Estável'])
})

it('oculta porcentagens fora do arco e rejeita contorno que volta para trás', () => {
  const inc1 = vec(5, 0), inc2 = vec(3, 4), inc3 = vec(-3, 4), inc4 = vec(-5, 0)
  const p = { ...cfg.inicial, inc1, inc2, inc3, inc4, bDist: vec(3, -4) }
  expect(cfg.medidas(p, 1, true, {})[1].val).toBe('—')
  expect(fracaoIncisura([inc1, inc3, inc2, inc4], inc3)).toBeNull()
  expect(fracaoIncisura([inc1, inc2, inc3, inc4], vec(0, 0))).toBeNull()
  expect(cfg.medidas(cfg.inicial, 1, true, {})[1].val).not.toBe('—')
})
