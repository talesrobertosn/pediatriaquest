import { expect, it } from 'vitest'
import { desvioEmLarguras, encurtamentoLazarides } from '../../src/planejador/nucleo/clavicula'
import { vec } from '../../src/planejador/nucleo/geometria'
import { avaliarClavicula } from '../../src/planejador/v2/laudo/criteriosClavicula'
import { CFG_R12B } from '../../src/planejador/v2/fraturas/r12b'
import { FRASES_TUTORIAL } from '../../src/planejador/v2/tutorial/frases'

it('mede altura perpendicular inclusive com clique oblíquo e escala inválida', () => {
  const medir = (h: number) => desvioEmLarguras(vec(0, 0), vec(5, 0), vec(10, 5), vec(5, 0), vec(8, h), -1)
  expect(medir(4)).toEqual({ larguras: 1.25, translacaoPx: 5, translacaoMm: NaN })
  expect(medir(0).larguras).toBeNaN()
  expect(encurtamentoLazarides(vec(0, 0), vec(0, 0), vec(4, 1), vec(3, 1), 1).mm).toBeNaN()
})
it('usa os limites estritos da seção operatória e do algoritmo, sem comparar escala fictícia', () => {
  expect(avaliarClavicula(20, 1, true).map(c => c.fora)).toEqual([false, false])
  expect(avaliarClavicula(21, 1.2, true).map(c => c.fora)).toEqual([true, true])
  expect(avaliarClavicula(21, 1.2, false).map(c => c.fora)).toEqual([undefined, true])
})
it('guia cada marco anatômico nas duas projeções e mostra o erro de leitura', () => {
  for (const chave of ['clavicula', 'clavicula:panoramica']) {
    const c = CFG_R12B[chave]
    for (const m of c.etapas.slice(1).flatMap(e => e.marcos)) expect(FRASES_TUTORIAL['clavicula.' + m]).toBeTruthy()
    const [medida] = c.medidas(c.inicial, 1, false, {})
    expect(medida.mais).toContain('erro padrão')
    expect(medida.atencao).toBeFalsy()
  }
})
