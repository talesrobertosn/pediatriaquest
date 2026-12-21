/**
 * "Copiar para o prontuário" e "Orientação pelos critérios" (planejador v2): funções puras do texto e da caixa.
 * Sem nome de paciente, números em pt-BR, medida não marcada fora do texto, critério só com fonte cadastrada.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { avaliarLaudo } from '../../src/planejador/v2/laudo/avaliar'
import { carregarLaudos, LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { referenciaLinha, textoProntuario, textoProntuarioGenerico } from '../../src/planejador/v2/laudo/prontuario'
import { apresentarMedida, AVISO_CRITERIOS, avaliarCriterios, criteriosDe, CRITERIOS_RADIO_DISTAL, linhaProntuarioCriterios } from '../../src/planejador/v2/laudo/criterios'
import { condutaRadioDistalLimites } from './prontuarioCriteriosAjuda'

beforeAll(() => carregarLaudos('radio-distal'))

const data = new Date(2026, 11, 15)
const radio = [
  { id: '2.1-inclinacao-radial', rot: 'Inclinação radial', val: '18,0', un: '°' },
  { id: '2.4-tilt-volar', rot: 'Inclinação no perfil', val: '12,0', un: '° dorsal' },
  { id: '2.2-altura-radial', rot: 'Altura radial', val: '8,0', un: 'mm' },
]

describe('texto do prontuário', () => {
  it('rádio distal: lado, incidência, data, cada medida com unidade e faixa normal, classificação e rodapé', () => {
    const r = avaliarLaudo(LAUDOS['radio-distal'], radio)
    const t = textoProntuario(r, { data, lado: 'D', completo: false, pos: false, incidencia: 'punho PA e perfil' })
    expect(t).toMatch(/^RX punho PA e perfil, lado direito \(15\/12\/2026\)\./)
    expect(t).toMatch(/Inclinação radial: 18,0° · referência: .*12 a 30°; média 22 a 23°.*p\. \d+/)
    expect(t).toMatch(/Inclinação volar \(tilt\): 12,0° dorsal · referência: .*0 a 28°; média 11°.*p\. \d+/)
    expect(t).toMatch(/Altura radial: 8,0 mm · referência: .*8 a 18 mm; média 11 a 12 mm.*p\. \d+/)
    expect(t).toMatch(/Classificação (sugerida|escolhida): /)
    expect(t.endsWith('a conferir pelo médico.')).toBe(true)
    expect(t).not.toMatch(/\*\*|#|undefined|NaN|\.\./)
  })
  it('medida não marcada não entra e o texto diz que nada foi avaliado', () => {
    const r = avaliarLaudo(LAUDOS['radio-distal'], [{ id: '2.1-inclinacao-radial', rot: 'Inclinação radial', val: '—', un: '°' }])
    const t = textoProntuario(r, { data, lado: '', completo: false, pos: false })
    expect(t).not.toContain('Inclinação radial:')
    expect(t).toContain('Medidas não avaliadas (nenhuma marcada).')
  })
  it('implantes, planejado × realizado e a linha dos critérios entram quando existem', () => {
    const r = avaliarLaudo(LAUDOS['radio-distal'], radio)
    const crit = avaliarCriterios(CRITERIOS_RADIO_DISTAL, { 'tilt-dorsal': 12, 'degrau-articular': 0.5, 'gap-articular': 0.5 })
    const t = textoProntuario(r, { data, lado: '', completo: false, pos: false, implantes: ['placa volar 3 furos', 'parafuso 18 mm'], extras: ['Planejado × realizado, cúpula: planejado 52, realizado 54'], criterios: linhaProntuarioCriterios(crit) })
    expect(t).toContain('Implante planejado: placa volar 3 furos, parafuso 18 mm.')
    expect(t).toContain('Planejado × realizado, cúpula: planejado 52, realizado 54.')
    expect(t).toContain('Pelos critérios de AAOS/ASSH 2020: fora do limite (inclinação dorsal). Sem avaliação de encurtamento radial relativo.')
  })
  it('a escala de exemplo preserva a fonte e pede calibração para comparar mm', () => {
    const r = avaliarLaudo(LAUDOS['radio-distal'], radio, { escalaExemplo: true })
    const alt = r.linhas.find((l) => l.id === '2.2-altura-radial')!
    expect(referenciaLinha('radio-distal', alt)).toContain('Calibre para comparar')
    expect(referenciaLinha('radio-distal', r.linhas.find((l) => l.id === '2.1-inclinacao-radial')!)).toContain('12 a 30°')
  })
  it('texto genérico (módulo sem laudo): pt-BR, sem paciente, escala dita', () => {
    const t = textoProntuarioGenerico({ data, titulo: 'Osteotomia tibial', lado: 'E', incidencia: 'panorâmica', medidas: ['Eixo do membro: 5,2° antes, 0,8° depois'], extras: ['Osteotomia planejada: correção 7,5°'], escala: 'escala de exemplo, milímetros aproximados' })
    expect(t).toBe('RX osteotomia tibial, panorâmica, lado esquerdo (15/12/2026). Eixo do membro: 5,2° antes, 0,8° depois. Osteotomia planejada: correção 7,5°. Medidas no OrtoQuestões Planejador (escala de exemplo, milímetros aproximados), a conferir pelo médico.')
    expect(textoProntuarioGenerico({ data, titulo: 'x', medidas: [] })).toContain('Medidas não avaliadas (nenhuma marcada).')
  })
})

describe('orientação pelos critérios', () => {
  it('dentro dos limites: apenas parâmetros medidos', () => {
    const r = avaliarCriterios(CRITERIOS_RADIO_DISTAL, { 'tilt-dorsal': 4, 'degrau-articular': 1, 'gap-articular': 0.5 })
    expect(r.tendencia).toBe('dentro')
    expect(r.frase).toBe('os parâmetros medidos estão dentro dos limites')
    expect(r.linhas.filter((l) => l.avaliado).every((l) => l.fora === false)).toBe(true)
    expect(r.semOpcionais.map((c) => c.id)).toEqual(['encurtamento'])
    expect(linhaProntuarioCriterios(r)).toContain('Pelos critérios de AAOS/ASSH 2020: os parâmetros medidos estão dentro dos limites. Sem avaliação de encurtamento radial relativo.')
  })
  it('fora do limite: diz quais sem presumir conduta; o limite é estrito (10° não é fora)', () => {
    const r = avaliarCriterios(CRITERIOS_RADIO_DISTAL, { 'tilt-dorsal': 14, 'degrau-articular': 3, 'gap-articular': 1 })
    expect(r.tendencia).toBe('fora')
    expect(r.frase).toBe('fora do limite (inclinação dorsal e degrau articular)')
    expect(avaliarCriterios(CRITERIOS_RADIO_DISTAL, { 'tilt-dorsal': 10, 'degrau-articular': 2, 'gap-articular': 2 }).tendencia).toBe('dentro')
  })
  it('medida crítica sem marcar: faltam medidas (nunca vale como zero) e não vai ao prontuário', () => {
    const r = avaliarCriterios(CRITERIOS_RADIO_DISTAL, { 'tilt-dorsal': 4 })
    expect(r.tendencia).toBe('incompleta')
    expect(r.frase).toBe('Faltam medidas para orientar: degrau articular e deslocamento (afastamento) articular')
    expect(linhaProntuarioCriterios(r)).toBe('')
    const parcial = avaliarCriterios(CRITERIOS_RADIO_DISTAL, { 'tilt-dorsal': 20 })
    expect(parcial.tendencia).toBe('incompleta')
    expect(parcial.fora.map(c => c.id)).toEqual(['tilt'])
    expect(linhaProntuarioCriterios(parcial)).toBe('')
  })
  it('identifica a direção volar e mantém o limite dorsal', () => {
    const [linha] = avaliarCriterios(CRITERIOS_RADIO_DISTAL, { 'tilt-dorsal': -12 }).linhas
    expect(apresentarMedida(linha)).toEqual({ rotulo: 'Inclinação volar', valor: 12 })
    expect(linha.fora).toBe(false)
  })
  it('só o rádio distal tem critério com fonte; os demais módulos ficam sem caixa', () => {
    expect(criteriosDe('radio-distal')).toBe(CRITERIOS_RADIO_DISTAL)
    for (const k of ['tornozelo', 'colo-femur', 'placa', 'joelho', 'quadril', 'pe']) expect(criteriosDe(k), k).toBeNull()
  })
  it('os limites do rádio distal são os mesmos do núcleo com fonte (AAOS/ASSH 2020) e o aviso é o pedido', () => {
    expect(condutaRadioDistalLimites()).toEqual({ tilt: 10, degrau: 2, encurtamento: 3 })
    const lim = Object.fromEntries(CRITERIOS_RADIO_DISTAL.criterios.map((c) => [c.id, c.limite]))
    expect(lim).toMatchObject({ tilt: 10, degrau: 2, gap: 2, encurtamento: 3 })
    expect(CRITERIOS_RADIO_DISTAL.fonte.pagina).toBe('22–23')
    expect(AVISO_CRITERIOS).toMatch(/^Isto não tem valor de indicação\. A decisão é avaliada caso a caso: idade, demanda funcional, lado dominante, qualidade óssea, lesões associadas, exame físico e preferência do paciente pesam tanto quanto a radiografia\.$/)
  })
})
