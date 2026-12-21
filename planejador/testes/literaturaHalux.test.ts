import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CFG_PE } from '../../src/planejador/v2/fraturas/pe'
import { LiteraturaHalux } from '../../src/planejador/v2/fraturas/LiteraturaHalux'
import { avaliarLinha, avaliarLaudo } from '../../src/planejador/v2/laudo/avaliar'
import { criteriosDoHalux } from '../../src/planejador/v2/laudo/criteriosHalux'
import type { DadosLaudo } from '../../src/planejador/v2/laudo/tipos'
import halux from '../../docs/planejador/conteudo/laudo/pe-halux.json'
import { FRASES_TUTORIAL } from '../../src/planejador/v2/tutorial/frases'

const d = halux as DadosLaudo
const medida = (id: string, val: string) => ({ id, rot: id.toUpperCase(), val, un: '°', ajuda: { id } })
const grau = (h: string, i: string) => avaliarLaudo(d, [medida('hva', h), medida('ima', i)]).classificacoes.find(c => c.def.id === 'coughlin')

describe('Hálux com carga', () => {
  it.each([
    ['dmaa', '6', 'normal'], ['dmaa', '6,1', 'limitrofe'], ['dmaa', '10', 'limitrofe'], ['dmaa', '10,1', 'alterado'],
    ['hvia', '10', 'normal'], ['im45', '9', 'normal'], ['hva', '15', 'alterado'], ['ima', '9', 'alterado'],
    ['hva', '−2', 'sem-referencia'],
  ])('%s de %s° corresponde a %s', (id, val, esperado) => {
    expect(avaliarLinha(medida(id, val), d.medidas[id]).statusFaixa).toBe(esperado)
  })
  it('mantém os cortes de Coughlin e sinaliza divergências', () => {
    expect(grau('19,9', '11,9')?.sugerida).toBe('leve')
    expect(grau('20', '12')?.sugerida).toBe('moderado')
    expect(grau('40', '16')?.sugerida).toBe('grave')
    expect(grau('20', '16')?.discordante).toBe(true)
    expect(grau('20', '—')?.sugerida).toBeNull()
    expect(grau('−1', '9')?.sugerida).toBeNull()
  })
  it('separa a faixa técnica do chevron da classificação e exige medidas válidas', () => {
    const criterio = (h: string, i: string) => criteriosDoHalux([medida('hva', h), medida('ima', i)])
    expect(criterio('39,9', '14,9')?.tendencia).toBe('dentro')
    expect(criterio('40', '15')?.fora).toHaveLength(2)
    expect(criterio('21', '—')).toBeNull()
    expect(criterio('12', '6')).toBeNull()
    expect(criterio('30', '−2')).toBeNull()
  })
  it('usa o valor exibido no cartão e mantém o sinal no pé espelhado', () => {
    const c = CFG_PE.pe
    const p = { ...c.inicial, m1A: { x: 0, y: 100 }, m1B: { x: 0, y: 0 }, m2B: { x: 80, y: 0 },
      f1A: { x: 0, y: -10 }, f1B: { x: Math.tan(14.99 * Math.PI / 180) * 100, y: -110 } }
    const espelho = Object.fromEntries(Object.entries(p).map(([id, v]) => [id, { x: -v.x, y: v.y }]))
    for (const pontos of [p, espelho]) {
      const hva = c.medidas(pontos, 1, false, {}).find(m => m.ajuda?.id === 'hva')
      expect(hva).toMatchObject({ val: '15,0', atencao: true })
    }
  })
  it('requer referências laterais confirmadas, tutorial por ponto e citações', () => {
    const c = CFG_PE.pe
    for (const k of Object.keys(c.inicial).filter(k => !k.startsWith('cal'))) expect(FRASES_TUTORIAL['pe.' + k]).toBeTruthy()
    for (const id of ['hva', 'ima', 'dmaa', 'hvia']) expect(c.parciais?.[id]).toContain('m2B')
    const html = renderToStaticMarkup(createElement(LiteraturaHalux))
    expect(html).toContain('com carga')
    expect(html).toContain('PMC3830090')
    expect(html).toContain('0,38')
  })
})
