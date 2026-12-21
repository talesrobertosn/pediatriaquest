import { describe, expect, it } from 'vitest'
import { discutirCondutaRD, type DadosCondutaRD } from '../../src/planejador/nucleo/condutaRadioDistal'
const completo = (): DadosCondutaRD => ({ idade: 45, demanda: 'moderada', aguda: true, aposReducao: true, contextoComplexo: false,
  revisados: true, encurtamentoRadialMm: 2, referenciaEncurtamento: 'contralateral', tiltDorsalGraus: 5, degrauArticularMm: 1, deslocamentoArticularMm: 1,
  apDisponivel: true, perfilDisponivel: true, calibracaoConfirmada: true })
describe('discussão bibliográfica do rádio distal', () => {
  it('não decide tratamento a partir de dados ausentes', () => {
    expect(discutirCondutaRD({ revisados: false, apDisponivel: false, perfilDisponivel: false, calibracaoConfirmada: false }).estado).toBe('incompleto')
  })
  it('mantém igualdade aos limites distinta de excedê-los', () => {
    const r = discutirCondutaRD({ ...completo(), encurtamentoRadialMm: 3, tiltDorsalGraus: 10, degrauArticularMm: 2 })
    expect(r.estado).toBe('discutir-conservador'); expect(r.criterios.every((c) => c.excedido === false)).toBe(true)
  })
  it.each([{ encurtamentoRadialMm: 3.01 }, { tiltDorsalGraus: 10.01 }, { degrauArticularMm: 2.01 }])('um critério pós-redução abre discussão, não indicação automática: %j', (m) => {
    expect(discutirCondutaRD({ ...completo(), ...m }).estado).toBe('discutir-fixacao')
  })
  it.each([{ revisados: false }, { aposReducao: false }, { perfilDisponivel: false }, { apDisponivel: false },
    { calibracaoConfirmada: false }, { referenciaEncurtamento: undefined }, { degrauArticularMm: undefined },
    { encurtamentoRadialMm: NaN }, { tiltDorsalGraus: Infinity }, { demanda: undefined }])('não transforma lacunas em redução aceitável: %j', (m) => {
    expect(discutirCondutaRD({ ...completo(), ...m }).estado).toBe('incompleto')
  })
  it('tilt volar não é convertido em inclinação dorsal por valor absoluto', () => {
    expect(discutirCondutaRD({ ...completo(), tiltDorsalGraus: -20 }).criterios.find((c) => c.id === 'tilt')?.excedido).toBe(false)
  })
  it('idade de 65 anos não é proibição de cirurgia nem decisão conservadora automática', () => {
    expect(discutirCondutaRD({ ...completo(), idade: 65, demanda: 'alta', tiltDorsalGraus: 30 }).estado).toBe('individualizar')
  })
  it('padrão complexo não é liberado pela normalidade de três números', () => {
    expect(discutirCondutaRD({ ...completo(), contextoComplexo: true }).estado).toBe('individualizar')
  })
  it.each([{ idade: 14 }, { aguda: false }])('respeita população e fase da diretriz: %j', (m) => {
    expect(discutirCondutaRD({ ...completo(), ...m }).estado).toBe('fora-do-escopo')
  })
  it.each([{ idade: 16 }, { idade: 65 }, { aposReducao: false }, { aguda: false }, { contextoComplexo: true }])('não compara limites fora da população e do momento aplicáveis: %j', (m) => {
    const r = discutirCondutaRD({ ...completo(), tiltDorsalGraus: 10.01, ...m })
    expect(r.criterios.every((c) => c.excedido === undefined)).toBe(true)
  })
  it('deslocamento articular excedido também abre discussão mesmo com degrau pequeno', () => {
    expect(discutirCondutaRD({ ...completo(), degrauArticularMm: 0.5, deslocamentoArticularMm: 3 }).estado).toBe('discutir-fixacao')
  })
  it('degrau não excedido sem medida de deslocamento mantém avaliação incompleta', () => {
    expect(discutirCondutaRD({ ...completo(), deslocamentoArticularMm: undefined }).estado).toBe('incompleto')
  })
  it('não possui regra que impute encurtamento de altura absoluta ou variância ulnar', () => {
    const r = discutirCondutaRD({ ...completo(), encurtamentoRadialMm: undefined })
    expect(r.criterios[0].valor).toBeUndefined(); expect(r.estado).toBe('incompleto')
  })
})
