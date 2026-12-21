import { describe, expect, it } from 'vitest'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import {
  anguloBaumann,
  anguloEntreEixoELinha,
  anguloUmeroUlnar,
  contarErrosSankar,
  cruzamentoDosFios,
  diferencaContralateral,
  fiosNoFoco,
  linhaRadiocapitelar,
  linhaUmeralAnterior,
  percentualRotacaoLateral,
  REFERENCIAS_SUPRACONDILIANA,
  type Eixo,
  type Fio,
} from '../../src/planejador/nucleo/supracondiliana'

const v = vec
const E: Eixo = { prox: v(100, 500), dist: v(100, 300) }
const UM: Eixo = { prox: v(100, 0), dist: v(100, 200) }
const fio = (ex: number, ey: number, px: number, py: number): Fio => ({ entrada: v(ex, ey), ponta: v(px, py) })

describe('supracondiliana: BAUMANN', () => {
  it('1: 70 e 20', () => {
    const r = anguloBaumann(E, v(0, 200), v(100, 163.603))
    expect(r.comEixo).toBeCloseTo(70, 3)
    expect(r.comPerpendicular).toBeCloseTo(20, 3)
  })
  it('2: fise perpendicular ao eixo', () => {
    const r = anguloBaumann(E, v(0, 200), v(100, 200))
    expect(r.comEixo).toBeCloseTo(90, 3)
    expect(r.comPerpendicular).toBeCloseTo(0, 3)
  })
  it('3: 45 e 45', () => {
    const r = anguloBaumann(E, v(0, 200), v(100, 100))
    expect(r.comEixo).toBeCloseTo(45, 3)
    expect(r.comPerpendicular).toBeCloseTo(45, 3)
  })
  it('4: eixo degenerado dá NaN', () => {
    const r = anguloBaumann({ prox: v(1, 1), dist: v(1, 1) }, v(0, 0), v(1, 0))
    expect(r.comEixo).toBeNaN()
    expect(r.comPerpendicular).toBeNaN()
  })
})

describe('supracondiliana: ângulo úmero-ulnar', () => {
  const ulna: Eixo = { prox: v(100, 200), dist: v(117.6327, 300) }
  it('5: valgo +10', () => expect(anguloUmeroUlnar(UM, ulna, v(150, 200))).toBeCloseTo(10, 3))
  it('6: lateral do outro lado dá -10', () => expect(anguloUmeroUlnar(UM, ulna, v(50, 200))).toBeCloseTo(-10, 3))
  it('7: eixos colineares dão 0', () => {
    expect(anguloUmeroUlnar(UM, { prox: v(100, 200), dist: v(100, 300) }, v(150, 200))).toBeCloseTo(0, 3)
  })
  it('eixo da ulna degenerado dá NaN', () => {
    expect(anguloUmeroUlnar(UM, { prox: v(1, 1), dist: v(1, 1) }, v(150, 200))).toBeNaN()
  })
})

describe('supracondiliana: ângulo entre eixo e linha', () => {
  it('8: 40 graus', () => expect(anguloEntreEixoELinha(E, v(0, 0), v(64.2788, 76.6044))).toBeCloseTo(40, 3))
  it('linha de comprimento zero dá NaN', () => expect(anguloEntreEixoELinha(E, v(1, 1), v(1, 1))).toBeNaN())
})

describe('supracondiliana: linha umeral anterior', () => {
  const ca = v(100, 0)
  const cb = v(100, 100)
  const post = v(50, 50)
  it('9: terço médio', () => {
    const r = linhaUmeralAnterior(ca, cb, post, [v(130, 300), v(100, 330), v(70, 300)], 0.1)!
    expect(r.fracao).toBeCloseTo(0.5, 3)
    expect(r.zona).toBe('terco_medio')
    expect(r.centroAFrenteMm).toBeCloseTo(0, 3)
  })
  it('10: terço anterior', () => {
    const r = linhaUmeralAnterior(ca, cb, post, [v(110, 300), v(80, 330), v(50, 300)], 0.1)!
    expect(r.fracao).toBeCloseTo(0.8333, 3)
    expect(r.zona).toBe('terco_anterior')
    expect(r.centroAFrentePx).toBeCloseTo(-20, 3)
  })
  it('11: linha atrás do capítulo', () => {
    const r = linhaUmeralAnterior(ca, cb, post, [v(170, 300), v(140, 330), v(110, 300)], 0.1)!
    expect(r.fracao).toBeCloseTo(-0.1667, 3)
    expect(r.zona).toBe('linha_atras_do_capitulo')
  })
  it('12: linha à frente do capítulo', () => {
    const r = linhaUmeralAnterior(ca, cb, post, [v(90, 300), v(60, 330), v(30, 300)], 0.1)!
    expect(r.fracao).toBeCloseTo(1.1667, 3)
    expect(r.zona).toBe('linha_a_frente_do_capitulo')
  })
  it('13: menos de 3 pontos dá null', () => {
    expect(linhaUmeralAnterior(ca, cb, post, [v(130, 300), v(100, 330)], 0.1)).toBeNull()
  })
  it('terço posterior (valor intermediário de teste próprio)', () => {
    // centro (100,300) r 30 com a reta 20 px atrás do centro: d = 20, f = 10/60 = 0.1667
    const r = linhaUmeralAnterior(v(80, 0), v(80, 100), v(30, 50), [v(130, 300), v(100, 330), v(70, 300)], 0.1)!
    expect(r.fracao).toBeCloseTo(1 / 6, 3)
    expect(r.zona).toBe('terco_posterior')
  })
  it('pontos colineares, cortical degenerada e posterior sobre a reta dão null', () => {
    expect(linhaUmeralAnterior(ca, cb, post, [v(0, 0), v(1, 1), v(2, 2)], 0.1)).toBeNull()
    expect(linhaUmeralAnterior(ca, ca, post, [v(130, 300), v(100, 330), v(70, 300)], 0.1)).toBeNull()
    expect(linhaUmeralAnterior(ca, cb, v(100, 50), [v(130, 300), v(100, 330), v(70, 300)], 0.1)).toBeNull()
  })
  it('sem calibração, mm é NaN e px continua', () => {
    const r = linhaUmeralAnterior(ca, cb, post, [v(110, 300), v(80, 330), v(50, 300)], Number.NaN)!
    expect(r.centroAFrenteMm).toBeNaN()
    expect(r.centroAFrentePx).toBeCloseTo(-20, 3)
  })
})

describe('supracondiliana: linha radiocapitelar', () => {
  it('14: cruza o capítulo', () => {
    const r = linhaRadiocapitelar(v(0, 0), v(0, 100), [v(40, 200), v(10, 230), v(-20, 200)], 0.1)!
    expect(r.distanciaPx).toBeCloseTo(10, 3)
    expect(r.distanciaMm).toBeCloseTo(1, 3)
    expect(r.razaoRaio).toBeCloseTo(0.3333, 3)
    expect(r.cruzaCapitulo).toBe(true)
  })
  it('15: não cruza', () => {
    const r = linhaRadiocapitelar(v(0, 0), v(0, 100), [v(75, 200), v(45, 230), v(15, 200)], 0.1)!
    expect(r.distanciaPx).toBeCloseTo(45, 3)
    expect(r.razaoRaio).toBeCloseTo(1.5, 3)
    expect(r.cruzaCapitulo).toBe(false)
  })
  it('degenerados dão null', () => {
    expect(linhaRadiocapitelar(v(0, 0), v(0, 0), [v(40, 200), v(10, 230), v(-20, 200)], 0.1)).toBeNull()
    expect(linhaRadiocapitelar(v(0, 0), v(0, 100), [v(40, 200), v(10, 230)], 0.1)).toBeNull()
  })
})

describe('supracondiliana: porcentagem de rotação lateral', () => {
  it('16: 25%', () => {
    const r = percentualRotacaoLateral(v(10, 5), v(0, 5), v(0, 0), v(40, 0), 0.25)
    expect(r.degrauPx).toBeCloseTo(10, 3)
    expect(r.degrauMm).toBeCloseTo(2.5, 3)
    expect(r.percentual).toBeCloseTo(25, 3)
  })
  it('17: só o componente na largura', () => {
    expect(percentualRotacaoLateral(v(20, 8), v(0, 5), v(0, 0), v(40, 0), 0.25).percentual).toBeCloseTo(50, 3)
  })
  it('largura zero dá NaN', () => {
    expect(percentualRotacaoLateral(v(20, 8), v(0, 5), v(1, 1), v(1, 1), 0.25).percentual).toBeNaN()
  })
})

describe('supracondiliana: fios no foco', () => {
  const fa = v(0, 100)
  const fb = v(100, 100)
  const f1 = fio(80, 200, 20, 0)
  const f2 = fio(80, 200, 100, 0)
  it('18: separação e PENNOCK', () => {
    const r = fiosNoFoco(fa, fb, fa, fb, [f1, f2], 0.25)
    expect(r.intersecoes[0]!.x).toBeCloseTo(50, 3)
    expect(r.intersecoes[1]!.x).toBeCloseTo(90, 3)
    expect(r.separacaoPx).toBeCloseTo(40, 3)
    expect(r.separacaoMm).toBeCloseTo(10, 3)
    expect(r.fracaoLargura).toBeCloseTo(0.4, 3)
    expect(r.divergenciaMaxGraus).toBeCloseTo(22.41, 2)
    expect(r.pennock).toEqual({ porMm: false, porFracao: true })
  })
  it('19: fios colados', () => {
    const r = fiosNoFoco(fa, fb, fa, fb, [f1, fio(80, 200, 56, 0)], 0.1)
    expect(r.separacaoPx).toBeCloseTo(18, 3)
    expect(r.separacaoMm).toBeCloseTo(1.8, 3)
    expect(r.fracaoLargura).toBeCloseTo(0.18, 3)
    expect(r.divergenciaMaxGraus).toBeCloseTo(9.856, 3)
    expect(r.pennock).toEqual({ porMm: false, porFracao: false })
  })
  it('20: fio que não chega ao traço', () => {
    const r = fiosNoFoco(fa, fb, fa, fb, [f1, f2, fio(80, 200, 70, 150)], 0.25)
    expect(r.intersecoes[2]).toBeNull()
    expect(r.cruzamFoco).toBe(2)
    expect(r.separacaoPx).toBeCloseTo(40, 3)
  })
  it('21: três fios, separação do extremo ao extremo', () => {
    const r = fiosNoFoco(fa, fb, fa, fb, [f1, f2, fio(80, 200, 60, 0)], 0.25)
    expect(r.separacaoPx).toBeCloseTo(40, 3)
    expect(r.cruzamFoco).toBe(3)
  })
  it('22: sem calibração', () => {
    const r = fiosNoFoco(fa, fb, fa, fb, [f1, f2], Number.NaN)
    expect(r.separacaoMm).toBeNaN()
    expect(r.pennock.porMm).toBeNull()
    expect(r.separacaoPx).toBeCloseTo(40, 3)
  })
  it('traço degenerado ou um só fio dá NaN sem lançar', () => {
    expect(fiosNoFoco(fa, fa, fa, fb, [f1, f2], 0.25).separacaoPx).toBeNaN()
    const um = fiosNoFoco(fa, fb, fa, fb, [f1], 0.25)
    expect(um.separacaoPx).toBeNaN()
    expect(um.divergenciaMaxGraus).toBeNaN()
  })
})

describe('supracondiliana: erros de SANKAR', () => {
  it('23: dois erros', () => {
    expect(contarErrosSankar({ fiosQueCruzamFoco: 2, fiosBicorticais: 1, separacaoMm: 1.8 })).toEqual({
      menosDeDoisCruzam: false,
      menosDeDoisBicorticais: true,
      separacaoAte2mm: true,
      total: 2,
    })
  })
  it('24: nenhum erro', () => {
    expect(contarErrosSankar({ fiosQueCruzamFoco: 3, fiosBicorticais: 3, separacaoMm: 14 })).toEqual({
      menosDeDoisCruzam: false,
      menosDeDoisBicorticais: false,
      separacaoAte2mm: false,
      total: 0,
    })
  })
  it('separação desconhecida fica null e não conta', () => {
    const r = contarErrosSankar({ fiosQueCruzamFoco: 1, fiosBicorticais: 3, separacaoMm: Number.NaN })
    expect(r.separacaoAte2mm).toBeNull()
    expect(r.total).toBe(1)
  })
})

describe('supracondiliana: cruzamento dos fios', () => {
  const eixo: Eixo = { prox: v(50, 0), dist: v(50, 200) }
  it('25: cruzamento 50 px proximal ao traço', () => {
    const r = cruzamentoDosFios(fio(0, 200, 100, 0), fio(100, 200, 0, 0), v(0, 150), v(100, 150), eixo, 0.2)!
    expect(r.ponto.x).toBeCloseTo(50, 3)
    expect(r.ponto.y).toBeCloseTo(100, 3)
    expect(r.proximalAoFocoPx).toBeCloseTo(50, 3)
    expect(r.proximalAoFocoMm).toBeCloseTo(10, 3)
  })
  it('cruzamento distal ao traço dá sinal negativo', () => {
    const r = cruzamentoDosFios(fio(0, 200, 100, 0), fio(100, 200, 0, 0), v(0, 50), v(100, 50), eixo, 0.2)!
    expect(r.proximalAoFocoPx).toBeCloseTo(-50, 3)
  })
  it('26: fios paralelos dão null', () => {
    expect(cruzamentoDosFios(fio(0, 200, 0, 0), fio(10, 200, 10, 0), v(0, 150), v(100, 150), eixo, 0.2)).toBeNull()
  })
  it('eixo ou traço degenerados dão null', () => {
    const m = fio(0, 200, 100, 0)
    const l = fio(100, 200, 0, 0)
    expect(cruzamentoDosFios(m, l, v(0, 150), v(100, 150), { prox: v(1, 1), dist: v(1, 1) }, 0.2)).toBeNull()
    expect(cruzamentoDosFios(m, l, v(5, 5), v(5, 5), eixo, 0.2)).toBeNull()
  })
})

describe('supracondiliana: contralateral', () => {
  it('27: lesado - sadio', () => expect(diferencaContralateral(12, 20)).toBe(-8))
})

describe('supracondiliana: referências e invariância', () => {
  it('as referências nunca vêm revisadas e sempre trazem fonte; sem fonte confirmada, valor null', () => {
    for (const r of Object.values(REFERENCIAS_SUPRACONDILIANA)) {
      expect(r.revisado).toBe(false)
      expect(r.fonte.length).toBeGreaterThan(0)
      if (r.fonte.startsWith('sem fonte confirmada')) expect(r.valor).toBeNull()
    }
    expect(REFERENCIAS_SUPRACONDILIANA.lrpMaximoAceitavelPercentual.valor).toBeNull()
    expect(REFERENCIAS_SUPRACONDILIANA.pennockSeparacaoMm.valor).toBe(13)
  })

  const th = (37 * Math.PI) / 180
  const R = (p: Vec): Vec => ({
    x: p.x * Math.cos(th) - p.y * Math.sin(th) + 250,
    y: p.x * Math.sin(th) + p.y * Math.cos(th) - 80,
  })
  const RE = (e: Eixo): Eixo => ({ prox: R(e.prox), dist: R(e.dist) })
  const RF = (f: Fio): Fio => ({ entrada: R(f.entrada), ponta: R(f.ponta) })

  it('girar e transladar não muda ângulos, frações nem distâncias', () => {
    // 163,603 é arredondado (o exato é 163,6026): compara com o valor sem girar, não com 70
    expect(anguloBaumann(RE(E), R(v(0, 200)), R(v(100, 163.603))).comEixo).toBeCloseTo(anguloBaumann(E, v(0, 200), v(100, 163.603)).comEixo, 9)
    const ulna: Eixo = { prox: v(100, 200), dist: v(117.6327, 300) }
    expect(anguloUmeroUlnar(RE(UM), RE(ulna), R(v(150, 200)))).toBeCloseTo(anguloUmeroUlnar(UM, ulna, v(150, 200)), 9)
    expect(anguloUmeroUlnar(RE(UM), RE(ulna), R(v(50, 200)))).toBeLessThan(0)
    const lua = linhaUmeralAnterior(R(v(100, 0)), R(v(100, 100)), R(v(50, 50)), [v(130, 300), v(100, 330), v(70, 300)].map(R), 0.1)!
    expect(lua.fracao).toBeCloseTo(0.5, 9)
    const rc = linhaRadiocapitelar(R(v(0, 0)), R(v(0, 100)), [v(40, 200), v(10, 230), v(-20, 200)].map(R), 0.1)!
    expect(rc.distanciaPx).toBeCloseTo(10, 9)
    const fa = v(0, 100)
    const fb = v(100, 100)
    const f = fiosNoFoco(R(fa), R(fb), R(fa), R(fb), [RF(fio(80, 200, 20, 0)), RF(fio(80, 200, 100, 0))], 0.25)
    expect(f.separacaoPx).toBeCloseTo(40, 9)
    expect(f.fracaoLargura).toBeCloseTo(0.4, 9)
    expect(f.divergenciaMaxGraus).toBeCloseTo(22.41, 2)
    const eixo: Eixo = { prox: v(50, 0), dist: v(50, 200) }
    const c = cruzamentoDosFios(RF(fio(0, 200, 100, 0)), RF(fio(100, 200, 0, 0)), R(v(0, 150)), R(v(100, 150)), RE(eixo), 0.2)!
    expect(c.proximalAoFocoPx).toBeCloseTo(50, 9)
  })
})
