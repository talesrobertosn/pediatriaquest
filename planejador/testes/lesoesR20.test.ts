import { describe, expect, it } from 'vitest'
import { vec as v } from '../../src/planejador/nucleo/geometria'
import { comparacaoCC, desvioVerticalAC, faixaAumentoCC, larguraArticularAC, REFERENCIAS_AC } from '../../src/planejador/nucleo/acromioclavicular'
import { alturaCoronoide, fracaoSuperficie, linhaRadiocapitelar, REFERENCIAS_COTOVELO } from '../../src/planejador/nucleo/cotovelo'
import {
  alinhamentoSegundoMetatarso, diastaseLisfranc, distanciaAoLongo, REFERENCIAS_PE_TRAUMA, tracoQuintoMetatarso,
} from '../../src/planejador/nucleo/peTrauma'

const gir = (g: number) => {
  const r = (g * Math.PI) / 180
  return (p: { x: number; y: number }) => v(p.x * Math.cos(r) - p.y * Math.sin(r), p.x * Math.sin(r) + p.y * Math.cos(r))
}

describe('acromioclavicular', () => {
  it('compara a distância coracoclavicular com o outro lado', () => {
    const c = comparacaoCC(v(0, 0), v(0, 30), v(100, 0), v(100, 12), 0.5)
    expect(c.lesado.mm).toBeCloseTo(15, 9)
    expect(c.sadio.mm).toBeCloseTo(6, 9)
    expect(c.aumentoPct).toBeCloseTo(150, 9)
    expect(c.razao).toBeCloseTo(2.5, 9)
  })
  it('mede o desvio vertical em larguras da clavícula (positivo: clavícula acima)', () => {
    // clavícula de 10 px de largura; borda superior em y = 0; acrômio (borda superior) em y = 15
    const d = desvioVerticalAC(v(0, 0), v(0, 10), v(5, 15), 0.2)
    expect(d.px).toBeCloseTo(15, 9)
    expect(d.larguras).toBeCloseTo(1.5, 9)
    expect(d.mm).toBeCloseTo(3, 9)
    // clavícula abaixo do acrômio: negativo
    expect(desvioVerticalAC(v(0, 0), v(0, 10), v(5, -6), 1).larguras).toBeCloseTo(-0.6, 9)
  })
  it('o desvio não depende da rotação da imagem', () => {
    const r = gir(17)
    expect(desvioVerticalAC(r(v(0, 0)), r(v(0, 10)), r(v(5, 15)), 1).larguras).toBeCloseTo(1.5, 9)
  })
  it('dá NaN com largura nula e mede o espaço articular', () => {
    expect(desvioVerticalAC(v(0, 0), v(0, 0), v(5, 15), 1).larguras).toBeNaN()
    expect(larguraArticularAC(v(0, 0), v(3, 4), 2).mm).toBeCloseTo(10, 9)
  })
  it('faixas do aumento só para a ajuda (Rockwood)', () => {
    expect(faixaAumentoCC(-5)).toBe('normal')
    expect(faixaAumentoCC(10)).toBe('ate25')
    expect(faixaAumentoCC(60)).toBe('25a100')
    expect(faixaAumentoCC(150)).toBe('100a300')
    expect(faixaAumentoCC(400)).toBe('acima300')
    expect(faixaAumentoCC(NaN)).toBeNull()
    expect(REFERENCIAS_AC.distanciaCCMm.faixa).toEqual([11, 13])
  })
})

describe('cotovelo', () => {
  const capitulo = [v(110, 0), v(100, 10), v(90, 0), v(100, -10)] // centro (100, 0), raio 10
  it('linha radiocapitelar: centro do capítulo sobre o eixo do rádio', () => {
    const l = linhaRadiocapitelar(v(100, 100), v(100, 50), capitulo, 0.5)!
    expect(l.desvioPx).toBeCloseTo(0, 6)
    expect(l.cruza).toBe(true)
  })
  it('linha radiocapitelar: eixo que passa fora do capítulo (luxação)', () => {
    const l = linhaRadiocapitelar(v(115, 100), v(115, 50), capitulo, 0.5)!
    expect(l.desvioPx).toBeCloseTo(15, 6)
    expect(l.desvioMm).toBeCloseTo(7.5, 6)
    expect(l.fracaoRaio).toBeCloseTo(1.5, 6)
    expect(l.cruza).toBe(false)
  })
  it('linha radiocapitelar: null sem eixo ou com pontos colineares', () => {
    expect(linhaRadiocapitelar(v(0, 0), v(0, 0), capitulo, 1)).toBeNull()
    expect(linhaRadiocapitelar(v(0, 0), v(0, 10), [v(0, 0), v(1, 1), v(2, 2)], 1)).toBeNull()
  })
  it('porcentagem da superfície da cabeça', () => {
    expect(fracaoSuperficie(v(0, 0), v(6, 0), v(0, 10), v(20, 10))).toBeCloseTo(30, 9)
    expect(fracaoSuperficie(v(0, 0), v(6, 0), v(0, 10), v(0, 10))).toBeNaN()
  })
  it('altura do coronoide (Regan e Morrey)', () => {
    // base em y = 0; ponta a 20 px; traço a 12 px: fragmento de 8 px = 40%
    const a = alturaCoronoide(v(0, 0), v(50, 0), v(30, -20), v(25, -12), 0.5)
    expect(a.alturaMm).toBeCloseTo(10, 9)
    expect(a.fragmentoMm).toBeCloseTo(4, 9)
    expect(a.pct).toBeCloseTo(40, 9)
    expect(alturaCoronoide(v(0, 0), v(0, 0), v(30, -20), v(25, -12), 1).pct).toBeNaN()
    expect(REFERENCIAS_COTOVELO.coronoideReganMorreyPct.valor).toBe(50)
  })
})

describe('pé: trauma', () => {
  const eixo2 = { prox: v(0, 100), dist: v(0, 0) } // 2º metatarso vertical, distal para cima
  it('diástase de Lisfranc perpendicular ao eixo do 2º', () => {
    expect(diastaseLisfranc(v(-10, 90), v(-6, 95), eixo2, 0.5).mm).toBeCloseTo(2, 9)
    // sem eixo: distância direta
    expect(diastaseLisfranc(v(0, 0), v(3, 4), { prox: v(0, 0), dist: v(0, 0) }, 1).mm).toBeCloseTo(5, 9)
  })
  it('alinhamento do 2º com o cuneiforme intermédio, com sinal para o lateral', () => {
    // lateral à direita (+x): base do 2º 3 px para a direita do cuneiforme
    const a = alinhamentoSegundoMetatarso(v(3, 100), v(0, 110), eixo2, v(50, 100), 1)
    expect(a.mm).toBeCloseTo(3, 9)
    // espelhado: lateral à esquerda, o mesmo desvio lateral continua positivo
    const b = alinhamentoSegundoMetatarso(v(-3, 100), v(0, 110), eixo2, v(-50, 100), 1)
    expect(b.mm).toBeCloseTo(3, 9)
  })
  it('traço da base do 5º contado da articulação 4-5', () => {
    const e5 = { prox: v(0, 100), dist: v(0, 0) }
    expect(tracoQuintoMetatarso(e5, v(5, 80), v(0, 70), 1).mm).toBeCloseTo(10, 9)
    expect(tracoQuintoMetatarso(e5, v(5, 80), v(0, 90), 1).mm).toBeCloseTo(-10, 9)
  })
  it('distância ao longo de um eixo', () => {
    expect(distanciaAoLongo({ prox: v(0, 0), dist: v(0, 10) }, v(0, 5), v(4, 25), 0.5).mm).toBeCloseTo(10, 9)
    expect(distanciaAoLongo({ prox: v(0, 0), dist: v(0, 0) }, v(0, 5), v(4, 25), 0.5).mm).toBeNaN()
    expect(REFERENCIAS_PE_TRAUMA.diastaseLisfrancMm.valor).toBe(2)
  })
})
