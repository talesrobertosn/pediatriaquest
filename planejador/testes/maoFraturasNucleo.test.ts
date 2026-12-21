import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { distanciaAReta } from '../../src/planejador/nucleo/olecrano'
import { compararContralateral, corticaisProximais, degrauEGap } from '../../src/planejador/nucleo/radioDistal'
import { anguloEntreEixoELinha } from '../../src/planejador/nucleo/supracondiliana'
import { fracaoSuperficie } from '../../src/planejador/nucleo/calcaneo'
import {
  anguloEntreFragmentos,
  comprimentoOsso,
  contarRotacaoClinica,
  deficitExtensorVahey,
  distanciaBordaEmDiametros,
  razaoTracoDiametro,
  referenciaAngulacao,
  REFERENCIAS_MAO_FRATURAS,
  type Dedo,
  type Eixo,
} from '../../src/planejador/nucleo/maoFraturas'

const v = vec

describe('maoFraturas: angulação do colo (anguloEntreEixoELinha reaproveitado)', () => {
  const diafise: Eixo = { prox: v(0, 0), dist: v(0, 300) }
  it('1: 45 graus', () => expect(anguloEntreEixoELinha(diafise, v(0, 300), v(70.711, 370.711))).toBeCloseTo(45, 3))
  it('2: 15 graus', () => expect(anguloEntreEixoELinha(diafise, v(0, 300), v(26.795, 400))).toBeCloseTo(15, 3))
})

describe('maoFraturas: angulação entre fragmentos', () => {
  it('3: 20 graus', () => expect(anguloEntreFragmentos(v(0, 0), v(0, 100), v(0, 100), v(36.397, 200))).toBeCloseTo(20, 3))
  it('4: paralelo dá 0', () => expect(anguloEntreFragmentos(v(0, 0), v(0, 100), v(5, 100), v(5, 200))).toBeCloseTo(0, 3))
  it('reta nula dá NaN', () => expect(anguloEntreFragmentos(v(0, 0), v(0, 0), v(0, 100), v(36.397, 200))).toBeNaN())
})

describe('maoFraturas: comprimento e encurtamento', () => {
  it('5: 250 px e 50 mm', () => {
    const r = comprimentoOsso(v(0, 0), v(0, 250), 0.2)
    expect(r.px).toBeCloseTo(250, 3)
    expect(r.mm).toBeCloseTo(50, 3)
  })
  it('sem escala o mm é NaN', () => expect(comprimentoOsso(v(0, 0), v(0, 250), Number.NaN).mm).toBeNaN())
  it('6: encurtamento contra o lado sadio', () => expect(compararContralateral({ mc5: 50 }, { mc5: 54 }).mc5).toBe(-4))
  it('7: recuo da cabeça à reta das cabeças vizinhas', () => {
    const r = distanciaAReta(v(200, 60), v(0, 0), v(100, 20), 0.2)
    expect(r.px).toBeCloseTo(19.612, 3)
    expect(r.mm).toBeCloseTo(3.922, 3)
  })
})

describe('maoFraturas: VAHEY', () => {
  it('8: 24 graus para 2 mm', () => expect(deficitExtensorVahey(2)).toBe(24))
  it('9: negativo conta como 0', () => expect(deficitExtensorVahey(-1)).toBe(0))
  it('NaN propaga', () => expect(deficitExtensorVahey(Number.NaN)).toBeNaN())
})

describe('maoFraturas: BENNETT (reaproveitadas)', () => {
  it('10: fragmento de 30% da superfície', () => expect(fracaoSuperficie(v(0, 0), v(100, 0), v(70, 0), v(100, 0))).toBeCloseTo(0.3, 3))
  it('11: degrau 3 mm e gap 2 mm', () => {
    const r = degrauEGap(v(0, 0), v(100, 0), v(70, 0), v(72, -3), 1)
    expect(r.gapMm).toBeCloseTo(2, 3)
    expect(r.degrauMm).toBeCloseTo(3, 3)
  })
})

describe('maoFraturas: fixação', () => {
  it('12: traço de 3 diâmetros', () => expect(razaoTracoDiametro(v(0, 0), v(0, 30), v(-5, 10), v(5, 10))).toBeCloseTo(3, 3))
  it('13: largura nula dá NaN', () => expect(razaoTracoDiametro(v(0, 0), v(0, 30), v(1, 1), v(1, 1))).toBeNaN())
  it('14: furo a 2 diâmetros da borda', () => expect(distanciaBordaEmDiametros(v(0, 0), v(-10, 4), v(10, 4), 2, 1)).toBeCloseTo(2, 3))
  it('15: sem escala dá NaN', () => expect(distanciaBordaEmDiametros(v(0, 0), v(-10, 4), v(10, 4), 2, Number.NaN)).toBeNaN())
  it('diâmetro não positivo ou borda nula dá NaN', () => {
    expect(distanciaBordaEmDiametros(v(0, 0), v(-10, 4), v(10, 4), 0, 1)).toBeNaN()
    expect(distanciaBordaEmDiametros(v(0, 0), v(1, 1), v(1, 1), 2, 1)).toBeNaN()
  })
  it('16: fio a 30 graus do eixo', () => expect(anguloEntreEixoELinha({ prox: v(0, 0), dist: v(0, 100) }, v(0, 0), v(57.735, 100))).toBeCloseTo(30, 3))
  it('17: corticais proximais', () => expect(corticaisProximais(2)).toBe(4))
})

describe('maoFraturas: tabela de referência por dedo', () => {
  it('18: 5º, colo, traz GR7 p. 235 de 50 a 60', () => {
    expect(referenciaAngulacao(5, 'colo').faixas).toContainEqual(expect.objectContaining({ fonte: 'GR7 p. 235', min: 50, max: 60 }))
  })
  it('colo do 5º traz também RW45 e o ponto crítico do GR7 p. 237', () => {
    const f = referenciaAngulacao(5, 'colo').faixas
    expect(f).toContainEqual(expect.objectContaining({ fonte: 'RW45', max: 50 }))
    expect(f).toContainEqual(expect.objectContaining({ fonte: 'GR7 p. 237', min: 60 }))
  })
  it('colo do 4º e do 2º/3º', () => {
    expect(referenciaAngulacao(4, 'colo').faixas).toContainEqual(expect.objectContaining({ fonte: 'GR7 p. 235', min: 30, max: 40 }))
    expect(referenciaAngulacao(2, 'colo').faixas).toContainEqual(expect.objectContaining({ fonte: 'GR7 p. 233 e 235', min: 10, max: 15 }))
    expect(referenciaAngulacao(3, 'colo').faixas).toEqual(referenciaAngulacao(2, 'colo').faixas)
  })
  it('diáfise por dedo', () => {
    expect(referenciaAngulacao(2, 'diafise').faixas).toContainEqual(expect.objectContaining({ fonte: 'RW45', max: 10 }))
    expect(referenciaAngulacao(4, 'diafise').faixas).toContainEqual(expect.objectContaining({ fonte: 'GR7 p. 241', min: 20, max: 30 }))
    expect(referenciaAngulacao(5, 'diafise').faixas).toContainEqual(expect.objectContaining({ fonte: 'GR7 p. 241', min: 30, max: 40 }))
    expect(referenciaAngulacao(5, 'diafise').faixas).toContainEqual(expect.objectContaining({ fonte: 'RW45', max: 45 }))
  })
  it('toda faixa traz fonte e texto, e nunca diz "aceitável"', () => {
    for (const d of [1, 2, 3, 4, 5] as Dedo[]) {
      for (const l of ['colo', 'diafise'] as const) {
        const f = referenciaAngulacao(d, l).faixas
        expect(f.length).toBeGreaterThan(0)
        for (const x of f) {
          expect(x.fonte.length).toBeGreaterThan(0)
          expect(x.texto).not.toMatch(/aceit[aá]vel/i)
          if (x.min !== undefined && x.max !== undefined) expect(x.min).toBeLessThanOrEqual(x.max)
        }
      }
    }
  })
  it('19: checklist de rotação clínica', () => {
    const r = contarRotacaoClinica({ sobreposicao: true, planoUnhas: null, naoApontaEscafoide: false })
    expect(r.sim).toBe(1)
    expect(r.desconhecidos).toBe(1)
  })
})

describe('maoFraturas: referências e invariância', () => {
  it('as referências nunca vêm revisadas, trazem fonte; sem fonte confirmada ou divergente, valor null', () => {
    for (const r of Object.values(REFERENCIAS_MAO_FRATURAS)) {
      expect(r.revisado).toBe(false)
      expect(r.fonte.length).toBeGreaterThan(0)
      if (r.fonte.startsWith('sem fonte confirmada')) expect(r.valor).toBeNull()
      if ('faixas' in r) {
        expect(r.valor).toBeNull()
        expect(r.faixas.length).toBeGreaterThan(1)
      }
    }
    expect(REFERENCIAS_MAO_FRATURAS.encurtamentoDiafiseMm.valor).toBeNull()
    expect(REFERENCIAS_MAO_FRATURAS.vaheyDeficitExtensorGrausPorMm.valor).toBe(12)
    expect(REFERENCIAS_MAO_FRATURAS.rotacaoCincoGrausUmCentimetroEMeio.valor).toBeNull()
  })

  const th = (37 * Math.PI) / 180
  const R = (p: Vec): Vec => ({
    x: p.x * Math.cos(th) - p.y * Math.sin(th) + 250,
    y: p.x * Math.sin(th) + p.y * Math.cos(th) - 80,
  })

  it('girar e transladar não muda ângulos, razões nem distâncias', () => {
    const e: Eixo = { prox: R(v(0, 0)), dist: R(v(0, 300)) }
    expect(anguloEntreEixoELinha(e, R(v(0, 300)), R(v(70.711, 370.711)))).toBeCloseTo(anguloEntreEixoELinha({ prox: v(0, 0), dist: v(0, 300) }, v(0, 300), v(70.711, 370.711)), 9)
    expect(anguloEntreFragmentos(R(v(0, 0)), R(v(0, 100)), R(v(0, 100)), R(v(36.397, 200)))).toBeCloseTo(anguloEntreFragmentos(v(0, 0), v(0, 100), v(0, 100), v(36.397, 200)), 9)
    const d = distanciaAReta(R(v(200, 60)), R(v(0, 0)), R(v(100, 20)), 0.2)
    expect(d.px).toBeCloseTo(19.612, 3)
    expect(d.px).toBeCloseTo(distanciaAReta(v(200, 60), v(0, 0), v(100, 20), 0.2).px, 9)
    expect(razaoTracoDiametro(R(v(0, 0)), R(v(0, 30)), R(v(-5, 10)), R(v(5, 10)))).toBeCloseTo(3, 9)
    expect(distanciaBordaEmDiametros(R(v(0, 0)), R(v(-10, 4)), R(v(10, 4)), 2, 1)).toBeCloseTo(2, 9)
  })
})
