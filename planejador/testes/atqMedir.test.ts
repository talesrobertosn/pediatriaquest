/**
 * Medir sozinho da ATQ (v2/atq/medirAtq.ts): os pontos da leitura de pelve viram os marcos da ATQ (A = esquerda da
 * imagem = lado D), com os níveis da calibração de confiança; o que não sai fica "marque você".
 */
import { describe, expect, it } from 'vitest'
import { bordaDoCirculo, CONF_CABECA_SO_REDE, juntarLeituraAtq, limiaresAtq, MAPA_PELVE_ATQ, nivelAtq } from '../../src/planejador/v2/atq/medirAtq'
import type { MarcoSugerido } from '../../src/planejador/nucleo/motor/contrato'
import type { ResultadoMarcos } from '../../src/planejador/nucleo/autoMarcos'
import { aplicarLeitura } from '../../src/planejador/nucleo/autoMarcos'
import { planoVazio } from '../../src/planejador/nucleo/plano'

const m = (id: string, x: number, y: number, confianca = 0.8): MarcoSugerido => ({ id, p: { x, y }, confianca, motivo: 'teste' })
const vazia = (): ResultadoMarcos => ({ detector: 'classico-v1', cabeca: {}, trocanterMenor: {}, canal: {}, avisos: [] })
// leitura em 1/2 da imagem original (k = 0,5): cabeça D centro (100, 150) r 20 lidos; E centro (400, 150)
const PELVE = [
  m('cabecaA', 100 + 14.14, 150 - 14.14), m('cabecaB', 100 - 14.14, 150 + 14.14),
  m('cabecaCA', 400 - 14.14, 150 - 14.14, 0.62), m('cabecaCB', 400 + 14.14, 150 + 14.14, 0.62),
  m('diafA', 90, 250, 0.62), m('diafB', 95, 380, 0.62), m('diafCA', 410, 250, 0.62), m('diafCB', 405, 380, 0.62),
  m('pontaTroc', 60, 170),
]

describe('ATQ · Medir sozinho', () => {
  it('mapa: A (esquerda da imagem) = lado D; C = lado E', () => {
    expect(MAPA_PELVE_ATQ.D.cabeca).toEqual(['cabecaA', 'cabecaB'])
    expect(MAPA_PELVE_ATQ.E.eixo).toEqual(['diafCA', 'diafCB'])
  })
  it('cabeça e eixo da pelve viram os marcos da ATQ, em px da imagem original', () => {
    const j = juntarLeituraAtq(PELVE, 0.5, vazia())
    const cD = j.leitura.cabeca.D!, cE = j.leitura.cabeca.E!
    expect(cD.valor.centro.x).toBeCloseTo(200, 1); expect(cD.valor.centro.y).toBeCloseTo(300, 1); expect(cD.valor.raio).toBeCloseTo(40, 0)
    expect(cE.valor.centro.x).toBeCloseTo(800, 1)
    const eD = j.leitura.canal.D!.valor
    expect(eD.proximal).toEqual({ x: 180, y: 500 }); expect(eD.distal).toEqual({ x: 190, y: 760 })
    expect(eD.a + eD.b * 760).toBeCloseTo(190, 6)
    expect(j.fonte['Cabeça femoral direita (centro e contorno)']).toBe('rede')
  })
  it('níveis pela calibração da pelve com a rede: 0,62 e 0,80 são "alta"', () => {
    const j = juntarLeituraAtq(PELVE, 0.5, vazia())
    expect(j.limiares).toEqual(limiaresAtq(true))
    expect(nivelAtq(j.leitura.cabeca.E!.confianca, j.limiares)).toBe('alta')
    expect(nivelAtq(j.leitura.canal.D!.confianca, j.limiares)).toBe('alta')
  })
  it('abaixo do limiar "moderada" o marco não entra: fica em falta, marque você', () => {
    const j = juntarLeituraAtq(PELVE.map((x) => (x.id.startsWith('diafC') ? { ...x, confianca: 0.3 } : x)), 0.5, vazia())
    expect(j.leitura.canal.E).toBeUndefined()
    expect(j.faltam).toContain('Eixo do canal femoral esquerdo')
    expect(j.leitura.descartados!.some((d) => d.marco === 'Eixo do canal femoral esquerdo' && /marque você/.test(d.motivo))).toBe(true)
  })
  it('lágrimas e trocânter menor (só do clássico) nunca passam de "moderada"', () => {
    const cl = vazia()
    cl.lagrimas = { valor: { D: { x: 300, y: 350 }, E: { x: 700, y: 352 } }, confianca: 0.9, detalhe: 'x' }
    cl.trocanterMenor.D = { valor: { x: 230, y: 500 }, confianca: 0.5, detalhe: 'x' }
    const j = juntarLeituraAtq(PELVE, 0.5, cl)
    expect(nivelAtq(j.leitura.lagrimas!.confianca, j.limiares)).toBe('moderada')
    expect(nivelAtq(j.leitura.trocanterMenor.D!.confianca, j.limiares)).toBe('moderada')
    expect(j.faltam).toContain('Trocânter menor esquerdo')
  })
  it('sem a rede: o detector clássico, com os limiares gerais e sem "alta"', () => {
    const cl = vazia()
    cl.cabeca.D = { valor: { centro: { x: 200, y: 300 }, raio: 40, borda: bordaDoCirculo({ x: 200, y: 300 }, 40) }, confianca: 0.9, detalhe: 'x' }
    const j = juntarLeituraAtq(null, 1, cl)
    expect(j.limiares).toEqual(limiaresAtq(false))
    expect(nivelAtq(j.leitura.cabeca.D!.confianca, j.limiares)).toBe('moderada')
    expect(j.fonte['Cabeça femoral direita (centro e contorno)']).toBe('classico')
  })
  it('cabeça que a junção não pôs (casos modelo sem aquele lado): a da rede, só "moderada"', () => {
    const fund = PELVE.map((x) => (x.id.startsWith('cabecaC') ? { ...x, p: null, confianca: 0 } : x))
    const j = juntarLeituraAtq({ fundidos: fund, rede: [m('cabecaCA', 386, 136, 0.74), m('cabecaCB', 414, 164, 0.74)] }, 0.5, vazia())
    const c = j.leitura.cabeca.E!
    expect(c.confianca).toBe(CONF_CABECA_SO_REDE)
    expect(nivelAtq(c.confianca, j.limiares)).toBe('moderada')
    // centro corrigido do viés da rede (desce 0,15 do raio)
    expect(c.valor.centro.y).toBeGreaterThan(300)
  })
  it('aplicado ao plano: marcos nos dois lados, borda da cabeça no domo, sem implante sem escala', () => {
    const j = juntarLeituraAtq(PELVE, 0.5, vazia())
    const r = aplicarLeitura(planoVazio('A', 'Plano A'), j.leitura)
    expect(r.plano.marcos.D.bordaCabeca.length).toBe(7)
    expect(r.plano.marcos.E.eixoProximal).toEqual({ x: 820, y: 500 })
    expect(r.plano.cupula).toBeUndefined()
    for (const p of r.plano.marcos.D.bordaCabeca) { expect(Math.hypot(p.x - 200, p.y - 300)).toBeCloseTo(40, 0); expect(p.y).toBeLessThan(300) }
  })
})
