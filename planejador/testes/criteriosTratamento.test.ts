import { beforeAll, describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { avaliarLaudo } from '../../src/planejador/v2/laudo/avaliar'
import { Laudo } from '../../src/planejador/v2/laudo/Laudo'
import { carregarLaudos, LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { criteriosTratamento } from '../../src/planejador/v2/laudo/avaliarCriterios'
import { ReferenciasTratamento } from '../../src/planejador/v2/laudo/ReferenciasTratamento'
import { ROTAS } from '../../src/planejador/v2/areas'

beforeAll(async () => {
  await Promise.all(Object.keys(ROTAS).map(carregarLaudos))
})

function medida(id: string, val: string, un = 'mm') { return { id, val, un, rot: id } }
const r = (f: string, id: string, val: string, un = 'mm') => avaliarLaudo(LAUDOS[f], [medida(id, val, un)])
describe('Critérios com referência por página', () => {
  it.each([
    ['clavicula', '2.4-desvio-larguras', 'larguras', '1', '1,1'],
    ['supracondiliana-infantil', '2.1-baumann', '°', '26', '26,1'],
  ])('%s, %s mantém o limite aberto ou fechado da fonte', (f, id, unidade, dentro, fora) => {
    const c = criteriosTratamento(r(f, id, dentro, unidade), {})[0]
    expect(c.estado).toBe('dentro')
    expect(c.fontes.every(x => x.pagLivro || x.pagPdf)).toBe(true)
    expect(criteriosTratamento(r(f, id, fora, unidade), {})[0].estado).toBe('fora')
  })
  it.each([
    ['colo-do-femur', '2.4-tilt-posterior', '°', '21'],
    ['colo-do-femur', '2.3-pauwels', '°', '30'],
    ['umero-proximal', '2.2-angulacao-neer', '°', '45'],
    ['clavicula', '2.1-encurtamento-hill', 'mm', '25'],
    ['clavicula', '2.3-encurtamento-lazarides', 'mm', '25'],
    ['escafoide', '2.2-desvio-foco', 'mm', '2'],
  ])('%s mantém %s como contexto, sem transpor limiares entre técnicas', (f, id, un, valor) => {
    const c = criteriosTratamento(r(f, id, valor, un), {})[0]
    expect(c.estado).toBe('contexto')
    expect(c.fontes.every(x => x.pagLivro || x.pagPdf)).toBe(true)
  })
  it('não usa desnível ou transbordamento lateral como degrau ou alargamento condilar', () => {
    const a = avaliarLaudo(LAUDOS['planalto-tibial'], [medida('2.2-degrau-gap', '8'), medida('2.4-alargamento-planalto', '12')])
    expect(criteriosTratamento(a, {})).toEqual([])
  })
  it('a mortalha requer o espaço superior e a incidência. Estresse tem outra referência', () => {
    const medial = medida('2.1-espaco-medial', '4,5')
    const avaliar = (sup?: string, incidencia?: string) => criteriosTratamento(aval(sup), incidencia ? { incidencia } : {})[0].estado
    const aval = (sup?: string) => avaliarLaudo(LAUDOS.tornozelo, [medial, ...(sup ? [medida('2.2-espaco-superior', sup)] : [])])
    expect(avaliar()).toBe('pendente')
    expect(avaliar(undefined, 'mortalha')).toBe('pendente')
    expect(avaliar('2,5', 'mortalha')).toBe('dentro')
    expect(avaliar('2,4', 'mortalha')).toBe('fora')
    expect(avaliar(undefined, 'estresse')).toBe('fora')
    expect(avaliar('3', 'AP')).toBe('pendente')
    expect(avaliar('≈3', 'mortalha')).toBe('pendente')
    expect(avaliar('2 · 3', 'mortalha')).toBe('pendente')
    const semUnidade = avaliarLaudo(LAUDOS.tornozelo, [medial, medida('2.2-espaco-superior', '3', '°')])
    expect(criteriosTratamento(semUnidade, { incidencia: 'mortalha' })[0].estado).toBe('pendente')
  })
  it('não interpreta milímetros de exemplo, outra unidade, falta de página ou pós-operatório', () => {
    const d = LAUDOS.escafoide, m = [medida('2.2-desvio-foco', '2')]
    expect(criteriosTratamento(avaliarLaudo(d, m, { escalaExemplo: true }), {})[0].estado).toBe('pendente')
    expect(criteriosTratamento(avaliarLaudo(d, m, { posOp: true }), {})).toEqual([])
    expect(criteriosTratamento(avaliarLaudo({ ...d, fontes: {} }, m), {})).toEqual([])
    expect(criteriosTratamento(r('escafoide', m[0].id, '2', '°'), {})).toEqual([])
  })
  it('distingue a tíbia do fêmur e deixa a zona de divergência explícita', () => {
    const a = avaliarLaudo(LAUDOS['diafises-haste'], [medida('2.4-desvio-angular', '5', '°'), medida('2.5-encurtamento', '11')])
    expect(criteriosTratamento(a, {})).toEqual([])
    expect(criteriosTratamento(a, { osso: 'tíbia' })[1].estado).toBe('pendente')
    expect(criteriosTratamento(a, { osso: 'tíbia' }, { encurtamento: 11, sagital: 7, rotacao: 11 }).map(c => c.estado)).toEqual(['fora', 'conferir', 'conferir', 'fora'])
    expect(criteriosTratamento(a, { osso: 'fêmur' }, { rotacao: 15 })[2].estado).toBe('conferir')
    expect(criteriosTratamento(a, { osso: 'fêmur' }, { rotacao: 11 }).map(c => c.estado)).toEqual(['dentro', 'pendente', 'dentro'])
  })
  it('não usa a classificação visual sem confirmação e não inventa o corte de espessura', () => {
    const a = r('transtrocanterica', '2.5-lwt', '20')
    const c = criteriosTratamento(a, {})
    expect(c.map(x => x.estado)).toEqual(['contexto', 'pendente'])
    expect(c[0].referencia).not.toContain('20,5')
    const ole = criteriosTratamento(r('olecrano', '2.2-fracao-incisura', '88', '%'), {})
    expect(ole[0].estado).toBe('contexto')
    expect(ole[1].titulo).toContain('Mayo')
  })
  it('separa relação com o capítulo de interpretação por idade', () => {
    const avaliar = (valor: string) => criteriosTratamento(r('supracondiliana-infantil', '2.4-linha-umeral-anterior', valor, ''), {})[0].estado
    expect(avaliar('Terço anterior')).toBe('dentro')
    expect(avaliar('Atrás do capítulo')).toBe('fora')
    expect(avaliar('—')).toBe('pendente')
  })
  it('uma fonte sem página impede a comparação mesmo quando há outra fonte com página', () => {
    const d = LAUDOS.tornozelo
    const id = 'rwa10-65-3310'
    const fontes = { ...d.fontes, [id]: { ...d.fontes[id], pagLivro: null, pagPdf: null } }
    const result = avaliarLaudo({ ...d, fontes }, [medida('2.1-espaco-medial', '6')])
    expect(criteriosTratamento(result, { incidencia: 'estresse' }).some(c => c.titulo === '2.1-espaco-medial')).toBe(false)
  })
  it('mostra as páginas do livro e do PDF junto do resultado, com o aviso de conferência', () => {
    const html = renderToStaticMarkup(createElement(ReferenciasTratamento, { resultado: r('tornozelo', '2.1-espaco-medial', '4,1'), contexto: { incidencia: 'estresse' } }))
    expect(html).toContain('p. 2572')
    expect(html).toContain('p. 3310 do PDF')
    expect(html).toContain('Campbell')
    expect(html).toContain('fora')
    expect(html).toContain('conferir')
    const livro = renderToStaticMarkup(createElement(ReferenciasTratamento, { resultado: r('escafoide', '2.2-desvio-foco', '2'), contexto: {} }))
    expect(livro).toContain('p. 593')
  })
  it('mostra os cartões antes dos critérios apenas em Só medir', () => {
    const cartoes = [{ rot: 'Espaço claro medial', val: '4,1', un: 'mm', ajuda: { id: '2.1-espaco-medial' } }]
    const laudo = (exibirReferencias: boolean) => renderToStaticMarkup(createElement(Laudo, { chave: 'tornozelo', cartoes, exibirReferencias }))
    const html = laudo(true)
    expect(html).toContain('l-med-ref')
    expect(html).toContain('l-referencias-tratamento')
    expect(html.indexOf('l-med-ref')).toBeLessThan(html.indexOf('l-referencias-tratamento'))
    expect(laudo(false)).not.toContain('l-referencias-tratamento')
  })
})
