import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { textoReferencia, SEM_REFERENCIA } from '../../src/planejador/v2/laudo/referencias'
import { LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { lerLinhas } from '../../src/planejador/v2/laudo/avaliar'
import { vec } from '../../src/planejador/nucleo/geometria'
import { alargamentoLateral, inclinacaoFragmento, projecaoPlanalto } from '../../src/planejador/nucleo/planaltoTibial'
import { degrauEGap } from '../../src/planejador/nucleo/radioDistal'
import { compararDegrauPlanalto, CRITERIOS_PLANALTO } from '../../src/planejador/v2/laudo/criteriosPlanalto'
import { fraseEspecifica } from '../../src/planejador/v2/tutorial/frases'
import { fonteDeEtapas } from '../../src/planejador/v2/tutorial/fontes'

describe('Planalto tibial, construção no AP', () => {
  const medial = vec(0, 0), lateral = vec(100, 0), femur = vec(90, -20)
  it('a profundidade ignora o deslocamento paralelo e usa o fêmur para orientar o sinal', () => {
    const p = projecaoPlanalto(medial, lateral, vec(20, 1), vec(80, 7), femur, 0.5)
    expect(p).toEqual({ alvo: vec(80, 1), mm: 3, px: 6 })
    expect(projecaoPlanalto(medial, vec(-100, 0), vec(-20, -1), vec(-80, -7), vec(-90, 20), 0.5)?.mm).toBe(3)
    expect(projecaoPlanalto(medial, lateral, medial, vec(80, -2), femur, 1)?.mm).toBe(-2)
  })
  it('não inventa orientação, direção ou escala', () => {
    expect(projecaoPlanalto(medial, medial, medial, lateral, femur, 1)).toBeNull()
    expect(projecaoPlanalto(medial, lateral, medial, lateral, lateral, 1)).toBeNull()
    expect(projecaoPlanalto(medial, lateral, medial, lateral, femur, 0)?.mm).toBeNaN()
  })
  it('separa as duas componentes da abertura entre os lábios do traço', () => {
    const a = vec(20, 11), b = vec(26, 15)
    expect(degrauEGap(medial, lateral, a, b, 0.5)).toEqual({ degrauPx: 4, gapPx: 6, degrauMm: 2, gapMm: 3 })
    expect(inclinacaoFragmento(medial, lateral, a, b)).toBeCloseTo(inclinacaoFragmento(medial, lateral, b, a))
  })
  it('mantém o sinal do transbordamento no joelho espelhado', () => {
    expect(alargamentoLateral(medial, lateral, vec(87, 0), femur, 1).mm).toBe(-3)
    expect(alargamentoLateral(medial, vec(-100, 0), vec(-87, 0), vec(-90, -20), 1).mm).toBe(-3)
  })
  it('só compara o degrau lateral calibrado, com limite estrito e sem julgar largura', () => {
    expect(compararDegrauPlanalto(3, true, true)?.fora).toBe(false)
    expect(compararDegrauPlanalto(3.01, true, true)?.fora).toBe(true)
    for (const valor of [undefined, NaN, Infinity, -1]) expect(compararDegrauPlanalto(valor, true, true)).toBeNull()
    expect(compararDegrauPlanalto(8, false, true)).toBeNull()
    expect(compararDegrauPlanalto(8, true, false)).toBeNull()
    expect(CRITERIOS_PLANALTO.criterios[1]).toMatchObject({ opcional: true, limite: 5 })
    expect(CRITERIOS_PLANALTO.fonte.pagina).toBe('199')
  })
  it('não classifica desnível, fenda ou larguras indiretas como afundamento, degrau ou alargamento condilar', () => {
    const rotulos = ['Desnível do fragmento', 'Fenda no traço', 'Transbordamento lateral', 'Excesso de largura total']
    const linhas = lerLinhas(LAUDOS['planalto-tibial'], rotulos.map(rot => ({ rot, val: '12', un: 'mm' })))
    expect(linhas).toHaveLength(rotulos.length)
    for (const linha of linhas) expect(linha.status).toBe('sem-referencia')
  })
  it('leva ao relatório apenas a referência do degrau lateral confirmado e calibrado', () => {
    const m = { faixa: 'degrau-lateral-confirmado', rot: 'Degrau no traço', val: '4', un: 'mm' }
    const ref = (cartao: typeof m, exemplo = false) => textoReferencia('planalto-tibial', cartao, exemplo)
    expect(ref(m)).toContain('Honkonen')
    expect(ref(m)).toContain('Alargamento condilar não avaliado')
    expect(ref(m, true)).toBe(SEM_REFERENCIA)
    for (const rot of ['Desnível do fragmento', 'Fenda no traço', 'Transbordamento lateral', 'Excesso de largura total'])
      expect(ref({ ...m, rot })).not.toContain('Honkonen')
  })
  it('cada ponto tem frase e o tutorial só usa marcos do exemplo', () => {
    const nomes = ['refA', 'refB', 'fragA', 'fragB', 'bordaFemur', 'bordaTibia', 'labioFixo', 'labioMovel', 'pm', 'pl', 'nivel', 'af', 'fm', 'fl']
    for (const nome of nomes) expect(fraseEspecifica(['pm', 'pl', 'nivel', 'af', 'fm', 'fl'].includes(nome) ? 'placa' : 'planalto', nome).length).toBeGreaterThan(10)
    const exemplo = fonteDeEtapas({ ferramenta: 'planalto', titulo: 'Teste', url: 'teste', largura: 300, altura: 300,
      marcos: { refA: medial, refB: lateral }, etapas: [{ titulo: 'Referência', marcos: ['refA', 'refB'], frase: 'Marque.' }] })
    expect(exemplo?.pontos.map(p => p.frase)).toEqual([fraseEspecifica('planalto', 'refA'), fraseEspecifica('planalto', 'refB')])

  })
})
