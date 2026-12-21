import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import {
  alturaCabecaTuberculo,
  anguloBeta,
  anguloCervicodiafisario,
  anguloCriticoOmbro,
  anguloDSA,
  anguloLSA,
  anguloRSA,
  anguloTSA,
  cabecaPorCirculo,
  criteriosHamada,
  criteriosSirveaux,
  criteriosWalch,
  deslocamentoCentro,
  diferencaRaioGlenoide,
  distanciaAcromioCabeca,
  indiceAcromial,
  inclinacaoContraFossa,
  notchingRelativo,
  offsetLateral,
  offsetMedial,
  posicaoPlacaBase,
  REFERENCIAS_OMBRO,
  variacao,
  type Fossa,
  type Glenoide,
} from '../../src/planejador/nucleo/ombro'
import { compararComReferencia } from '../../src/planejador/nucleo/deformidade'
import type { Eixo } from '../../src/planejador/nucleo/radioDistal'

const v = vec
const F: Fossa = { medial: v(-100, 100), lateral: v(100, 100) }
const G: Glenoide = { sup: v(100, 100), inf: v(100, 200) }
const E: Eixo = { prox: v(200, 150), dist: v(200, 450) }
const nulos = { iauMm: null, concavidadeAcromio: null, estreitamentoGU: null, colapsoCabeca: null }

describe('ombro: inclinação da glenoide', () => {
  it('1: beta 90 com glenoide perpendicular à fossa', () => expect(anguloBeta(F, G)).toBeCloseTo(90, 3))
  it('2: beta 84,289', () => expect(anguloBeta(F, { sup: v(90, 100), inf: v(100, 200) })).toBeCloseTo(84.289, 3))
  it('3: inclinação superior é negativa', () => expect(inclinacaoContraFossa(F, v(100, 200), v(90, 100))).toBeCloseTo(-5.711, 3))
  it('4: inclinação inferior é positiva', () => expect(inclinacaoContraFossa(F, v(100, 200), v(110, 100))).toBeCloseTo(5.711, 3))
  it('5: RSA 20 superior', () => {
    const r = anguloRSA(F, v(100, 200), v(81.8015, 150))
    expect(r.graus).toBeCloseTo(20, 3)
    expect(r.sentido).toBe('superior')
  })
  it('RSA inferior e neutro', () => {
    expect(anguloRSA(F, v(100, 200), v(118.1985, 150)).sentido).toBe('inferior')
    expect(anguloRSA(F, v(100, 200), v(100, 150))).toEqual({ graus: 0, sentido: 'neutro' })
  })
  it('6: TSA 5,711', () => expect(anguloTSA(F, { sup: v(90, 100), inf: v(100, 200) })).toBeCloseTo(5.711, 3))
  it('beta = 90 + inclinação e TSA = |inclinação|', () => {
    const g = { sup: v(120, 100), inf: v(100, 200) }
    expect(anguloBeta(F, g)).toBeCloseTo(90 + inclinacaoContraFossa(F, g.inf, g.sup), 9)
    expect(anguloTSA(F, g)).toBeCloseTo(Math.abs(inclinacaoContraFossa(F, g.inf, g.sup)), 9)
  })
})

describe('ombro: acrômio', () => {
  it('7: ângulo crítico 26,565', () => expect(anguloCriticoOmbro(G, v(150, 100))).toBeCloseTo(26.565, 3))
  it('8: ângulo crítico 35', () => expect(anguloCriticoOmbro(G, v(170.0208, 100))).toBeCloseTo(35, 3))
  it('9: índice acromial 70/90', () => expect(indiceAcromial(G, v(170, 80), v(190, 150))).toBeCloseTo(0.7778, 4))
  it('índice acromial com cabeça sobre o plano da glenoide dá NaN', () => expect(indiceAcromial(G, v(170, 80), v(100, 150))).toBeNaN())
})

describe('ombro: offsets', () => {
  it('10: offset lateral direto e perpendicular', () => {
    const r = offsetLateral(v(60, 120), v(230, 160), E, 0.2)
    expect(r.direta.px).toBeCloseTo(Math.sqrt(30500), 6)
    expect(r.direta.mm).toBeCloseTo(Math.sqrt(30500) * 0.2, 6)
    expect(r.perpendicular?.px).toBeCloseTo(170, 6)
    expect(r.perpendicular?.mm).toBeCloseTo(34, 6)
  })
  it('11: sem eixo, perpendicular é null', () => expect(offsetLateral(v(60, 120), v(230, 160), null, 0.2).perpendicular).toBeNull())
  it('12: offset medial 20 px, 4 mm', () => {
    const r = offsetMedial(E, v(180, 140), 0.2)
    expect(r.px).toBeCloseTo(20, 6)
    expect(r.mm).toBeCloseTo(4, 6)
  })
  it('offset medial é sempre positivo (centro do outro lado do eixo)', () => expect(offsetMedial(E, v(220, 140), 0.2).px).toBeCloseTo(20, 6))
})

describe('ombro: ACD, deslocamento do centro, LSA e DSA', () => {
  it('13: ACD 135 e complemento 45', () => {
    const r = anguloCervicodiafisario(E, v(200, 100), v(270.7107, 29.2893))
    expect(r.acd).toBeCloseTo(135, 3)
    expect(r.complemento).toBeCloseTo(45, 3)
  })
  it('14: ACD 145', () => expect(anguloCervicodiafisario(E, v(200, 100), v(281.9152, 42.6424)).acd).toBeCloseTo(145, 3))
  it('15: ACD 155', () => expect(anguloCervicodiafisario(E, v(200, 100), v(290.6308, 57.7382)).acd).toBeCloseTo(155, 3))
  it('16: medialização de 5 mm e distalização de 4 mm', () => {
    const r = deslocamentoCentro(G, v(150, 150), v(130, 150), v(105, 170), 0.2)
    expect(r.lateralMm).toBeCloseTo(-5, 3)
    expect(r.distalMm).toBeCloseTo(4, 3)
  })
  it('17: sem calibração só os px valem', () => {
    const r = deslocamentoCentro(G, v(150, 150), v(130, 150), v(105, 170), NaN)
    expect(r.lateralPx).toBeCloseTo(-25, 3)
    expect(r.distalPx).toBeCloseTo(20, 3)
    expect(r.lateralMm).toBeNaN()
    expect(r.distalMm).toBeNaN()
  })
  it('18: LSA 73,909', () => expect(anguloLSA(v(150, 80), v(100, 100), v(160, 180))).toBeCloseTo(73.909, 3))
  it('19: DSA 66,801', () => expect(anguloDSA(v(150, 80), v(100, 100), v(150, 150))).toBeCloseTo(66.801, 3))
  it('o lado da cabeça define o que é lateral (espelhado dá o sinal oposto)', () => {
    const r = deslocamentoCentro(G, v(50, 150), v(130, 150), v(105, 170), 0.2)
    expect(r.lateralMm).toBeCloseTo(5, 3)
    expect(r.distalMm).toBeCloseTo(4, 3)
  })
})

describe('ombro: placa base e notching', () => {
  it('20: altura da base -1 mm e inclinação 5,440', () => {
    const r = posicaoPlacaBase(G, F, v(110, 100), v(100, 205), null, 0.2)
    expect(r.alturaBase.mm).toBeCloseTo(-1, 3)
    expect(r.inclinacaoGraus).toBeCloseTo(5.44, 3)
    expect(r.excessoInferior).toBeNull()
  })
  it('21: base rente e glenosfera passando 2 mm', () => {
    const r = posicaoPlacaBase(G, F, v(100, 105), v(100, 200), v(100, 210), 0.2)
    expect(r.alturaBase.mm).toBeCloseTo(0, 3)
    expect(r.inclinacaoGraus).toBeCloseTo(0, 3)
    expect(r.excessoInferior?.mm).toBeCloseTo(2, 3)
  })
  it('34: notching abaixo da reta do parafuso, a 3,661 mm', () => {
    const r = notchingRelativo(v(100, 212), v(100, 190), v(40, 230), v(100, 100), 0.2)
    expect(r.alemDoParafuso).toBe(false)
    expect(r.tocaParafuso).toBe(false)
    expect(r.distanciaMm).toBeCloseTo(3.661, 3)
  })
  it('notching do lado da placa passa além; encostado conta como toca', () => {
    expect(notchingRelativo(v(100, 150), v(100, 190), v(40, 230), v(100, 100), 0.2).alemDoParafuso).toBe(true)
    const toca = notchingRelativo(v(60, 217), v(100, 190), v(40, 230), v(100, 100), 0.2)
    expect(toca.distanciaMm).toBeLessThan(1)
    expect(toca.tocaParafuso).toBe(true)
    expect(toca.alemDoParafuso).toBe(false)
  })
  it('notching sem calibração: distância NaN e os dois false', () => {
    const r = notchingRelativo(v(100, 150), v(100, 190), v(40, 230), v(100, 100), NaN)
    expect(r).toEqual({ tocaParafuso: false, alemDoParafuso: false, distanciaMm: NaN })
  })
})

describe('ombro: reuso do úmero proximal e comparações', () => {
  it('22: altura cabeça-tubérculo 45 px, 9 mm', () => {
    const r = alturaCabecaTuberculo(E, v(180, 100), v(230, 145), 0.2)
    expect(r.px).toBeCloseTo(45, 6)
    expect(r.mm).toBeCloseTo(9, 6)
  })
  it('23: intervalo acromioumeral 7 mm', () => expect(distanciaAcromioCabeca(v(150, 60), v(150, 95), 0.2).mm).toBeCloseTo(7, 6))
  it('24: raio da cabeça 25 mm', () => expect(cabecaPorCirculo([v(0, -125), v(125, 0), v(-125, 0)], 0.2)?.raioMm).toBeCloseTo(25, 6))
  it('25: diferença de raio 3', () => expect(diferencaRaioGlenoide(25, 28)).toBe(3))
  it('variação depois menos antes', () => {
    expect(variacao({ px: 10, mm: 2 }, { px: 35, mm: 7 })).toEqual({ px: 25, mm: 5 })
  })
})

describe('ombro: critérios (só o compatível; o usuário confirma)', () => {
  const f = { ...nulos, concavidadeAcromio: false, estreitamentoGU: false, colapsoCabeca: false }
  it('26: HAMADA 1 com intervalo acima de 6', () => expect(criteriosHamada({ ...f, iauMm: 7 })).toEqual({ possiveis: [1], lacuna: false }))
  it('27: HAMADA 2', () => expect(criteriosHamada({ ...f, iauMm: 4 }).possiveis).toEqual([2]))
  it('28: HAMADA 3', () => {
    expect(criteriosHamada({ ...f, iauMm: 4, concavidadeAcromio: true }).possiveis).toEqual([3])
  })
  it('29: HAMADA 4', () => {
    expect(criteriosHamada({ ...f, iauMm: 4, concavidadeAcromio: true, estreitamentoGU: true }).possiveis).toEqual([4])
  })
  it('30: HAMADA 5 sozinho com colapso', () => expect(criteriosHamada({ ...nulos, colapsoCabeca: true }).possiveis).toEqual([5]))
  it('31: intervalo entre 5 e 6 cai na lacuna da tabela', () => {
    expect(criteriosHamada({ ...nulos, iauMm: 5.5 }).lacuna).toBe(true)
    expect(criteriosHamada({ ...nulos, iauMm: 6 }).lacuna).toBe(true)
    expect(criteriosHamada({ ...nulos, iauMm: 5 }).lacuna).toBe(false)
  })
  it('HAMADA com tudo "não sei" mantém todos os graus', () => {
    expect(criteriosHamada(nulos).possiveis).toEqual([1, 2, 3, 4, 5])
  })
  it('32: SIRVEAUX 2', () => {
    const r = criteriosSirveaux({ defeito: true, limitadoAoPilar: false, alcancaParafuso: true, alemDoParafuso: false, sobPlacaBase: null })
    expect(r.possiveis).toEqual([2])
  })
  it('33: SIRVEAUX 0 sem defeito', () => {
    const r = criteriosSirveaux({ defeito: false, limitadoAoPilar: null, alcancaParafuso: null, alemDoParafuso: null, sobPlacaBase: null })
    expect(r.possiveis).toEqual([0])
  })
  it('SIRVEAUX: pilar sim dá 1; além do parafuso dá 3 ou 4; sob a placa dá 4; tudo "não sei" com defeito dá 1 a 4', () => {
    const base = { defeito: true, limitadoAoPilar: null, alcancaParafuso: null, alemDoParafuso: null, sobPlacaBase: null }
    expect(criteriosSirveaux({ ...base, limitadoAoPilar: true }).possiveis).toEqual([1])
    expect(criteriosSirveaux({ ...base, alemDoParafuso: true }).possiveis).toEqual([3, 4])
    expect(criteriosSirveaux({ ...base, alemDoParafuso: true, sobPlacaBase: true }).possiveis).toEqual([4])
    expect(criteriosSirveaux(base).possiveis).toEqual([1, 2, 3, 4])
  })
  it('WALCH: centrada com linha cortando a cabeça é A2; sem linha, A1', () => {
    const w = { cabecaCentrada: true, linhaCortaCabeca: true, biconcava: null, retroversaoMaior15ComSubluxacao70: null, displasicaRetroversaoMaior25: null, anterior: null }
    expect(criteriosWalch(w).possiveis).toEqual(['A2'])
    expect(criteriosWalch({ ...w, linhaCortaCabeca: false }).possiveis).toEqual(['A1'])
  })
  it('WALCH: bicôncava B2, B3, C, D e posterior sem nada mais B1', () => {
    const w = { cabecaCentrada: false, linhaCortaCabeca: null, biconcava: null, retroversaoMaior15ComSubluxacao70: null, displasicaRetroversaoMaior25: null, anterior: null }
    expect(criteriosWalch({ ...w, biconcava: true }).possiveis).toEqual(['B2'])
    expect(criteriosWalch({ ...w, retroversaoMaior15ComSubluxacao70: true }).possiveis).toEqual(['B3'])
    expect(criteriosWalch({ ...w, biconcava: false, retroversaoMaior15ComSubluxacao70: false, displasicaRetroversaoMaior25: false, anterior: false }).possiveis).toEqual(['B1'])
    expect(criteriosWalch({ ...w, displasicaRetroversaoMaior25: true }).possiveis).toEqual(['C'])
    expect(criteriosWalch({ ...w, anterior: true }).possiveis).toEqual(['D'])
  })
})

describe('ombro: entrada degenerada (NaN ou null, nunca lança)', () => {
  it('35: beta com fossa de comprimento zero', () => {
    expect(anguloBeta({ medial: v(5, 5), lateral: v(5, 5) }, G)).toBeNaN()
  })
  it('36: offset medial com eixo degenerado', () => {
    expect(offsetMedial({ prox: v(1, 1), dist: v(1, 1) }, v(5, 5), 0.2).px).toBeNaN()
  })
  it('glenoide degenerada, pontos não finitos e lado sobre a glenoide', () => {
    const z: Glenoide = { sup: v(1, 1), inf: v(1, 1) }
    expect(anguloBeta(F, z)).toBeNaN()
    expect(anguloCriticoOmbro(z, v(5, 5))).toBeNaN()
    expect(indiceAcromial(z, v(5, 5), v(6, 6))).toBeNaN()
    expect(anguloLSA(v(1, 1), v(1, 1), v(2, 2))).toBeNaN()
    expect(anguloDSA(v(NaN, 1), v(1, 1), v(2, 2))).toBeNaN()
    expect(deslocamentoCentro(z, v(2, 2), v(0, 0), v(1, 1), 0.2).lateralPx).toBeNaN()
    expect(deslocamentoCentro(G, v(100, 150), v(0, 0), v(1, 1), 0.2).lateralPx).toBeNaN()
    expect(anguloCervicodiafisario(E, v(1, 1), v(1, 1)).acd).toBeNaN()
    expect(posicaoPlacaBase(z, F, v(0, 0), v(1, 1), v(2, 2), 0.2).alturaBase.px).toBeNaN()
    expect(anguloRSA({ medial: v(0, 0), lateral: v(0, 0) }, v(0, 0), v(1, 1)).graus).toBeNaN()
    expect(offsetLateral(v(NaN, 0), v(1, 1), E, 0.2).direta.px).toBeNaN()
  })
})

describe('ombro: invariância a rotação e translação', () => {
  const mover = (p: Vec, rad: number, t: Vec): Vec => ({
    x: p.x * Math.cos(rad) - p.y * Math.sin(rad) + t.x,
    y: p.x * Math.sin(rad) + p.y * Math.cos(rad) + t.y,
  })
  it('todas as medidas relativas ficam iguais', () => {
    const med = (m: (p: Vec) => Vec) => {
      const f: Fossa = { medial: m(F.medial), lateral: m(F.lateral) }
      const g: Glenoide = { sup: m(G.sup), inf: m(G.inf) }
      const e: Eixo = { prox: m(E.prox), dist: m(E.dist) }
      const lat = offsetLateral(m(v(60, 120)), m(v(230, 160)), e, 0.2)
      const dc = deslocamentoCentro(g, m(v(150, 150)), m(v(130, 150)), m(v(105, 170)), 0.2)
      const pb = posicaoPlacaBase(g, f, m(v(110, 100)), m(v(100, 205)), m(v(100, 210)), 0.2)
      return [
        anguloBeta(f, { sup: m(v(90, 100)), inf: g.inf }),
        anguloRSA(f, g.inf, m(v(81.8015, 150))).graus,
        anguloCriticoOmbro(g, m(v(150, 100))),
        indiceAcromial(g, m(v(170, 80)), m(v(190, 150))),
        lat.perpendicular!.mm,
        lat.direta.mm,
        offsetMedial(e, m(v(180, 140)), 0.2).mm,
        anguloCervicodiafisario(e, m(v(200, 100)), m(v(270.7107, 29.2893))).acd,
        dc.lateralMm,
        dc.distalMm,
        anguloLSA(m(v(150, 80)), g.sup, m(v(160, 180))),
        anguloDSA(m(v(150, 80)), g.sup, m(v(150, 150))),
        pb.alturaBase.mm,
        pb.inclinacaoGraus,
        notchingRelativo(m(v(100, 212)), m(v(100, 190)), m(v(40, 230)), g.sup, 0.2).distanciaMm,
        alturaCabecaTuberculo(e, m(v(180, 100)), m(v(230, 145)), 0.2).mm,
      ]
    }
    const base = med((p) => p)
    const movido = med((p) => mover(p, (37 * Math.PI) / 180, v(500, -300)))
    base.forEach((x, i) => expect(movido[i], `medida ${i}`).toBeCloseTo(x, 6))
  })
})

describe('ombro: referências', () => {
  type Ref = {
    valor: number | null
    faixa: readonly [number, number] | null
    faixas?: readonly { valor: number | null; faixa: readonly [number, number] | null; fonte: string }[]
    fonte: string
    revisado: boolean
  }
  const refs = Object.entries(REFERENCIAS_OMBRO) as [string, Ref][]
  it('todas têm fonte, revisado false, faixa ordenada e divergência só em faixas', () => {
    for (const [nome, r] of refs) {
      expect(r.fonte.length, nome).toBeGreaterThan(3)
      expect(r.revisado, nome).toBe(false)
      if (r.faixa) expect(r.faixa[0], nome).toBeLessThan(r.faixa[1])
      if (r.faixas) {
        expect(r.valor, nome).toBeNull()
        expect(r.faixa, nome).toBeNull()
        expect(r.faixas.length, nome).toBeGreaterThanOrEqual(2)
        for (const f of r.faixas) {
          expect(f.fonte.length, nome).toBeGreaterThan(3)
          if (f.faixa) expect(f.faixa[0], nome).toBeLessThan(f.faixa[1])
        }
      }
    }
  })
  it('sem fonte confirmada fica null e diz isso', () => {
    for (const k of ['anguloBetaGraus', 'indiceAcromial', 'offsetLateralMm', 'iauNormalMm', 'acdComponenteIntermediarioGraus'] as const) {
      expect(REFERENCIAS_OMBRO[k].valor, k).toBeNull()
      expect(REFERENCIAS_OMBRO[k].fonte, k).toContain('sem fonte confirmada')
    }
  })
  it('valores principais e divergências', () => {
    expect(REFERENCIAS_OMBRO.raioCabecaMm).toMatchObject({ valor: 25, faixa: [20, 30] })
    expect(REFERENCIAS_OMBRO.anguloRSAGraus.valor).toBe(25)
    expect(REFERENCIAS_OMBRO.anguloCriticoOmbroGraus.valor).toBe(35)
    expect(REFERENCIAS_OMBRO.placaBaseInclinacaoInferiorGraus.faixa).toEqual([10, 15])
    expect(REFERENCIAS_OMBRO.anguloCabecaDiafiseGraus.faixas.map((f) => f.valor)).toEqual([135, 130, 131])
    expect(REFERENCIAS_OMBRO.lsaGraus.faixas.map((f) => f.faixa)).toEqual([[75, 95], [80, 100]])
    expect(REFERENCIAS_OMBRO.dsaGraus.faixas.map((f) => f.faixa)).toEqual([[40, 65], [40, 45]])
    expect(REFERENCIAS_OMBRO.alturaCabecaTuberculoMm.faixas.map((f) => f.faixa)).toEqual([[8, 10], [6, 10]])
  })
  it('só se compara com a referência; nada vira decisão', () => {
    expect(compararComReferencia(25, REFERENCIAS_OMBRO.raioCabecaMm)).toEqual({ desvioDaMedia: 0, dentro: true })
    expect(compararComReferencia(35, REFERENCIAS_OMBRO.raioCabecaMm).dentro).toBe(false)
    expect(compararComReferencia(40, REFERENCIAS_OMBRO.anguloBetaGraus)).toEqual({ desvioDaMedia: NaN, dentro: null })
  })
})
