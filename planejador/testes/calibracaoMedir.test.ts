/**
 * Limiares calibrados do Medir sozinho (nucleo/motor/calibracao.ts): onde a avaliação deixou afrouxar o "alta" e onde
 * ficam os limiares gerais.
 */
import { describe, expect, it } from 'vitest'
import { limiaresMedir, nivelCom, LIMIARES_GERAIS } from '../../src/planejador/nucleo/motor/calibracao'
import { LIMIAR_ALTA, LIMIAR_MEDIA } from '../../src/planejador/nucleo/motor/contrato'

describe('calibração do Medir sozinho', () => {
  it('pelve com a rede: 0,62 (cabeça e eixo confirmados) é "alta"; sem a rede, continua "moderada"', () => {
    expect(nivelCom(0.62, limiaresMedir('transtrocanterica', { rede: true }))).toBe('alta')
    expect(nivelCom(0.62, limiaresMedir('colo-femur#1', { rede: true }))).toBe('alta')
    expect(nivelCom(0.62, limiaresMedir('transtrocanterica', { rede: false }))).toBe('moderada')
    expect(nivelCom(0.40, limiaresMedir('transtrocanterica', { rede: true }))).toBe('baixa')
  })
  it('hálux: alta a partir de 0,55', () => {
    expect(nivelCom(0.56, limiaresMedir('pe', { halux: true }))).toBe('alta')
    expect(nivelCom(0.5, limiaresMedir('pe', { halux: true }))).toBe('moderada')
  })
  it('as outras ferramentas ficam nos limiares gerais', () => {
    expect(limiaresMedir('olecrano', { rede: true })).toEqual(LIMIARES_GERAIS)
    expect(LIMIARES_GERAIS).toEqual({ alta: LIMIAR_ALTA, media: LIMIAR_MEDIA })
    expect(nivelCom(0.62, limiaresMedir('cotovelo'))).toBe('moderada')
  })
})
