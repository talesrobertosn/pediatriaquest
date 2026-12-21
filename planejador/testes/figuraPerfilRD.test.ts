import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { anguloGotaLagrima } from '../../src/planejador/nucleo/radioDistal'
import { describe, expect, it } from 'vitest'
import { figuraDoPonto, FiguraPerfilRD, LEGENDA_FIG } from '../../src/planejador/v2/tutorial/figuraPerfilRD'
import { fraseDoPonto } from '../../src/planejador/v2/tutorial/frases'
import { corEtapa, PALETA_ETAPAS } from '../../src/planejador/v2/fraturas/coresMarcar'

describe('perfil do rádio distal: gota e bordas', () => {
  it('liga cada ponto ao seu esquema, só no rádio distal', () => {
    expect(figuraDoPonto('radio-distal', 'gotaBase')).toBe('gota')
    expect(figuraDoPonto('radio-distal', 'gotaPonta')).toBe('gota')
    expect(figuraDoPonto('radio-distal', 'bordaVolar')).toBe('bordas')
    expect(figuraDoPonto('radio-distal', 'eixoLA')).toBeUndefined()
    expect(figuraDoPonto('tornozelo', 'gotaBase')).toBeUndefined()
  })
  it('as frases dizem onde fica cada ponto da gota', () => {
    expect(fraseDoPonto('radio-distal', 'gotaBase')).toMatch(/mais proximal/)
    expect(fraseDoPonto('radio-distal', 'gotaPonta')).toMatch(/distal/)
  })
  it('a legenda usa só os números do núcleo (70°, 45° da fonte, 11°, 19 mm)', () => {
    expect(LEGENDA_FIG.gota.norma).toMatch(/70°.*45°/)
    expect(LEGENDA_FIG.bordas.norma).toMatch(/11°.*19 mm/)
  })
  it('a gota e as corticais têm cor própria, diferente das outras etapas do perfil', () => {
    const perfil = [4, 5, 6, 7].map(corEtapa)
    expect(new Set(perfil).size).toBe(4)
    expect(PALETA_ETAPAS[6]).not.toBe('#e8eef2')
  })
})

describe('gota no perfil de Monfils', () => {
  const cfg = CFG['radio-distal'], p = cfg.inicial
  it('mantém os dois pontos junto ao lábio volar e sinaliza a sobreposição', () => {
    const eixo = { prox: p.eixoLA, dist: p.eixoLB }
    expect(p.gotaBase.x).toBeGreaterThan(p.eixoLB.x)
    expect(p.gotaPonta.x).toBeGreaterThan(p.gotaBase.x)
    expect(p.gotaPonta.y).toBeLessThan(p.gotaBase.y)
    const angulo = anguloGotaLagrima(eixo, p.gotaBase, p.gotaPonta)
    const titulo = 'Gota de lágrima (perfil)'
    const rotulo = cfg.rotuloLinha?.(titulo, p, 1)
    expect(rotulo?.sub?.[0]).toBe(angulo.toFixed(1).replace('.', ',') + '°')
    expect(rotulo?.sub?.[1]).toContain('aproximado')
    const medida = (pontos: typeof p) => cfg.medidas(pontos, 1, false, {}).find(m => m.rot === 'Gota de lágrima')
    expect(medida(p)?.nota).toContain('sobrepostos')
    expect(medida({ ...p, gotaBase: { ...p.gotaBase, y: p.gotaBase.y + 1 } })?.nota).not.toContain('sobrepostos')
  })
  it('usa a numeração da etapa e só solicita a radiografia externa sob demanda', () => {
    const figura = renderToStaticMarkup(createElement(FiguraPerfilRD, { qual: 'gota', numeros: [9, 10] }))
    expect(figura).toContain('9: Marque')
    expect(figura).toContain('10: Marque')
    expect(figura).toContain('Ver gota em radiografia publicada')
    expect(figura).not.toContain('<img')
    expect(figura).not.toContain('1→2')
    expect(renderToStaticMarkup(createElement(FiguraPerfilRD, { qual: 'bordas' }))).not.toContain('Ver gota')
  })
})
