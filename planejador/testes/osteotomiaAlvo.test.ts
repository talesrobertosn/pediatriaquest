import { expect, it } from 'vitest'
import { CASOS, sugerirCortes } from '../../src/planejador/modulos/casoPanoramica'
import { miniaci, pontoNoPlanalto } from '../../src/planejador/nucleo/osteotomia'
import { focoJoelho, focoMedida } from '../../src/planejador/v2/joelho/comum'
import { avisarCorrecao, descreverCunha, FUJISAWA } from '../../src/planejador/v2/joelho/planejamentoTibial'

const m = CASOS[0].lados.D!
const { entrada, dobradica } = sugerirCortes(m, 'tibia')

it('usa o tipo de cunha do núcleo e o lado marcado em vez de presumir abertura medial', () => {
  expect(FUJISAWA).toBe(62.5)
  const alvo = pontoNoPlanalto(m.planaltoMedial, m.planaltoLateral, FUJISAWA / 100)
  const { sentido, anguloGraus } = miniaci(m.quadril, m.tornozelo, dobradica, alvo)
  const giro = sentido * anguloGraus
  expect(descreverCunha(m, entrada, dobradica, giro)).toBe('Cunha de abertura na borda medial')
  expect(descreverCunha(m, entrada, dobradica, -giro)).toBe('Cunha de fechamento na borda medial')
  expect(descreverCunha({ ...m, planaltoMedial: m.planaltoLateral, planaltoLateral: m.planaltoMedial }, entrada, dobradica, giro)).toContain('lateral')
  expect(descreverCunha(m, entrada, dobradica, 0)).toBe('Cunha neutra')
  expect(descreverCunha(m, entrada, entrada, giro)).toContain('indeterminado')
})

it('só mostra o alerta do modelo acima do limiar angular da especificação', () => {
  expect(avisarCorrecao(15)).toBe(false)
  expect(avisarCorrecao(15.1)).toBe(true)
  expect(avisarCorrecao(-16)).toBe(true)
  expect(avisarCorrecao(NaN)).toBe(false)
})

it('enquadra o joelho e o par ativo em cada eixo sem abrir a perna inteira', () => {
  const joelho = focoJoelho(m)
  for (const p of [m.quadril, m.tornozelo]) {
    const r = focoMedida(m, [m.joelhoFemur, p])
    expect(r.h).toBeLessThan(CASOS[0].altura)
    expect(r.y).toBeLessThan(Math.min(p.y, m.joelhoFemur.y))
    expect(r.y + r.h).toBeGreaterThan(Math.max(p.y, m.joelhoTibia.y))
    expect(r.w).toBeGreaterThanOrEqual(joelho.w)
  }
  expect(focoMedida(m, [m.planaltoMedial, m.planaltoLateral])).toEqual(joelho)
  const degenerado = focoJoelho({ ...m, condiloMedial: m.planaltoMedial, condiloLateral: m.planaltoMedial, planaltoLateral: m.planaltoMedial })
  expect(degenerado.w).toBeGreaterThan(0)
})
