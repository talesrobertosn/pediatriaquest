import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect } from 'vitest'
import { CFG_R12B } from '../../src/planejador/v2/fraturas/r12b'
import { LiteraturaCalcaneo } from '../../src/planejador/v2/fraturas/LiteraturaCalcaneo'
import { CRITERIOS_CALCANEO } from '../../src/planejador/v2/laudo/criteriosCalcaneo'
import { avaliarLinha } from '../../src/planejador/v2/laudo/avaliar'
import type { DadosLaudo } from '../../src/planejador/v2/laudo/tipos'
import dadosDoModulo from '../../docs/planejador/conteudo/laudo/calcaneo.json'
import { FRASES_TUTORIAL } from '../../src/planejador/v2/tutorial/frases'
import { REFERENCIAS_CALCANEO } from '../../src/planejador/nucleo/calcaneo'

describe('Calcâneo no perfil e na axial', () => {
  const c = CFG_R12B.calcaneo
  it('exige calibração para comparar altura e preserva a comparação angular', () => {
    const rotulos = (medido: boolean) => c.medidas(c.inicial, 0.1, medido, { contraH: 40, contraB: 30 }).map(m => m.rot)
    expect(rotulos(false)).not.toContain('Altura × outro lado')
    expect(rotulos(false)).toContain('Böhler × outro lado')
    expect(rotulos(true)).toContain('Altura × outro lado')
  })
  it('explicita a divergência de Gissane e mantém Greenspan como referência do laudo', () => {
    expect(REFERENCIAS_CALCANEO.gissaneGraus.faixas.map(f => [f.min, f.max])).toEqual([[125, 140], [120, 145]])
    const id = '2.2-gissane'
    const def = (dadosDoModulo as DadosLaudo).medidas[id]
    for (const val of ['125', '140']) expect(avaliarLinha({ id, val, rot: 'Gissane', un: '°' }, def).statusFaixa).toBe('normal')
    expect(avaliarLinha({ id, val: '144', rot: 'Gissane', un: '°' }, def).frase).not.toMatch(/afundamento/)
  })
  it('mantém os critérios extra-articulares separados dos quatro cartões de imagem', () => {
    const ids = [c, CFG_R12B['calcaneo:axial']].flatMap(x => x.medidas(x.inicial, 1, true, {}).map(m => m.ajuda?.id))
    for (const x of CRITERIOS_CALCANEO.criterios) expect(ids).not.toContain(x.medida)
    const html = renderToStaticMarkup(createElement(LiteraturaCalcaneo, { axial: true }))
    expect(html).toContain('Axial de Harris')
    expect(html).toContain('25%')
    expect(html).toContain('26564731')
  })
  it('instrui todos os pontos, mantendo o osso visível no exemplo', () => {
    for (const cfg of [c, CFG_R12B['calcaneo:axial']]) {
      for (const id of Object.keys(cfg.inicial).filter(k => !k.startsWith('cal'))) expect(FRASES_TUTORIAL['calcaneo.' + id]).toBeTruthy()
    }
    const foco = c.foco?.(c.etapas.find(e => e.titulo === 'Gissane')!)
    expect(foco?.w).toBeGreaterThan(c.inicial.tuber.x - c.inicial.procAnt.x)
  })
})
