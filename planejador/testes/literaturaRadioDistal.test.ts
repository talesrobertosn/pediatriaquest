import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { vec } from '../../src/planejador/nucleo/geometria'
import { degrauEGapRadioDistal } from '../../src/planejador/nucleo/radioDistal'
import { lerCartoes, medidasEmTexto } from '../../src/planejador/v2/laudo/Laudo'
import { avaliarLaudo } from '../../src/planejador/v2/laudo/avaliar'
import { carregarLaudos, LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { SEM_REFERENCIA } from '../../src/planejador/v2/laudo/referencias'
import { textoProntuario } from '../../src/planejador/v2/laudo/prontuario'
import { linhasReferencia } from '../../src/planejador/v2/linhasReferencia'
import { Cartoes } from '../../src/planejador/v2/Tela'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { ConfiabilidadeRD } from '../../src/planejador/v2/fraturas/ConfiabilidadeRD'
import { dadosDiscussaoRD } from '../../src/planejador/v2/fraturas/medidasParciaisRD'
import { CRITERIOS_RADIO_DISTAL } from '../../src/planejador/v2/laudo/criterios'

describe('Rádio distal conforme Watson, figura 1c', () => {
  const eixo = { prox: vec(0, 0), dist: vec(0, 100) }
  const a = vec(0, 0), b = vec(3, 4)
  it('mede o degrau no eixo e o afastamento na perpendicular, mesmo invertendo os lados ou girando a imagem', () => {
    for (const medida of [
      degrauEGapRadioDistal(eixo, a, b, 0.5),
      degrauEGapRadioDistal(eixo, vec(-3, 4), a, 0.5),
      degrauEGapRadioDistal({ ...eixo, dist: vec(-100, 0) }, a, vec(-4, 3), 0.5),
    ]) expect(medida).toEqual({ degrauPx: 4, gapPx: 3, degrauMm: 2, gapMm: 1.5 })
  })
  it('não dá milímetros sem escala válida ou eixo definido', () => {
    for (const escala of [0, NaN, Infinity, -1]) expect(degrauEGapRadioDistal(eixo, a, b, escala).gapMm).toBeNaN()
    expect(degrauEGapRadioDistal({ prox: a, dist: a }, a, b, 1).degrauMm).toBeNaN()
  })
  it('a inclinação entre estiloide e canto ulnar não altera cartão nem discussão', () => {
    const cfg = CFG['radio-distal']
    const p = { ...cfg.inicial, cantoUlnar: a, estiloide: b, eixoA: eixo.prox, eixoB: eixo.dist, degA: a, degB: b }
    const d = cfg.medidas(p, 0.5, true, {}).find(m => m.rot === 'Degrau articular')
    expect(Number(d?.val.replace(',', '.'))).toBe(2)
    expect(d?.nota).not.toContain('1,5')
    const gap = cfg.medidas(p, 0.5, true, {}).find(m => m.ajuda?.id === '2.6-gap-articular')
    expect(gap).toMatchObject({ rot: 'Afastamento articular', val: '1,5', un: 'mm' })
    expect(gap?.nota).toContain('Watson')
    const s = new Set(['calA', 'calB', 'eixoA', 'eixoB', 'degA', 'degB'])
    const discutir = () => dadosDiscussaoRD(p, 'ap', s, 0.5, 'ap', false).medidas
    expect(discutir()).toMatchObject({ degrauArticularMm: 2, deslocamentoArticularMm: 1.5 })
    s.delete('eixoB')
    expect(discutir().degrauArticularMm).toBeUndefined()
  })
  it('mantém o afastamento como medida independente, sem aplicar uma faixa de tratamento ao raio X em PA', async () => {
    const chave = 'radio-distal'
    await carregarLaudos(chave)
    const cfg = CFG[chave]
    const itens = cfg.medidas({ ...cfg.inicial, eixoA: eixo.prox, eixoB: eixo.dist, degA: a, degB: b }, 0.5, true, {})
      .filter(m => m.ajuda?.id === '2.6-gap-articular')
    const r = avaliarLaudo(LAUDOS[chave], lerCartoes(itens))
    expect(r.linhas[0].status).toBe('sem-referencia')
    for (const saida of [
      renderToStaticMarkup(createElement(Cartoes, { chave, itens })),
      medidasEmTexto(chave, itens).join(' '),
      linhasReferencia(chave, itens).join(' '),
      ...[false, true].map(completo => textoProntuario(r, { data: new Date(), completo })),
    ]) {
      expect(saida).toContain('Afastamento articular')
      expect(saida).toContain('1,5')
      expect(saida).toContain(SEM_REFERENCIA)
    }
  })
  it('exibe margem de erro e fonte sem transformá-las em limites de tratamento', () => {
    const html = renderToStaticMarkup(createElement(ConfiabilidadeRD))
    for (const texto of ['conferir', '±1,06 mm', '±1,94 mm', 'PMC4957423', '12 a 30°', '8 a 18 mm', '0 a 28°']) expect(html).toContain(texto)
    expect(CRITERIOS_RADIO_DISTAL.criterios.map(c => c.limite)).toEqual([10, 2, 2, 3])
  })
})
