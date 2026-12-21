import { describe, expect, it } from 'vitest'
import { espelharFonte } from '../../src/planejador/v2/tutorial/Tutorial'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { dentroDaVista, enquadrar, nomeDaVista } from '../../src/planejador/v2/tutorial/enquadramento'
import { fonteDeConfig, vistaDe } from '../../src/planejador/v2/tutorial/fontes'

describe('Exemplo para a marcação manual', () => {
  const radio = fonteDeConfig('radio-distal', CFG['radio-distal'], 'Rádio distal')!
  it('mostra a incidência inteira declarada em cada etapa do punho', () => {
    const pa = radio.pontos.find(p => p.id === 'estiloide')!
    const perfil = radio.pontos.find(p => p.id === 'bordaVolar')!
    expect(nomeDaVista(radio, pa)).toBe('PA do punho')
    expect(nomeDaVista(radio, perfil)).toBe('Perfil do punho')
    expect(enquadrar(radio, pa.p, false)).toMatchObject({ x: radio.imagens[0].x, w: radio.imagens[0].w })
    expect(enquadrar(radio, perfil.p, false)).toMatchObject({ x: radio.imagens[1].x, w: radio.imagens[1].w })
    expect(dentroDaVista(pa.p, enquadrar(radio, perfil.p, false))).toBe(false)
  })
  it('espelha o exemplo sem trocar a PA pelo perfil ou alterar o ponto original', () => {
    const reflexo = espelharFonte(radio)
    const volta = espelharFonte(reflexo)
    radio.pontos.forEach(({ p, vista }, i) => {
      const r = enquadrar(radio, p, false)
      const q = reflexo.pontos[i]
      expect(q.vista).toBe(vista)
      expect(enquadrar(reflexo, q.p, false)).toEqual(r)
      expect(q.p.x + p.x).toBeCloseTo(2 * r.x + r.w)
      expect(q.p.y).toBe(p.y)
      expect(volta.pontos[i].p.x).toBeCloseTo(p.x)
    })
  })
  it('o detalhe mantém o ponto e contexto anatômico sem avançar para a projeção vizinha', () => {
    for (const [chave, c] of Object.entries(CFG)) {
      const f = fonteDeConfig(chave, c, chave)
      if (!f) continue
      for (const { p } of f.pontos) {
        const vista = vistaDe(f.imagens, p, f.altura)
        const detalhe = enquadrar(f, p, true)
        expect(dentroDaVista(p, detalhe), chave).toBe(true)
        expect(enquadrar(f, p, false)).toEqual(vista)
        expect(detalhe.x).toBeGreaterThanOrEqual(vista.x - 1e-6)
        expect(detalhe.y).toBeGreaterThanOrEqual(vista.y - 1e-6)
        expect(detalhe.x + detalhe.w).toBeLessThanOrEqual(vista.x + vista.w + 1e-6)
        expect(detalhe.y + detalhe.h).toBeLessThanOrEqual(vista.y + vista.h + 1e-6)
        expect(Math.max(detalhe.w, detalhe.h)).toBeCloseTo(0.45 * Math.max(vista.w, vista.h))
      }
    }
  })
  it('não deduz incidência pela posição do arquivo e não aceita toques nas margens', () => {
    expect(nomeDaVista(radio, { ...radio.pontos[0], vista: undefined })).toBe('Radiografia de exemplo')
    expect(dentroDaVista({ x: -1, y: 30 }, enquadrar(radio, radio.pontos[0].p, false))).toBe(false)
  })
})
