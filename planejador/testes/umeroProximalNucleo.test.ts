import { describe, expect, it } from 'vitest'
import { ajustarCirculo, vec, type Vec } from '../../src/planejador/nucleo/geometria'
import {
  alturaCabecaTuberculo,
  angulacaoNeer,
  anguloCabecaDiafise,
  cabecaPorCirculo,
  comprimentoDescritoPelaFonte,
  contarPartesNeer,
  deslocamento,
  desvioDobradica,
  distanciaAcromioCabeca,
  distanciaPlacaTuberculo,
  distanciaPontaSubcondral,
  espessuraCorticalSomada,
  extensaoMetafisaria,
  parafusoCalcar,
  REFERENCIAS_UMERO_PROXIMAL,
  translacaoCabecaDiafise,
  type Eixo,
} from '../../src/planejador/nucleo/umeroProximal'

const v = vec
const U: Eixo = { prox: v(300, 300), dist: v(300, 700) }
const circ = () => ajustarCirculo([v(325, 250), v(200, 125), v(75, 250)])

describe('umeroProximal: ângulo cabeça-diáfise e angulação de Neer', () => {
  it('1: 135', () => expect(anguloCabecaDiafise(U, v(350, 250), v(250, 350), v(250, 250))).toBeCloseTo(135, 3))
  it('2: 90 (varo)', () => expect(anguloCabecaDiafise(U, v(250, 250), v(250, 350), v(200, 300))).toBeCloseTo(90, 3))
  it('3: 180 (valgo)', () => expect(anguloCabecaDiafise(U, v(350, 300), v(250, 300), v(300, 250))).toBeCloseTo(180, 3))
  it('4: 130', () => {
    expect(anguloCabecaDiafise(U, v(292.139, 261.698), v(227.861, 338.302), v(214.037, 261.433))).toBeCloseTo(130, 2)
  })
  it('5: trocar coloSup e coloInf não muda (a orientação vem da cabeça)', () => {
    expect(anguloCabecaDiafise(U, v(250, 350), v(350, 250), v(250, 250))).toBeCloseTo(135, 3)
  })
  it('6: colo degenerado dá NaN', () => expect(anguloCabecaDiafise(U, v(250, 350), v(250, 350), v(250, 250))).toBeNaN())
  it('eixo degenerado dá NaN', () => {
    expect(anguloCabecaDiafise({ prox: v(1, 1), dist: v(1, 1) }, v(350, 250), v(250, 350), v(250, 250))).toBeNaN()
  })
  it('7: varo de 45', () => expect(angulacaoNeer(90, 135)).toEqual({ graus: 45, sentido: 'varo' }))
  it('8: valgo de 45', () => expect(angulacaoNeer(180, 135)).toEqual({ graus: 45, sentido: 'valgo' }))
  it('9: contralateral', () => expect(angulacaoNeer(150, 132)).toEqual({ graus: 18, sentido: 'valgo' }))
  it('igual e NaN', () => {
    expect(angulacaoNeer(135, 135)).toEqual({ graus: 0, sentido: 'neutro' })
    expect(angulacaoNeer(Number.NaN, 135).graus).toBeNaN()
  })
})

describe('umeroProximal: alturas e deslocamentos', () => {
  it('10: tubérculo 9 mm abaixo', () => {
    const r = alturaCabecaTuberculo(U, v(260, 250), v(330, 295), 0.2)
    expect(r.px).toBeCloseTo(45, 3)
    expect(r.mm).toBeCloseTo(9, 3)
  })
  it('11: tubérculo acima da cabeça', () => expect(alturaCabecaTuberculo(U, v(260, 250), v(330, 225), 0.2).mm).toBeCloseTo(-5, 3))
  it('altura com eixo degenerado dá NaN', () => {
    expect(alturaCabecaTuberculo({ prox: v(1, 1), dist: v(1, 1) }, v(0, 0), v(1, 1), 0.2).px).toBeNaN()
  })
  it('12: desvio axial', () => {
    const r = deslocamento(U, v(330, 295), v(330, 245), 0.2)
    expect(r.totalMm).toBeCloseTo(10, 3)
    expect(r.axialMm).toBeCloseTo(-10, 3)
    expect(r.transversalMm).toBeCloseTo(0, 3)
  })
  it('13: desvio oblíquo', () => {
    const r = deslocamento(U, v(330, 295), v(360, 255), 0.2)
    expect(r.totalMm).toBeCloseTo(10, 3)
    expect(r.axialMm).toBeCloseTo(-8, 3)
    expect(r.transversalMm).toBeCloseTo(-6, 3)
    expect(r.totalPx).toBeCloseTo(50, 3)
  })
  it('deslocamento com eixo degenerado: só o total vale', () => {
    const r = deslocamento({ prox: v(1, 1), dist: v(1, 1) }, v(0, 0), v(3, 4), 0.2)
    expect(r.totalMm).toBeCloseTo(1, 3)
    expect(r.axialMm).toBeNaN()
    expect(r.transversalMm).toBeNaN()
  })
  it('14: translação com contato', () => {
    const r = translacaoCabecaDiafise(U, v(250, 400), v(270, 410), v(260, 410), v(340, 410), 0.2)
    expect(r.px).toBeCloseTo(20, 3)
    expect(r.mm).toBeCloseTo(4, 3)
    expect(r.fracao).toBeCloseTo(0.25, 3)
  })
  it('15: translação sem contato', () => {
    const r = translacaoCabecaDiafise(U, v(250, 400), v(350, 410), v(260, 410), v(340, 410), 0.2)
    expect(r.mm).toBeCloseTo(20, 3)
    expect(r.fracao).toBeCloseTo(1.25, 3)
  })
  it('16: sem largura, fração NaN', () => {
    const r = translacaoCabecaDiafise(U, v(250, 400), v(270, 410), null, null, 0.2)
    expect(r.mm).toBeCloseTo(4, 3)
    expect(r.fracao).toBeNaN()
  })
})

describe('umeroProximal: calcar, dobradiça, cortical, acrômio', () => {
  it('17: 8 mm', () => {
    const r = extensaoMetafisaria(v(250, 350), v(250, 390), 0.2)
    expect(r.px).toBeCloseTo(40, 3)
    expect(r.mm).toBeCloseTo(8, 3)
  })
  it('18: 10 mm', () => {
    const r = extensaoMetafisaria(v(250, 350), v(280, 390), 0.2)
    expect(r.px).toBeCloseTo(50, 3)
    expect(r.mm).toBeCloseTo(10, 3)
  })
  it('19: dobradiça 2,4 mm', () => {
    const r = desvioDobradica(v(250, 400), v(250, 600), v(238, 390), 0.2)
    expect(r.px).toBeCloseTo(12, 3)
    expect(r.mm).toBeCloseTo(2.4, 3)
  })
  it('dobradiça com reta degenerada dá NaN', () => expect(desvioDobradica(v(1, 1), v(1, 1), v(0, 0), 0.2).px).toBeNaN())
  it('20: cortical somada', () => {
    const niveis: [Vec, Vec, Vec, Vec][] = [
      [v(100, 0), v(120, 0), v(300, 0), v(285, 0)],
      [v(100, 50), v(118, 50), v(300, 50), v(287, 50)],
    ]
    expect(espessuraCorticalSomada(niveis, 0.1)).toBeCloseTo(3.3, 3)
  })
  it('21: lista vazia dá NaN', () => expect(espessuraCorticalSomada([], 0.1)).toBeNaN())
  it('22: acrômio-cabeça', () => {
    const r = distanciaAcromioCabeca(v(300, 100), v(300, 160), 0.2)
    expect(r.px).toBeCloseTo(60, 3)
    expect(r.mm).toBeCloseTo(12, 3)
  })
})

describe('umeroProximal: círculo, ponta e parafusos', () => {
  it('23: círculo da cabeça', () => {
    const r = cabecaPorCirculo([v(325, 250), v(200, 125), v(75, 250)], 0.2)!
    expect(r.circulo.centro.x).toBeCloseTo(200, 3)
    expect(r.circulo.centro.y).toBeCloseTo(250, 3)
    expect(r.circulo.raio).toBeCloseTo(125, 3)
    expect(r.raioMm).toBeCloseTo(25, 3)
  })
  it('24: menos de 3 pontos dá null, e colineares também', () => {
    expect(cabecaPorCirculo([v(0, 0), v(1, 1)], 0.2)).toBeNull()
    expect(cabecaPorCirculo([v(0, 0), v(1, 1), v(2, 2)], 0.2)).toBeNull()
  })
  it('25: ponta dentro da cabeça', () => {
    const r = distanciaPontaSubcondral(circ(), v(300, 250), 0.2)
    expect(r.px).toBeCloseTo(25, 3)
    expect(r.mm).toBeCloseTo(5, 3)
  })
  it('26: ponta além do subcondral na projeção', () => expect(distanciaPontaSubcondral(circ(), v(330, 250), 0.2).mm).toBeCloseTo(-1, 3))
  it('27: sem cimento', () => expect(comprimentoDescritoPelaFonte(42, false)).toBe(38))
  it('28: com cimento', () => expect(comprimentoDescritoPelaFonte(42, true)).toBe(36))
  it('29: parafuso do calcar no quadrante inferomedial', () => {
    const r = parafusoCalcar(circ(), U, v(340, 330), v(130, 330), 0.2)
    expect(r.inferomedial).toBe(true)
    expect(r.distanciaSubcondralMm).toBeCloseTo(3.74, 2)
  })
  it('30: ponta acima do centro não é inferomedial', () => {
    const r = parafusoCalcar(circ(), U, v(340, 330), v(170, 200), 0.2)
    expect(r.inferomedial).toBe(false)
    expect(r.distanciaSubcondralMm).toBeCloseTo(13.338, 3)
  })
  it('31: espelhado', () => {
    const c = ajustarCirculo([v(525, 250), v(400, 125), v(275, 250)])
    expect(parafusoCalcar(c, U, v(260, 330), v(470, 330), 0.2).inferomedial).toBe(true)
  })
  it('lado indefinido ou eixo degenerado: inferomedial false, distância vale', () => {
    const r = parafusoCalcar(circ(), U, v(200, 330), v(130, 330), 0.2)
    expect(r.inferomedial).toBe(false)
    expect(r.distanciaSubcondralMm).toBeCloseTo(3.74, 2)
    expect(parafusoCalcar(circ(), { prox: v(1, 1), dist: v(1, 1) }, v(340, 330), v(130, 330), 0.2).inferomedial).toBe(false)
  })
  it('32: placa 6 mm abaixo do tubérculo', () => expect(distanciaPlacaTuberculo(U, v(330, 295), v(345, 325), 0.2).mm).toBeCloseTo(6, 3))
  it('33: placa 3 mm abaixo', () => expect(distanciaPlacaTuberculo(U, v(330, 295), v(345, 310), 0.2).mm).toBeCloseTo(3, 3))
  it('placa com eixo degenerado dá NaN', () => {
    expect(distanciaPlacaTuberculo({ prox: v(1, 1), dist: v(1, 1) }, v(0, 0), v(1, 1), 0.2).px).toBeNaN()
  })
})

describe('umeroProximal: partes de Neer', () => {
  const seg = (translacaoMm: number | null, angulacaoGraus: number | null) => ({ translacaoMm, angulacaoGraus })
  it('34: duas partes', () => {
    const r = contarPartesNeer({ tuberculoMaior: seg(12, 0), tuberculoMenor: seg(0, 0), diafise: seg(0, 0) })
    expect(r.partes).toBe(2)
    expect(r.desviados).toEqual(['tuberculoMaior'])
  })
  it('35: três partes (diáfise desviada por angulação)', () => {
    expect(contarPartesNeer({ tuberculoMaior: seg(12, 0), tuberculoMenor: seg(0, 0), diafise: seg(3, 50) }).partes).toBe(3)
  })
  it('36: quatro partes', () => {
    expect(contarPartesNeer({ tuberculoMaior: seg(15, 0), tuberculoMenor: seg(11, 0), diafise: seg(12, 0) }).partes).toBe(4)
  })
  it('37: uma parte', () => {
    expect(contarPartesNeer({ tuberculoMaior: seg(9, 30), tuberculoMenor: seg(0, 0), diafise: seg(5, 20) }).partes).toBe(1)
  })
  it('38: limite inclusivo e desconhecido', () => {
    const r = contarPartesNeer({ tuberculoMaior: seg(10, 0), tuberculoMenor: seg(null, null), diafise: seg(0, 0) })
    expect(r.partes).toBe(2)
    expect(r.desconhecidos).toEqual(['tuberculoMenor'])
  })
  it('limites configuráveis; valor nulo sozinho não conta como desvio', () => {
    const r = contarPartesNeer(
      { tuberculoMaior: seg(6, null), tuberculoMenor: seg(0, 0), diafise: seg(0, 0) },
      { mm: 5, graus: 45 },
    )
    expect(r.partes).toBe(2)
    expect(contarPartesNeer({ tuberculoMaior: seg(3, null), tuberculoMenor: seg(0, 0), diafise: seg(0, 0) }).desconhecidos).toEqual(['tuberculoMaior'])
  })
})

describe('umeroProximal: referências e invariância', () => {
  it('as referências nunca vêm revisadas e sempre trazem fonte; sem fonte confirmada, valor null', () => {
    for (const r of Object.values(REFERENCIAS_UMERO_PROXIMAL)) {
      expect(r.revisado).toBe(false)
      expect(r.fonte.length).toBeGreaterThan(0)
      if (r.fonte.startsWith('sem fonte confirmada')) expect(r.valor).toBeNull()
    }
    expect(REFERENCIAS_UMERO_PROXIMAL.efeitoRotacaoNoAcdGraus.valor).toBeNull()
  })

  const th = (37 * Math.PI) / 180
  const R = (p: Vec): Vec => ({
    x: p.x * Math.cos(th) - p.y * Math.sin(th) + 250,
    y: p.x * Math.sin(th) + p.y * Math.cos(th) - 80,
  })
  const RE = (e: Eixo): Eixo => ({ prox: R(e.prox), dist: R(e.dist) })

  it('girar e transladar não muda ângulos, distâncias nem o booleano', () => {
    expect(anguloCabecaDiafise(RE(U), R(v(350, 250)), R(v(250, 350)), R(v(250, 250)))).toBeCloseTo(135, 9)
    expect(alturaCabecaTuberculo(RE(U), R(v(260, 250)), R(v(330, 295)), 0.2).mm).toBeCloseTo(9, 9)
    const d = deslocamento(RE(U), R(v(330, 295)), R(v(360, 255)), 0.2)
    expect(d.axialMm).toBeCloseTo(-8, 9)
    expect(d.transversalMm).toBeCloseTo(-6, 9)
    expect(desvioDobradica(R(v(250, 400)), R(v(250, 600)), R(v(238, 390)), 0.2).mm).toBeCloseTo(2.4, 9)
    const c = ajustarCirculo([R(v(325, 250)), R(v(200, 125)), R(v(75, 250))])
    const p = parafusoCalcar(c, RE(U), R(v(340, 330)), R(v(130, 330)), 0.2)
    expect(p.inferomedial).toBe(true)
    expect(p.distanciaSubcondralMm).toBeCloseTo(3.7398, 3)
  })

  it('espelhar x mantém os valores', () => {
    const E = (p: Vec): Vec => ({ x: 600 - p.x, y: p.y })
    expect(anguloCabecaDiafise({ prox: E(U.prox), dist: E(U.dist) }, E(v(350, 250)), E(v(250, 350)), E(v(250, 250)))).toBeCloseTo(135, 9)
    const c = ajustarCirculo([E(v(325, 250)), E(v(200, 125)), E(v(75, 250))])
    expect(parafusoCalcar(c, { prox: E(U.prox), dist: E(U.dist) }, E(v(340, 330)), E(v(130, 330)), 0.2).inferomedial).toBe(true)
    expect(distanciaPlacaTuberculo({ prox: E(U.prox), dist: E(U.dist) }, E(v(330, 295)), E(v(345, 325)), 0.2).mm).toBeCloseTo(6, 9)
  })
})
