import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import {
  alturaAcimaDoSolo, anguloComSinal, anguloCostaBartani, anguloEntreEixos, anguloHaluxValgo, anguloHibbs, anguloInterfalangico,
  anguloIntermetatarsal, anguloMeary, coberturaTalonavicular, comprimentoRelativoM1M2, declinacaoTalus, desvioLateralQuinto, direcaoLateral,
  dmaa, GRAUS_HALUX_VALGO, pitchCalcaneo, REFERENCIAS_PE, SESAMOIDES_HARDY_CLAPHAM, talocalcaneoPerfil, type Eixo,
} from '../../src/planejador/nucleo/pe'

const v = vec
const rad = (g: number) => (g * Math.PI) / 180
/** eixo saindo de `o` na direção de `g` graus a partir de "para cima" (y negativo), girando para a direita (+x) */
const eixo = (o: Vec, g: number, comp = 100): Eixo => ({ prox: o, dist: v(o.x + Math.sin(rad(g)) * comp, o.y - Math.cos(rad(g)) * comp) })
// pé direito em AP, dedos para cima: lateral = +x
const LAT = v(1, 0)

describe('pe: ângulo com sinal', () => {
  it('desvio para o lado de referência é positivo, para o outro negativo', () => {
    expect(anguloComSinal(eixo(v(0, 0), 0), eixo(v(0, 0), 20), LAT)).toBeCloseTo(20, 6)
    expect(anguloComSinal(eixo(v(0, 0), 0), eixo(v(0, 0), -12), LAT)).toBeCloseTo(-12, 6)
  })
  it('espelhar a imagem e o lado de referência não muda o valor', () => {
    expect(anguloComSinal(eixo(v(0, 0), 0), eixo(v(0, 0), -20), v(-1, 0))).toBeCloseTo(20, 6)
  })
  it('eixos paralelos dão 0; degenerado ou lado paralelo dá NaN', () => {
    expect(anguloComSinal(eixo(v(0, 0), 5), eixo(v(30, 0), 5), LAT)).toBeCloseTo(0, 6)
    expect(anguloComSinal({ prox: v(1, 1), dist: v(1, 1) }, eixo(v(0, 0), 5), LAT)).toBeNaN()
    expect(anguloComSinal(eixo(v(0, 0), 0), eixo(v(0, 0), 5), v(0, -1))).toBeNaN()
    expect(anguloComSinal(eixo(v(0, 0), 0), eixo(v(0, 0), 5), v(0, 0))).toBeNaN()
  })
})

describe('pe: hálux valgo no AP', () => {
  // 1º metatarso desviado 10° para medial (varo), falange 25° para lateral, 2º metatarso reto
  const m1 = eixo(v(0, 300), -10, 120)
  const f1 = eixo(m1.dist, 25, 40)
  const m2 = eixo(v(40, 300), 0, 130)
  it('HVA = 35° (25 + 10)', () => expect(anguloHaluxValgo(m1, f1, LAT)).toBeCloseTo(35, 6))
  it('IMA 1–2 = 10°, positivo (divergentes)', () => expect(anguloIntermetatarsal(m1, m2, LAT)).toBeCloseTo(10, 6))
  it('IMA convergente sai negativo', () => expect(anguloIntermetatarsal(eixo(v(0, 0), 4), eixo(v(40, 0), 0), LAT)).toBeCloseTo(-4, 6))
  it('HVIA: distal 8° para lateral em relação à proximal', () => expect(anguloInterfalangico(eixo(v(0, 0), 20), eixo(v(0, -40), 28), LAT)).toBeCloseTo(8, 6))
  it('direção lateral da cabeça do 1º à do 5º', () => expect(direcaoLateral(v(10, 5), v(90, 15))).toEqual(v(80, 10)))
})

describe('pe: DMAA', () => {
  const m1 = eixo(v(0, 200), 0, 100) // eixo vertical, distal para cima
  it('superfície perpendicular ao eixo dá 0', () => expect(dmaa(m1, v(-10, 95), v(10, 95), LAT)).toBeCloseTo(0, 6))
  it('superfície voltada 12° para lateral dá +12', () => {
    // borda lateral mais proximal (y maior): a normal distal gira para lateral
    const t = Math.tan(rad(12)) * 20
    expect(dmaa(m1, v(-10, 95), v(10, 95 + t), LAT)).toBeCloseTo(12, 6)
  })
  it('voltada para medial dá negativo; a ordem das bordas importa só pelo lado', () => {
    const t = Math.tan(rad(7)) * 20
    expect(dmaa(m1, v(-10, 95 + t), v(10, 95), LAT)).toBeCloseTo(-7, 6)
  })
  it('bordas coincidentes dão NaN', () => expect(dmaa(m1, v(0, 95), v(0, 95), LAT)).toBeNaN())
})

describe('pe: bunionete', () => {
  it('IM 4–5 de 9°', () => expect(anguloIntermetatarsal(eixo(v(0, 0), 2), eixo(v(30, 0), 11), LAT)).toBeCloseTo(9, 6))
  it('desvio lateral do 5º de 4°', () => expect(desvioLateralQuinto(eixo(v(0, 0), 10), eixo(v(17, -98), 14, 20), LAT)).toBeCloseTo(4, 6))
})

describe('pe: comprimento relativo do 1º e do 2º metatarso', () => {
  it('eixos que se cruzam: Hardy-Clapham pela diferença dos raios', () => {
    // eixos cruzando em (0, 0): o 1º para cima-esquerda e o 2º para cima-direita, pontas a 100 e 95 do cruzamento
    const m1 = eixo(v(0, 0), -5, 100), m2 = eixo(v(0, 0), 5, 95)
    const r = comprimentoRelativoM1M2(m1, m2, m1.dist, m2.dist, 0.1)
    expect(r.hardyClapham.px).toBeCloseTo(5, 6)
    expect(r.hardyClapham.mm).toBeCloseTo(0.5, 6)
  })
  it('eixos paralelos: Hardy-Clapham NaN, projeção no 2º vale', () => {
    const m1 = eixo(v(0, 300), 0, 100), m2 = eixo(v(30, 300), 0, 100)
    const r = comprimentoRelativoM1M2(m1, m2, v(0, 197), v(30, 200), 0.2)
    expect(r.hardyClapham.px).toBeNaN()
    expect(r.projecao.px).toBeCloseTo(3, 6)
    expect(r.projecao.mm).toBeCloseTo(0.6, 6)
  })
  it('1º mais curto sai negativo', () => {
    const r = comprimentoRelativoM1M2(eixo(v(0, 300), 0), eixo(v(30, 300), 0), v(0, 210), v(30, 200), 1)
    expect(r.projecao.px).toBeCloseTo(-10, 6)
  })
})

describe('pe: cobertura talonavicular', () => {
  it('superfícies paralelas e navicular cobrindo tudo: 0° e 0%', () => {
    const r = coberturaTalonavicular(v(0, 0), v(40, 0), v(-2, -3), v(42, -3))
    expect(r.angulo).toBeCloseTo(0, 6)
    expect(r.descobertoPct).toBeCloseTo(0, 6)
  })
  it('navicular girado 20° e deslocado para lateral: 25% descoberto', () => {
    const n2 = v(10 + Math.cos(rad(20)) * 40, -Math.sin(rad(20)) * 40)
    const r = coberturaTalonavicular(v(0, 0), v(40, 0), v(10, 0), n2)
    expect(r.angulo).toBeCloseTo(20, 6)
    expect(r.descobertoPct).toBeCloseTo(25, 6)
  })
  it('degenerado dá NaN', () => expect(coberturaTalonavicular(v(0, 0), v(0, 0), v(1, 1), v(2, 2)).angulo).toBeNaN())
})

describe('pe: perfil com carga', () => {
  // perfil de pé direito: frente (dedos) à direita (+x), planta para baixo (+y); solo em y = 0
  const solo: [Vec, Vec] = [v(0, 0), v(200, 0)]
  const plantar = v(0, 1)
  it('Meary: tálus para baixo 25°, 1º metatarso para baixo 20°: −5° (ápice plantar, padrão do plano)', () => {
    const talus: Eixo = { prox: v(0, -60), dist: v(Math.cos(rad(25)) * 50, -60 + Math.sin(rad(25)) * 50) }
    const m1: Eixo = { prox: v(80, -30), dist: v(80 + Math.cos(rad(20)) * 60, -30 + Math.sin(rad(20)) * 60) }
    expect(anguloMeary(talus, m1, plantar)).toBeCloseTo(-5, 6)
    expect(declinacaoTalus(talus, ...solo)).toBeCloseTo(25, 6)
  })
  it('Meary: 1º metatarso mais para baixo que o tálus dá + (ápice dorsal, padrão do cavo)', () => {
    const talus: Eixo = { prox: v(0, -60), dist: v(50, -60) }
    const m1: Eixo = { prox: v(80, -30), dist: v(80 + Math.cos(rad(15)) * 60, -30 + Math.sin(rad(15)) * 60) }
    expect(anguloMeary(talus, m1, plantar)).toBeCloseTo(15, 6)
  })
  it('pitch do calcâneo de 22°', () => {
    const tub = v(10, -2), ant = v(10 + Math.cos(rad(22)) * 70, -2 - Math.sin(rad(22)) * 70)
    expect(pitchCalcaneo(tub, ant, ...solo)).toBeCloseTo(22, 6)
    expect(pitchCalcaneo(ant, tub, solo[1], solo[0])).toBeCloseTo(22, 6)
  })
  it('talocalcâneo no perfil e Hibbs pelas direções', () => {
    const tub = v(0, 0), ant = v(Math.cos(rad(20)) * 70, -Math.sin(rad(20)) * 70) // calcâneo sobe 20°
    const talus: Eixo = { prox: v(30, -60), dist: v(30 + Math.cos(rad(15)) * 50, -60 + Math.sin(rad(15)) * 50) } // desce 15°
    expect(talocalcaneoPerfil(talus, tub, ant)).toBeCloseTo(35, 6)
    const m1: Eixo = { prox: v(100, -40), dist: v(100 + Math.cos(rad(25)) * 60, -40 + Math.sin(rad(25)) * 60) } // desce 25°
    expect(anguloHibbs(tub, ant, m1)).toBeCloseTo(45, 6)
    expect(anguloEntreEixos(talus, { prox: v(0, 0), dist: v(0, 0) })).toBeNaN()
  })
  it('Costa-Bartani de 125° pelo vértice', () => {
    const vt = v(0, 0), a = v(-100, 0), b = v(Math.cos(rad(55)) * 100, Math.sin(rad(55)) * 100)
    expect(anguloCostaBartani(vt, a, b)).toBeCloseTo(125, 6)
    expect(anguloCostaBartani(vt, vt, b)).toBeNaN()
  })
  it('altura acima do solo com sinal pelo dorso, e abaixo do solo negativa', () => {
    expect(alturaAcimaDoSolo(v(90, -25), ...solo, v(50, -80), 0.2).px).toBeCloseTo(25, 6)
    expect(alturaAcimaDoSolo(v(90, -25), ...solo, v(50, -80), 0.2).mm).toBeCloseTo(5, 6)
    expect(alturaAcimaDoSolo(v(90, 4), ...solo, v(50, -80), 1).px).toBeCloseTo(-4, 6)
    expect(alturaAcimaDoSolo(v(90, 4), solo[1], solo[0], v(50, -80), 1).px).toBeCloseTo(-4, 6)
    expect(alturaAcimaDoSolo(v(90, 4), ...solo, v(50, 0), 1).px).toBeNaN()
  })
})

describe('pe: referências e ajudas', () => {
  it('toda referência tem fonte e nenhuma está revisada', () => {
    for (const r of Object.values(REFERENCIAS_PE)) {
      expect(r.faixas.length).toBeGreaterThan(0)
      for (const f of r.faixas) expect(f.fonte.length).toBeGreaterThan(5)
      expect(r.revisado).toBe(false)
    }
  })
  it('gradação do hálux valgo em 3 graus e sesamoides em 7 posições', () => {
    expect(GRAUS_HALUX_VALGO.map((g) => g.grau)).toEqual(['Leve', 'Moderado', 'Grave'])
    expect(SESAMOIDES_HARDY_CLAPHAM.map((s) => s.pos)).toEqual(['1', '2', '3', '4', '5', '6', '7'])
  })
})
