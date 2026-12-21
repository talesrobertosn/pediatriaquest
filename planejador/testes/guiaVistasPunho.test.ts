import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { CONFIGS_FRATURA, FraturaTela, cfgPropria } from '../../src/planejador/v2/fraturas/Fratura'
import { destinoDoPonto, metadesPunho, naVista } from '../../src/planejador/v2/fraturas/VistasPunho'

const chave = 'radio-distal'
const c = cfgPropria(CONFIGS_FRATURA[chave], { url: 'blob:par', w: 1200, h: 900, nome: 'par.png' })
const par = { corte: 415, perfilEsquerda: true, origem: 'imagem' as const }

function abrir(perfilEsquerda: boolean | null) {
  const avisos = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    return renderToStaticMarkup(createElement(FraturaTela, {
      rota: chave, chave, c, propria: true, incidencia: 'ap-perfil',
      parPunho: { ...par, perfilEsquerda }, aoTrocarPar: () => {}, aoAbrir: async () => {},
    }))
  } finally { avisos.mockRestore() }
}

describe('Guia de duas vistas do rádio distal', () => {
  it('o pixel de corte já pertence à segunda imagem em ambas as ordens', () => {
    expect(metadesPunho(par, 1200)).toMatchObject([{ id: 'PA', x: 415, w: 785 }, { id: 'perfil', x: 0, w: 415 }])
    for (const perfilEsquerda of [true, false]) {
      const dupla = { ...par, perfilEsquerda }
      const pontos = c.etapas.slice(1, -1).flatMap(e => e.marcos.map(id => ({ id, vista: e.vista })))
      expect(pontos).toHaveLength(15)
      for (const { vista } of pontos) {
        expect(['PA', 'perfil']).toContain(vista)
        expect(naVista(dupla, vista, 414)).toBe(perfilEsquerda === (vista === 'perfil'))
        expect(naVista(dupla, vista, 415)).toBe(perfilEsquerda !== (vista === 'perfil'))
      }
    }
  })
  it('indica a vista e o lado da tela na primeira marcação', () => {
    expect(abrir(false)).toContain('Toque na PA, à esquerda')
    expect(abrir(true)).toContain('Toque na PA, à direita')
    expect(destinoDoPonto('perfil', 'direita')).toBe('no perfil, à direita')
    expect(destinoDoPonto('AP')).toBe('na AP')
  })
  it('pede confirmação se a ordem for desconhecida', () => {
    const html = abrir(null)
    expect(html).toContain('Qual vista está à esquerda?')
    expect(html).not.toContain('Toque na PA')
    expect(html).not.toContain('Medir sozinho')
    for (const vista of ['PA', 'perfil']) expect(naVista({ ...par, perfilEsquerda: null }, vista, 120)).toBe(false)
  })
})
