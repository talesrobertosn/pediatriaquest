import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { avaliarAlinhamento, type MarcosMembro } from '../../src/planejador/nucleo/membro'
import { girar, radianos, vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { planejarATJ } from '../../src/planejador/nucleo/atj'
import { compararRKA, CRITERIOS_HTO } from '../../src/planejador/v2/laudo/criteriosJoelho'
import { avaliarCriterios } from '../../src/planejador/v2/laudo/criterios'
import { EvidenciaEixo, EvidenciaHTO } from '../../src/planejador/v2/joelho/EvidenciaJoelho'
import { fraseEspecifica } from '../../src/planejador/v2/tutorial/frases'

const marcos: MarcosMembro = {
  quadril: vec(0, -400), joelhoFemur: vec(0, 0), joelhoTibia: vec(16, 6), tornozelo: vec(26, 406),
  condiloMedial: vec(27, 0), condiloLateral: vec(-27, 0), planaltoMedial: vec(50, 4), planaltoLateral: vec(-18, 8),
}
function transformar(m: MarcosMembro, espelho: number) {
  return Object.fromEntries(Object.entries(m).map(([k, p]: [string, Vec]) =>
    [k, girar(vec(p.x * espelho, p.y), radianos(32))])) as unknown as MarcosMembro
}

describe('Geometria em carga e referências do joelho', () => {
  it('mantém varo angular mesmo se o eixo quadril–tornozelo passar lateral ao centro tibial', () => {
    for (const lado of [-1, 1]) {
      const a = avaliarAlinhamento(transformar(marcos, lado))
      expect(a.madPx).toBeLessThan(0)
      expect(a.desvioHka).toBeLessThan(0)
      expect(a.desvioHka).toBeCloseTo(a.aHKA - a.JLCA, 8)
    }
  })
  it('usa a distância perpendicular no MAD, mesmo com planalto inclinado', () => {
    const m = { ...marcos, tornozelo: vec(0, 400), planaltoMedial: vec(50, 0), planaltoLateral: vec(-18, 12) }
    for (const lado of [-1, 1]) expect(avaliarAlinhamento(transformar(m, lado), 0.5).madMm).toBeCloseTo(-8, 8)
  })
  it('a convergência medial não muda com a largura dos côndilos nem com a translação', () => {
    const a = avaliarAlinhamento(marcos)
    const b = avaliarAlinhamento({ ...marcos, condiloMedial: vec(50, 0), condiloLateral: vec(-18, 0) })
    expect(a.JLCA).toBeGreaterThan(0)
    expect(a.JLCA).toBeCloseTo(b.JLCA, 9)
  })
  it('aplica o critério de 95° somente à simulação da osteotomia', () => {
    expect(avaliarCriterios(CRITERIOS_HTO, { mpta: 95 }).tendencia).toBe('dentro')
    expect(avaliarCriterios(CRITERIOS_HTO, {}).tendencia).toBe('incompleta')
    expect(renderToStaticMarkup(createElement(EvidenciaHTO, { mpta: 95.2 }))).toContain('acima de 95°')
  })
  it('compara os limites do protocolo apenas na ATJ restrita', () => {
    const p = { espessuraFemoralDistalMm: 9, espessuraTibialMm: 10 }
    expect(compararRKA(planejarATJ(marcos, { ...p, filosofia: 'mecanico' }, 1))).toBeNull()
    const r = compararRKA(planejarATJ(marcos, { ...p, filosofia: 'cinematico-restrito' }, 1))
    expect(r?.tendencia).toBe('dentro')
  })
  it('cobre os marcos e mostra a variação publicada, sem corrigir o valor', () => {
    for (const rota of ['joelho', 'osteotomia']) {
      for (const chave of Object.keys(marcos)) expect(fraseEspecifica(rota, chave)).toBeTruthy()
    }
    for (const id of ['entrada', 'dobradica']) expect(fraseEspecifica('osteotomia', id)).toBeTruthy()
    const texto = renderToStaticMarkup(createElement(EvidenciaEixo))
    for (const trecho of ['20%', '−0,69° a 1,36°', 'PMC12602010']) expect(texto).toContain(trecho)
  })
})
