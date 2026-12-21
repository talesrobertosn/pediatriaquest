import './laudosDeTeste'
/**
 * Passo Calibrar da ATQ (v2/atq/calibrarAtq.ts): cada forma dá o mm/px certo, o Aplicar diz por que não vale e o
 * campo aceita vírgula.
 */
import { describe, expect, it } from 'vitest'
import { ampliacaoDa, calibrarAtq, escalaMedida, lerMm, METODOS, metodoDoBotao, porqueNaoAplica } from '../../src/planejador/v2/atq/calibrarAtq'
import { calibrarPorDistancia, NOME_METODO, SEM_CALIBRACAO } from '../../src/planejador/nucleo/calibracao'

const circulo = (cx: number, cy: number, r: number, n = 8) => Array.from({ length: n }, (_, i) => ({ x: cx + r * Math.cos((2 * Math.PI * i) / n), y: cy + r * Math.sin((2 * Math.PI * i) / n) }))

describe('ATQ · calibrar', () => {
  it('esfera: 25 mm em 100 px de diâmetro = 0,25 mm/px; selo "Escala medida"', () => {
    const c = calibrarAtq('esfera', circulo(500, 400, 50), 25, { larguraPx: 2000 })
    expect(c.metodo).toBe('esfera')
    expect(c.mmPorPx).toBeCloseTo(0.25, 6)
    expect(escalaMedida(c)).toBe(true)
    expect(metodoDoBotao(c)).toBe('esfera')
  })
  it('esfera com mais de 8 pontos usa os 8 primeiros (o máximo do botão)', () => {
    expect(calibrarAtq('esfera', circulo(0, 0, 40, 12), 20, { larguraPx: 1000 }).mmPorPx).toBeCloseTo(0.25, 6)
  })
  it('régua: 100 mm em 500 px = 0,2 mm/px', () => {
    const c = calibrarAtq('distancia', [{ x: 0, y: 0 }, { x: 300, y: 400 }], 100, { larguraPx: 2000 })
    expect(c.metodo).toBe('distancia-conhecida')
    expect(c.mmPorPx).toBeCloseTo(0.2, 6)
    expect(escalaMedida(c)).toBe(true)
    expect(metodoDoBotao(c)).toBe('distancia')
  })
  it('cabeça protética (outro quadril ou pós): 32 mm em 128 px = 0,25 mm/px, com nome próprio', () => {
    const c = calibrarAtq('cabecaCal', circulo(900, 400, 64), 32, { larguraPx: 2000 })
    expect(c.metodo).toBe('cabeca-protese')
    expect(c.mmPorPx).toBeCloseTo(0.25, 6)
    expect(NOME_METODO[c.metodo]).toMatch(/cabeça protética/)
    expect(c.descricao).toMatch(/Cabeça protética de 32 mm/)
    expect(c.avisos.join(' ')).not.toMatch(/esfera só calibra/)
    expect(escalaMedida(c)).toBe(true)
    expect(metodoDoBotao(c)).toBe('cabecaCal')
  })
  it('sem marcador: largura do filme ÷ largura da imagem ÷ 120%; escala estimada, confiança baixa, ampliação 120%', () => {
    const c = calibrarAtq('semMarcador', [], 430, { larguraPx: 2150 })
    expect(c.metodo).toBe('magnificacao-presumida')
    expect(c.mmPorPx).toBeCloseTo(430 / 2150 / 1.2, 5)
    expect(c.confianca).toBe('baixa')
    expect(escalaMedida(c)).toBe(false)
    expect(ampliacaoDa(c)).toBeCloseTo(1.2, 6)
    expect(metodoDoBotao(c)).toBe('semMarcador')
  })
  it('sem marcador com o pixel do detector do DICOM: ignora a largura digitada', () => {
    const c = calibrarAtq('semMarcador', [], NaN, { larguraPx: 3000, detectorMmPx: 0.15 })
    expect(c.mmPorPx).toBeCloseTo(0.125, 6)
    expect(porqueNaoAplica('semMarcador', 0, NaN, { detectorMmPx: 0.15 })).toBeNull()
  })
  it('ampliação: com o pixel do detector, pixel ÷ escala medida; sem ele, não se sabe', () => {
    const c = calibrarAtq('esfera', circulo(0, 0, 50), 25, { larguraPx: 1000 })
    expect(ampliacaoDa(c, 0.3)).toBeCloseTo(1.2, 6)
    expect(Number.isNaN(ampliacaoDa(c))).toBe(true)
    expect(Number.isNaN(ampliacaoDa(SEM_CALIBRACAO))).toBe(true)
  })
  it('escala de exemplo (hipotética) não é "Escala medida"', () => {
    const c = { ...calibrarPorDistancia({ x: 0, y: 0 }, { x: 100, y: 0 }, 50), descricao: 'Escala hipotética de exemplo' }
    expect(escalaMedida(c)).toBe(false)
  })
  it('valores que já vêm no campo: esfera 25 mm, cabeça 32 mm, filme 430 mm; régua vazia', () => {
    expect(METODOS.esfera.padrao).toBe(25)
    expect(METODOS.cabecaCal.padrao).toBe(32)
    expect(METODOS.semMarcador.padrao).toBe(430)
    expect(Number.isNaN(METODOS.distancia.padrao)).toBe(true)
  })
  it('o Aplicar diz por que não vale (pontos, valor, filme pequeno)', () => {
    expect(porqueNaoAplica('esfera', 2, 25)).toMatch(/3 pontos/)
    expect(porqueNaoAplica('esfera', 6, NaN)).toMatch(/diâmetro/)
    expect(porqueNaoAplica('esfera', 6, 25)).toBeNull()
    expect(porqueNaoAplica('distancia', 1, 100)).toMatch(/duas pontas/)
    expect(porqueNaoAplica('distancia', 2, NaN)).toMatch(/distância/)
    expect(porqueNaoAplica('cabecaCal', 3, 32)).toBeNull()
    expect(porqueNaoAplica('semMarcador', 0, 43)).toMatch(/pequena/)
    expect(porqueNaoAplica('semMarcador', 0, 430)).toBeNull()
  })
  it('o campo aceita vírgula e recusa texto', () => {
    expect(lerMm('25,4')).toBeCloseTo(25.4, 6)
    expect(lerMm(' 28 ')).toBe(28)
    expect(lerMm('25.5')).toBe(25.5)
    expect(Number.isNaN(lerMm(''))).toBe(true)
    expect(Number.isNaN(lerMm('abc'))).toBe(true)
    expect(Number.isNaN(lerMm('2,5,1'))).toBe(true)
  })
})

it('a ampliação presumida permite o plano sem classificar os milímetros no laudo', async () => {
  const { avaliarLaudo } = await import('../../src/planejador/v2/laudo/avaliar')
  const { LAUDOS } = await import('../../src/planejador/v2/laudo/dados')
  const { textoProntuario } = await import('../../src/planejador/v2/laudo/prontuario')
  const { referenciaCartao } = await import('../../src/planejador/v2/laudo/FaixaCartao')
  const escala = calibrarAtq('semMarcador', [], 430, { larguraPx: 2150 })
  const escalaExemplo = !escalaMedida(escala)
  const m = { id: 'discrepancia', rot: 'Discrepância', val: '12', un: 'mm' }
  const r = avaliarLaudo(LAUDOS.atq, [m, { id: 'inclinacao-cupula', rot: 'Inclinação da cúpula', val: '40', un: '°' }], { escalaExemplo })
  expect(r.linhas.find(l => l.id === m.id)).toMatchObject({ aproximado: true, status: 'sem-referencia' })
  expect(r.linhas.find(l => l.id === 'inclinacao-cupula')?.aproximado).toBe(false)
  expect(referenciaCartao({ ...m, faixa: 'atq-discrepancia' }, escalaExemplo)?.estado).toBeUndefined()
  expect(textoProntuario(r, { data: new Date(), completo: true })).toContain('escala não medida, milímetros aproximados')
})
