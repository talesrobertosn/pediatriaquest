import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { CFG_R20 } from '../../src/planejador/v2/fraturas/r20'
import { LiteraturaPeTrauma } from '../../src/planejador/v2/fraturas/LiteraturaPeTrauma'
import { FRASES_TUTORIAL } from '../../src/planejador/v2/tutorial/frases'
import { lerLinhas } from '../../src/planejador/v2/laudo/avaliar'
import type { DadosLaudo } from '../../src/planejador/v2/laudo/tipos'
import dadosDoModulo from '../../docs/planejador/conteudo/laudo/pe-trauma.json'

const chaves = ['pe-trauma', 'pe-trauma:quinto', 'pe-trauma:talus', 'pe-trauma:pilao']
const laudo = dadosDoModulo as DadosLaudo
describe('Trauma do pé e tornozelo', () => {
  it.each(chaves)('%s instrui cada marco e não dispara alertas em milímetros sem escala', chave => {
    const c = CFG_R20[chave]
    for (const id of Object.keys(c.inicial).filter(id => !id.startsWith('cal'))) expect(FRASES_TUTORIAL['pe-trauma.' + id], id).toBeTruthy()
    const itens = c.medidas(c.inicial, 1, false, {})
    const mm = itens.filter(m => m.un?.startsWith('mm'))
    expect(mm.length).toBeGreaterThan(0)
    for (const m of mm) {
      expect(m.atencao).toBe(false)
      expect(m.nota).toContain('Calibre')
    }
    const leitura = lerLinhas(laudo, itens.map(m => ({ id: m.ajuda?.id, rot: String(m.rot), val: m.val, un: m.un })), true)
    for (const l of leitura) {
      expect(l.def, l.rot).toBeTruthy()
      if (l.un.startsWith('mm')) expect(l.aproximado).toBe(true)
    }
  })
  it('não confunde direção com magnitude nem usa o eixo colapsado', () => {
    const c = CFG_R20['pe-trauma']
    const p = { ...c.inicial, m2A: { x: 0, y: 0 }, m2B: { x: 0, y: -20 }, m1Lat: { x: -8, y: 0 }, m2Med: { x: -5, y: 0 }, cunMed: { x: -3, y: 2 } }
    const ms = c.medidas(p, 1, true, {})
    expect(ms[0].val).toBe('3,0')
    expect(ms[1]).toMatchObject({ un: 'mm medial', val: '2,0', atencao: true })
    for (const m of c.medidas({ ...p, m2B: p.m2A }, 1, true, {})) expect(m.val).toBe('—')
  })
  it('distingue desvio projetado, afastamento e translação no quinto', () => {
    const c = CFG_R20['pe-trauma:quinto']
    const p = { ...c.inicial, q5A: { x: 0, y: 10 }, q5B: { x: 0, y: 0 }, dDia: { x: 0, y: 0 }, dFrag: { x: 4, y: 3 } }
    const [t, d] = c.medidas(p, 1, true, {})
    expect(d.val).toBe('5,0')
    expect(d.nota).toContain('afastamento 3,0 mm')
    expect(d.nota).toContain('translação 4,0 mm')
    const l = lerLinhas(laudo, [{ id: t.ajuda?.id, rot: String(t.rot), val: t.val, un: t.un }])[0]
    expect(l.frase).not.toMatch(/zona [−+\d]/)
  })
  it('separa o ângulo do tálus do deslocamento em milímetros', () => {
    const c = CFG_R20['pe-trauma:talus']
    const itens = c.medidas(c.inicial, 1, true, {})
    expect(itens.map(m => m.ajuda?.id)).toEqual(['colo-talus', 'angulo-corpo-colo'])
    const linhas = lerLinhas(laudo, itens.map(m => ({ id: m.ajuda?.id, rot: String(m.rot), val: m.val, un: m.un })))
    expect(linhas[1].frase).toContain('°')
    expect(linhas[1].frase).not.toContain('mm')
  })
  it('não atribui limiar mecânico ou tolerância de 2 mm ao pilão', () => {
    for (const id of ['ldta', 'degrau-pilao']) expect(laudo.medidas[id].faixas[0].status).toBe('sem-referencia')
    expect(renderToStaticMarkup(createElement(LiteraturaPeTrauma, { caso: 'pilao' }))).toContain('35004835')
    const [fibula] = lerLinhas(laudo, [{ id: 'encurtamento', rot: 'Ponta da fíbula', val: '10,0', un: 'mm' }])
    expect(fibula.frase).toContain('Projeção')
    expect(fibula.frase).not.toContain('Encurtamento')
  })
})
