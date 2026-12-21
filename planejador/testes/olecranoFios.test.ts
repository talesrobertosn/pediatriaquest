import { describe, expect, it } from 'vitest'
import { CFG_R12B, fiosNaIncisura } from '../../src/planejador/v2/fraturas/r12b'
import { vec } from '../../src/planejador/nucleo/geometria'

describe('olécrano: fios da banda de tensão do caso pronto', () => {
  const c = CFG_R12B.olecrano
  const p = { ...c.inicial, ...c.implante!.inicial }
  it('os dois fios ficam fora do círculo da incisura (posteriores a ela, como no pós real)', () => {
    expect(fiosNaIncisura(p)).toEqual([])
  })
  it('um fio que atravessa a incisura gera o alerta', () => {
    expect(fiosNaIncisura({ ...p, f1E: vec(175, 868), f1P: vec(760, 1060) })).toEqual([1])
  })
})
