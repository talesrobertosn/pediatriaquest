import { describe, it, expect } from 'vitest'
import { avisoTT, centrosPlacaTT, modelosTT, padraoTT, trocarModeloTT } from '../../src/planejador/nucleo/implantes/catalogo/transtrocanterica'
import { planejarTranstrocanterica } from '../../src/planejador/nucleo/autoImplante'
import { vec, dist } from '../../src/planejador/nucleo/geometria'
import { INICIAL_TT } from '../../src/planejador/modulos/ModuloTranstrocanterica'
import { hasteDe, perfilDhs } from '../../src/planejador/v2/fraturas/moldes'

const pontos = { ...INICIAL_TT, tuber: vec(40, 480), pontaTroc: vec(82, 330), cortLat: vec(57, 640) }
const mmPx = 25 / dist(pontos.calA, pontos.calB)

describe('Traumédica · catálogo do fêmur proximal', () => {
  it('contém seis hastes curtas e treze placas distintas', () => {
    expect(new Set(modelosTT.map(i => i.id)).size).toBe(19)
    expect(modelosTT.filter(i => i.tipo === 0)).toHaveLength(6)
    expect(modelosTT.filter(i => i.tipo === 1).map(i => i.comprimentoMm)).toEqual([62, 81, 100, 119, 138, 176, 214, 252, 290, 328, 366, 404, 442])
  })
  it.each(modelosTT)('preserva a seleção $id no molde e no plano', m => {
    const o = trocarModeloTT({ angulo: 125, cefalicoMm: 85, hasteProxMm: 16, folga: 3 }, m.id)
    expect(o.cefalicoMm).toBeUndefined()
    expect(o.hasteProxMm).toBeUndefined()
    expect(o.folga).toBeUndefined()
    expect(avisoTT(o)).toContain(String(m.id))
    const r = planejarTranstrocanterica(pontos, mmPx, { tipo: m.tipo === 1 ? 'dhs' : 'haste-curta', modeloTT: m.id, anguloGraus: 125 })
    expect(r.anguloGraus).toBe(m.angulo)
    expect(r.escolhas.find(e => e.rot === 'Ângulo')?.fonte).toContain(String(m.id))
    if (m.tipo === 0) {
      expect(r.hasteDiamMm).toBe(m.diametroMm)
      expect(hasteDe(o)).toMatchObject({ distMm: m.diametroMm, curtaMm: 170 })
      expect(m.parafusos).toEqual([80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130])
    } else {
      const centros = centrosPlacaTT(m)
      const { contorno } = perfilDhs(vec(0, 0), vec(0, m.comprimentoMm / mmPx), vec(10, 0), mmPx)
      const y = contorno.map(p => p.y), x = contorno.map(p => p.x)
      expect((Math.max(...y) - Math.min(...y)) * mmPx).toBeCloseTo(m.comprimentoMm)
      expect((Math.max(...x) - Math.min(...x)) * mmPx).toBeCloseTo(7)
      expect(centros).toHaveLength(m.furos)
      expect(r.furosPlaca).toBe(m.furos)
      expect(centros.every((x, i) => x > 0 && x < m.comprimentoMm && (!i || x - centros[i - 1] === 19))).toBe(true)
      expect(m.parafusos).toEqual([50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105])
    }
  })
  it('não atribui marca ao caso sem modelo nem limita a estimativa a um tamanho inexistente', () => {
    expect(avisoTT({ angulo: 135, hasteCurtaMm: 170 })).toBeUndefined()
    const r = planejarTranstrocanterica(pontos, mmPx * 3, { tipo: 'dhs', modeloTT: padraoTT(1) })
    expect(r.avisos.join(' ')).toContain('fora da tabela')
  })
})
