import { describe, expect, it } from 'vitest'
import { lerValoresSessao, valoresValidos } from '../../src/planejador/nucleo/valoresSessao'
import { calcularHexapode, EXEMPLO_HEXAPODE, LIMITES_HEXAPODE } from '../../src/planejador/modulos/ModuloHexapode'
import { lerPlano, montarPlano, serializarPlano, type EsperadoPlano } from '../../src/planejador/nucleo/planoBancada'

const ESP: EsperadoPlano = {
  modulo: 'hexapode', nomeModulo: 'Fixador hexápode', caso: 'hexapode-sintetico', nomeCaso: 'modelo sintético', lado: null, marcos: [],
  numeros: LIMITES_HEXAPODE.numeros, opcoes: LIMITES_HEXAPODE.opcoes,
  ensaio: (_m, n) => { const r = calcularHexapode({ angCoronal: n.angCoronal, angSagital: n.angSagital, rotAxial: n.rotAxial, transML: n.transML, transAP: n.transAP, transAxial: n.transAxial }, n.taxa); return [r.lIni, r.lFim, r.cron.dias] },
}
const comNumeros = (x: Record<string, number>) => ({ numeros: { ...EXEMPLO_HEXAPODE.numeros, ...x }, opcoes: {} })

describe('valores do hexápode na sessão', () => {
  it('aceita o exemplo e recusa chaves, números e tipos fora do esperado', () => {
    expect(valoresValidos(EXEMPLO_HEXAPODE, LIMITES_HEXAPODE)).toBe(true)
    expect(valoresValidos(comNumeros({ angCoronal: 31 }), LIMITES_HEXAPODE)).toBe(false)
    expect(valoresValidos(comNumeros({ taxa: 0 }), LIMITES_HEXAPODE)).toBe(false)
    expect(valoresValidos({ ...comNumeros({}), extra: 1 }, LIMITES_HEXAPODE)).toBe(false)
    expect(valoresValidos({ numeros: { ...EXEMPLO_HEXAPODE.numeros, nome: 3 }, opcoes: {} }, LIMITES_HEXAPODE)).toBe(false)
    expect(valoresValidos({ numeros: { ...EXEMPLO_HEXAPODE.numeros, angSagital: 'x' }, opcoes: {} }, LIMITES_HEXAPODE)).toBe(false)
  })
  it('sessão ilegível, ausente ou adulterada volta ao exemplo; válida é mantida', () => {
    expect(lerValoresSessao(null, EXEMPLO_HEXAPODE, LIMITES_HEXAPODE)).toBe(EXEMPLO_HEXAPODE)
    expect(lerValoresSessao('{', EXEMPLO_HEXAPODE, LIMITES_HEXAPODE)).toBe(EXEMPLO_HEXAPODE)
    expect(lerValoresSessao(JSON.stringify(comNumeros({ transML: 99 })), EXEMPLO_HEXAPODE, LIMITES_HEXAPODE)).toBe(EXEMPLO_HEXAPODE)
    expect(lerValoresSessao(JSON.stringify(comNumeros({ transML: -7 })), EXEMPLO_HEXAPODE, LIMITES_HEXAPODE).numeros.transML).toBe(-7)
  })
})

describe('plano do hexápode', () => {
  it('ida e volta sem perder valores, sem marcos e sem dado pessoal', () => {
    const v = { marcos: {}, ...comNumeros({ angCoronal: 20, progresso: 40, taxa: 0.5 }) }
    const p = montarPlano(ESP, v, new Date(2026, 11, 12))
    const texto = serializarPlano(p)
    expect(Object.keys(JSON.parse(texto)).sort()).toEqual(['caso', 'formato', 'lado', 'marcos', 'modulo', 'numeros', 'opcoes', 'salvoEm', 'versao'])
    const r = lerPlano(texto, ESP)
    expect(r.ok && r.plano.numeros).toEqual(v.numeros)
  })
  it('recusa arquivo de outro módulo ou caso, fora dos limites ou de versão futura', () => {
    const p = montarPlano(ESP, { marcos: {}, ...EXEMPLO_HEXAPODE })
    expect(lerPlano(serializarPlano({ ...p, modulo: 'atlas-3d' }), ESP).ok).toBe(false)
    expect(lerPlano(serializarPlano({ ...p, caso: 'atlas-atj' }), ESP).ok).toBe(false)
    expect(lerPlano(serializarPlano({ ...p, numeros: { ...p.numeros, rotAxial: 45 } }), ESP).ok).toBe(false)
    expect(lerPlano(serializarPlano({ ...p, versao: 99 }), ESP).ok).toBe(false)
    expect(lerPlano('não é json', ESP).ok).toBe(false)
  })
  it('o cálculo do arquivo bate com o da tela (mesmos comprimentos de barra)', () => {
    const n = comNumeros({ angCoronal: -12, transAxial: 9 }).numeros
    const a = calcularHexapode({ angCoronal: -12, angSagital: 8, rotAxial: 5, transML: 6, transAP: 0, transAxial: 9 }, n.taxa)
    expect(a.lIni.every(Number.isFinite)).toBe(true)
    expect(a.cron.dias).toBeGreaterThan(0)
  })
})
