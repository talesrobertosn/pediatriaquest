import { carregarLaudos } from '../../src/planejador/v2/laudo/dados'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Cartoes } from '../../src/planejador/v2/Tela'
import { CFG_R12B } from '../../src/planejador/v2/fraturas/r12b'
import { CFG_QUADRIL_INFANTIL } from '../../src/planejador/v2/fraturas/quadrilInfantil'

describe('Régua dos cartões de marcação', () => {
  for (const c of [CFG_R12B.calcaneo, CFG_QUADRIL_INFANTIL['quadril-infantil']]) {
    it(c.rota + ' mostra fonte e referência com o idioma do cartão', async () => {
      await carregarLaudos(c.rota)
      const itens = c.medidas(c.inicial, 1, true, { idadeIA: 3 })
      const html = renderToStaticMarkup(createElement(Cartoes, { itens }))
      if (c.rota === 'calcaneo') expect(html).toContain('v-faixa-trilho')
      else {
        expect(html).toContain('Tachdjian')
        expect(html).toContain('Confira idade, sexo, lado e população')
        expect(html).not.toContain('v-faixa-trilho')
      }
      expect(html).toContain('Fonte')
      expect(html).toContain(c.rota === 'calcaneo' ? '25 a 40°' : '20,0°')
    })
  }
  it('o HKA interno recebe a régua e o estado por escrito', () => {
    const html = renderToStaticMarkup(createElement(Cartoes, { itens: [{ rot: 'Eixo do membro', val: '160,6°', faixa: 'hka-interno' }] }))
    expect(html).toContain('179 a 180°')
    expect(html).toContain('alterado')
  })
  it('não avalia a discrepância em escala de exemplo', () => {
    const html = renderToStaticMarkup(createElement(Cartoes, { escalaExemplo: true, itens: [{ rot: 'Discrepância', val: '25', un: 'mm', faixa: 'atq-discrepancia', atencao: true }] }))
    expect(html).toContain('Calibre')
    expect(html).not.toContain('alterado')
  })
  it('o campo opcional do calcâneo traz a unidade uma única vez', () => {
    const html = renderToStaticMarkup(CFG_R12B.calcaneo.controlesMarcar!({}, () => {}, true))
    expect(html).toContain('opcional')
    expect(html).not.toContain('placeholder="mm"')
    expect(html).not.toContain('placeholder="°"')
  })
})
