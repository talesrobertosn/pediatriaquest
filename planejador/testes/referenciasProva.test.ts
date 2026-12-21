import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CartaoLadoSao } from '../../src/planejador/v2/contralateral/OutroLado'
import { ResultadoProva, resumoProva } from '../../src/planejador/v2/ensino/Prova'
import { diferencasMedidas } from '../../src/planejador/v2/ensino/porMarco'
import { SEM_REFERENCIA } from '../../src/planejador/v2/laudo/referencias'

describe('Referências do lado são e da prova', () => {
  it('não usa os limites de validação como normalidade contralateral', () => {
    const exibir = (larguras?: number[]) => renderToStaticMarkup(createElement(CartaoLadoSao, { nome: 'Lado são', valor: '24', larguras }))
    expect(exibir()).toContain(SEM_REFERENCIA)
    expect(exibir()).not.toContain('catálogo')
    expect(exibir([21.5])).toContain('21,5 mm + 2 mm')
    expect(exibir([21.5])).toContain('Regra do modelo, sem fonte')
    expect(exibir([21.5])).toContain(SEM_REFERENCIA)
  })
  it('identifica a distância ao gabarito e o limite de treino sem faixa clínica', () => {
    const distancias = [{ marco: 'a', dist: 2 }]
    expect(resumoProva('gabarito', 0, 1, distancias, 3)).toContain('3 mm · critério do app · ' + SEM_REFERENCIA)
    const html = renderToStaticMarkup(createElement(ResultadoProva, { chave: 'joelho', nomeDe: k => k, distancias, difs: [], escalaExemplo: true, limite: 3 }))
    expect(html).toContain('escala de exemplo')
    expect(html).toContain('critério do app &lt; 3 mm · ' + SEM_REFERENCIA)
  })
  it('preserva a faixa do ângulo interno de joelho e não a atribui à diferença', () => {
    const medida = { rot: 'Eixo do membro', un: '°', faixa: 'hka-interno' }
    const difs = diferencasMedidas([{ ...medida, val: '178,5' }], [{ ...medida, val: '179,5' }])
    const html = renderToStaticMarkup(createElement(ResultadoProva, { chave: 'joelho', nomeDe: k => k, distancias: [], difs, escalaExemplo: false }))
    expect(html).toMatch(/diferença [−-]1,0° <small>\(referência: sem fonte cadastrada\)/)
    expect(html).toContain('179 a 180°')
    expect(html).toContain('Tachdjian, p. 852')
  })
})
