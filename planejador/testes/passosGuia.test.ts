import { describe, expect, it } from 'vitest'
import { estadoDosPassos, proximoPasso } from '../../src/planejador/ui/passos'
import { planoVazio } from '../../src/planejador/nucleo/plano'
import { vec } from '../../src/planejador/nucleo/geometria'

describe('guia da ATQ', () => {
  it('sem imagem começa em Importar', () => {
    const e = estadoDosPassos(planoVazio(), false)
    expect(e[0]).toBe('pendente')
    expect(proximoPasso(e)).toBe(0)
  })
  it('com imagem e sem calibração, a próxima é Calibrar e Importar fica concluída', () => {
    const e = estadoDosPassos(planoVazio(), true)
    expect(e[0]).toBe('feito')
    expect(e[2]).toBe('pendente')
    expect(proximoPasso(e)).toBe(2)
  })
  it('caso pronto não pula as etapas de conferência', () => {
    const p = planoVazio()
    p.calibracao = { ...p.calibracao, metodo: 'distancia', mmPorPx: 0.6 }
    p.marcos = { lagrimaD: vec(0, 0), lagrimaE: vec(10, 0), E: { bordaCabeca: [] },
      D: { bordaCabeca: [vec(1, 1), vec(2, 2), vec(3, 1)], trocanterMenor: vec(1, 9), eixoProximal: vec(1, 5), eixoDistal: vec(1, 20) } }
    p.cupula = { modelo: 'x', tamanho: '48', centro: vec(0, 0), inclinacao: 40 } as never
    p.haste = {} as never
    const e = estadoDosPassos(p, true)
    expect(proximoPasso(e)).toBe(3) // qualidade da incidência
    expect(proximoPasso(e, 3)).toBe(5) // medidas
    expect(proximoPasso(e, 11)).toBe(11)
  })
})
