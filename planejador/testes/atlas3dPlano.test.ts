import { describe, expect, it } from 'vitest'
import { LIMITES_ATLAS } from '../../src/planejador/modulos/Modulo3D'
import { valoresValidos } from '../../src/planejador/nucleo/valoresSessao'
import { lerPlano, montarPlano, serializarPlano, type EsperadoPlano } from '../../src/planejador/nucleo/planoBancada'

const esp = (modo: 'atj' | 'schatzker'): EsperadoPlano => ({
  modulo: 'atlas-3d', nomeModulo: 'Ossos 3D', caso: modo === 'atj' ? 'atlas-atj' : 'atlas-schatzker', nomeCaso: modo, lado: 'D', marcos: [],
  numeros: LIMITES_ATLAS[modo].numeros, opcoes: LIMITES_ATLAS[modo].opcoes,
})
const ATJ = { numeros: { femurDistal: 9, tibia: 10 }, opcoes: { componentes: 'sim' } }

describe('plano dos ossos 3D', () => {
  it('ATJ: ida e volta com espessuras e componentes', () => {
    const v = { marcos: {}, numeros: { femurDistal: 11.5, tibia: 8 }, opcoes: { componentes: 'nao' } }
    const r = lerPlano(serializarPlano(montarPlano(esp('atj'), v)), esp('atj'))
    expect(r.ok && [r.plano.numeros, r.plano.opcoes]).toEqual([v.numeros, v.opcoes])
  })
  it('um caso não abre no outro, e nada fora das faixas dos controles entra', () => {
    const p = montarPlano(esp('atj'), { marcos: {}, ...ATJ })
    expect(lerPlano(serializarPlano(p), esp('schatzker')).ok).toBe(false)
    expect(lerPlano(serializarPlano({ ...p, numeros: { femurDistal: 41, tibia: 10 } }), esp('atj')).ok).toBe(false)
    expect(lerPlano(serializarPlano({ ...p, opcoes: { componentes: 'talvez' } }), esp('atj')).ok).toBe(false)
    expect(lerPlano(serializarPlano({ ...p, lado: 'E' }), esp('atj')).ok).toBe(false)
  })
  it('Schatzker: redução entre 0 e 1', () => {
    expect(valoresValidos({ numeros: { reducao: 0.4 }, opcoes: {} }, LIMITES_ATLAS.schatzker)).toBe(true)
    expect(valoresValidos({ numeros: { reducao: 1.2 }, opcoes: {} }, LIMITES_ATLAS.schatzker)).toBe(false)
  })
})
