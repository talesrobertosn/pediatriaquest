import { describe, expect, it } from 'vitest'
import { INICIAL_RD, medirRadioDistal } from '../../src/planejador/modulos/ModuloRadioDistal'
import { inclinacaoRadial, tiltVolar } from '../../src/planejador/nucleo/radioDistal'

/**
 * O caso "Colles" do exemplo (perfil do punho esquerdo: dorsal à esquerda, volar à direita) lido pelas funções do
 * núcleo do PC, como a v2 faz. A borda volar fica mais distal que a dorsal: na convenção do núcleo (positivo = borda
 * dorsal mais distal, o normal) o tilt sai NEGATIVO, ou seja, tilt dorsal, coerente com a fratura de Colles.
 */
describe('rádio distal da v2 pelo núcleo do PC: caso Colles do exemplo', () => {
  const p = INICIAL_RD
  it('tilt volar negativo (tilt dorsal de cerca de 9°), o mesmo ângulo do módulo antigo', () => {
    const t = tiltVolar({ prox: p.eixoLA, dist: p.eixoLB }, p.bordaVolar, p.bordaDorsal)
    expect(t).toBeLessThan(-8); expect(t).toBeGreaterThan(-11)
    const antigo = medirRadioDistal(p, 25)
    expect(antigo.bordaMaisDistal).toBe('volar')
    expect(Math.abs(t)).toBeCloseTo(antigo.inclinacaoPerfilGraus, 1)
  })
  it('inclinação radial positiva (estiloide mais distal que o canto ulnar)', () => {
    expect(inclinacaoRadial({ prox: p.eixoA, dist: p.eixoB }, p.cantoUlnar, p.estiloide)).toBeGreaterThan(0)
  })
})
