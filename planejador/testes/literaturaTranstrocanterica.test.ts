import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { espessuraParedeLateral, fatorPeloDiametro } from '../../src/planejador/nucleo/femurProximal'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { avaliarLaudo, avaliarLinha, lerLinhas } from '../../src/planejador/v2/laudo/avaliar'
import { avaliarCriterios, criteriosDe, linhaProntuarioCriterios } from '../../src/planejador/v2/laudo/criterios'
import { LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { lerCartoes } from '../../src/planejador/v2/laudo/Laudo'
import { FRASES_TUTORIAL } from '../../src/planejador/v2/tutorial/frases'

const tt = LAUDOS.transtrocanterica
const pre = CFG.transtrocanterica
const pos = CFG['transtrocanterica:dhs-pos']
const p = (x: number, y: number) => ({ x, y })

describe('Parede lateral na AP calibrada (Ratanakornphan, figura 1 e tabela 1)', () => {
  it.each([-1, 1])('a origem acompanha a cortical do lado %i e o raio sobe até o meio do traço', (s) => {
    const r = espessuraParedeLateral({
      mmPorPx: 0.5, tuberculoInominado: p(0, 10), corticalLateral: p(s * 4, 97),
      diafAlta: p(7 * s, 30), diafBaixa: p(7 * s, 100), centroCabeca: p(s * 50, 4),
      tracoA: p(0, 50), tracoB: p(30 * s, 50),
    })
    expect(r.referencia).toEqual(p(s * 4, 70))
    expect(r.intersecao?.x).toBeCloseTo(s * 24)
    expect(r.espessuraMm).toBeCloseTo(Math.sqrt(200))
  })
  it('não compara uma parede calculada com a régua de exemplo', () => {
    const parede = pre.medidas(pre.inicial, 1, false, {}).find(m => m.rot === 'Parede lateral')
    expect(parede?.val).toBe('—')
    expect(parede?.atencao).toBe(false)
    const r = avaliarCriterios(criteriosDe('transtrocanterica:esquerda')!, {})
    expect(r.tendencia).toBe('incompleta')
    expect(linhaProntuarioCriterios(r)).toBe('')
  })
  it('a escolha visual de A3 retira a classificação de espessura do laudo', () => {
    const r = avaliarLaudo(tt, [{ id: '2.5-lwt', rot: 'Parede lateral', val: '15', un: 'mm' }], { escolhas: { 'ao-ota': 'A3' } })
    expect(r.linhas[0].status).toBe('sem-referencia')
    expect(r.linhas[0].frase).toContain('31A3')
  })
  it.each([[20.5, 'fora', 'alterado'], [20.501, 'dentro', 'normal']] as const)('o laudo e a orientação concordam em %s mm', (v, tendencia, status) => {
    const r = avaliarCriterios(criteriosDe('transtrocanterica')!, { 'parede-lateral': v })
    expect(r.tendencia).toBe(tendencia)
    const [m] = lerCartoes([{ rot: 'Parede lateral', val: '20,5', valorExato: v, un: 'mm', ajuda: { id: '2.5-lwt' } }])
    expect(lerLinhas(tt, [m])[0].status).toBe(status)
  })
})

describe('TAD no DHS, AP e perfil (Baumgaertner, p. 1058)', () => {
  it('corrige cada projeção pelo próprio diâmetro e não aplica o corte sem diâmetro real', () => {
    const pontos = { calA: p(0,0), calB: p(20,0), bordaPA: p(0,0), bordaPB: p(10,0),
      pontaAp: p(0,0), apiceAp: p(20,0), pontaPf: p(0,0), apicePf: p(15,0) }
    const calibrado = lerCartoes(pos.medidas(pontos, 0.5, true, {}))
    expect(calibrado[0].valorExato).toBe(25)
    expect(lerLinhas(tt, calibrado)[0].status).toBe('normal')
    const sem = lerCartoes(pos.medidas(pontos, 0.5, false, {}))
    expect(lerLinhas(tt, sem)[0].status).toBe('sem-referencia')
    expect(fatorPeloDiametro(p(0,0), p(1,1), Infinity)).toBeNaN()
  })
  it.each([[25, 'dentro', 'normal'], [25.001, 'fora', 'alterado']] as const)('aplica estritamente >25 com %s mm', (v, tendencia, status) => {
    const r = avaliarCriterios(criteriosDe('transtrocanterica:dhs-pos')!, { tad: v })
    expect(r.tendencia).toBe(tendencia)
    const laudo = avaliarLaudo(tt, [{ rot: 'TAD (AP + perfil)', val: '25', valorExato: v, un: 'mm' }], { posOp: true })
    expect(laudo.linhas[0].status).toBe(status)
    expect(laudo.posOp?.sintese.frase).not.toContain('bem posicionado')
  })
  it('uma distância só na AP não recebe a faixa da TAD apesar de compartilhar a ajuda', () => {
    const [l] = lerLinhas(tt, [{ id: '2.1-tad', rot: 'Ponta-ápice (AP)', val: '15', un: 'mm' }])
    expect(l.status).toBe('sem-referencia')
    for (const k of ['pontaAp', 'apiceAp', 'bordaPA', 'bordaPB', 'pontaPf', 'apicePf']) {
      expect(FRASES_TUTORIAL['transtrocanterica.' + k]).toBeTruthy()
    }
  })
})

it('não infere redução em varo do CCD isolado nem medialização de uma distância sem sinal', () => {
  const ccd = avaliarLinha({ rot: 'Colo-diáfise', val: '123', un: '°' }, tt.medidas['2.4-ccd'])
  expect(ccd.frase).toContain('±6°')
  expect(ccd.status).toBe('sem-referencia')
  const medial = avaliarLinha({ rot: 'Cortical medial', val: '8', un: 'mm' }, tt.medidas['2.6-cortical-medial'])
  expect(medial.status).toBe('sem-referencia')
})
