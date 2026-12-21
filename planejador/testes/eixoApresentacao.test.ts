import './laudosDeTeste'
import { expect, it } from 'vitest'
import { MARCOS_RX } from '../../src/planejador/modulos/casoJoelhoCurto'
import { direcaoHka, textoHka, valgoAnatomico } from '../../src/planejador/v2/joelho/eixo'
import { LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { lerLinhas } from '../../src/planejador/v2/laudo/avaliar'

it('mostra HKA a partir de 180° e preserva as faixas do desvio', () => {
  expect(textoHka(160.6)).toBe('160,6° (varo de 19,4°)')
  expect(direcaoHka(181.8)).toBe('valgo de 1,8°')
  expect(direcaoHka(180)).toBe('neutro')
  expect(textoHka(NaN)).toBe('—')
  const [l] = lerLinhas(LAUDOS['joelho-eixo'], [{ id: 'hka', rot: 'HKA', val: '−19,4', un: '°' }])
  expect(l).toMatchObject({ val: '160,6', num: -19.4, grau: 'varo', status: 'alterado' })
  expect(l.frase).toContain('varo de 19,4°')
})

it('usa o lado medial e os eixos anatômicos para distinguir os dois sentidos', () => {
  const m = { ...MARCOS_RX, femurDiafiseProximal: { x: 0, y: 0 }, femurDiafiseDistal: { x: 0, y: 1 },
    tibiaDiafiseProximal: { x: 0, y: 2 }, tibiaDiafiseDistal: { x: 1, y: 3 } }
  expect(valgoAnatomico(m, 45)).toBe(-45)
  expect(valgoAnatomico({ ...m, planaltoMedial: m.planaltoLateral, planaltoLateral: m.planaltoMedial }, 45)).toBe(45)
  expect(valgoAnatomico({ ...m, planaltoMedial: m.planaltoLateral }, 45)).toBeNaN()
})
