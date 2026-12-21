import { describe, expect, it } from 'vitest'
import { girarEmTorno } from '../../src/planejador/nucleo/osteotomia'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'
import {
  arcoDoTeto,
  centroDaCabeca,
  compararArcos,
  desvioMaximo,
  deslocamentoHorizontal,
  deslocamentoVertical,
  direcaoCranial,
  distanciaMm,
  gotaIlioisquiatica,
  grauTornettaMatta,
  keshishyan,
  LIMIARES_ARCO,
  letournelCompativeis,
  qualidadeReducaoMatta,
  REFERENCIAS_ACETABULO_PELVE,
  TIPOS_LETOURNEL,
  youngBurgessCompativeis,
  type RespostasLetournel,
  type RespostasYoungBurgess,
} from '../../src/planejador/nucleo/acetabuloPelve'

const v = vec

const T = (p: Vec): Vec => {
  const r = girarEmTorno(p, v(0, 0), 37)
  return v(r.x + 250, r.y - 80)
}

const TUDO_NULL: RespostasLetournel = {
  iliopectinea: null,
  ilioisquiatica: null,
  paredePosterior: null,
  ramoIsquiopubico: null,
  tetoLigadoAoIlio: null,
  hemitransversoPosterior: null,
}
const YB_NULL: RespostasYoungBurgess = {
  impaccaoSacro: null,
  crescente: null,
  livroAbertoContralateral: null,
  diastaseMm: null,
  siAnteriorAberta: null,
  siPosteriorRota: null,
  hemipelveSubida: null,
}

describe('acetabuloPelve: cabeça e direção cranial', () => {
  it('29: centro da cabeça por quatro pontos', () => {
    const r = centroDaCabeca([v(100, 0), v(0, 100), v(-100, 0), v(0, -100)])!
    expect(r.centro.x).toBeCloseTo(0, 3)
    expect(r.centro.y).toBeCloseTo(0, 3)
    expect(r.raioPx).toBeCloseTo(100, 3)
  })
  it('30: dois pontos (ou colineares, ou não finitos) dão null', () => {
    expect(centroDaCabeca([v(0, 0), v(1, 1)])).toBeNull()
    expect(centroDaCabeca([v(0, 0), v(1, 1), v(2, 2)])).toBeNull()
    expect(centroDaCabeca([v(0, 0), v(1, 1), v(NaN, 2)])).toBeNull()
  })
  it('1: cranial para cima', () => {
    const r = direcaoCranial(v(0, 500), v(400, 500), v(200, 0))!
    expect(r.x).toBeCloseTo(0, 6)
    expect(r.y).toBeCloseTo(-1, 6)
  })
  it('2: cranial para baixo da linha das gotas', () => {
    const r = direcaoCranial(v(0, 500), v(400, 500), v(200, 900))!
    expect(r.y).toBeCloseTo(1, 6)
  })
  it('3: gotas iguais ou ponto sobre a linha dão null', () => {
    expect(direcaoCranial(v(10, 10), v(10, 10), v(200, 0))).toBeNull()
    expect(direcaoCranial(v(0, 500), v(400, 500), v(200, 500))).toBeNull()
  })
})

describe('acetabuloPelve: arco do teto', () => {
  const cranial = v(0, -1)
  it('4: 45°', () => expect(arcoDoTeto(v(0, 0), cranial, v(50, -50))).toBeCloseTo(45, 3))
  it('5: 60°', () => expect(arcoDoTeto(v(0, 0), cranial, v(100, -57.735))).toBeCloseTo(60, 2))
  it('6: 30° para o outro lado (o arco não tem sinal)', () => expect(arcoDoTeto(v(0, 0), cranial, v(-30, -51.9615))).toBeCloseTo(30, 2))
  it('7: traço sobre o centro é NaN', () => expect(arcoDoTeto(v(0, 0), cranial, v(0, 0))).toBeNaN())
  it('8: critério de MATTA', () => {
    expect(compararArcos({ medial: 50, anterior: 30, posterior: 60 }, 'matta45')).toEqual({
      medial: 'acima',
      anterior: 'abaixo',
      posterior: 'acima',
    })
  })
  it('9: critério de VRAHAS', () => {
    expect(compararArcos({ medial: 50, anterior: 30, posterior: 60 }, 'vrahas')).toEqual({
      medial: 'acima',
      anterior: 'acima',
      posterior: 'abaixo',
    })
  })
  it('10: no limite e sem medida', () => {
    expect(compararArcos({ medial: 45 }, 'vrahas')).toEqual({ medial: 'no-limite', anterior: 'sem-medida', posterior: 'sem-medida' })
    expect(compararArcos({ medial: NaN }, 'matta45').medial).toBe('sem-medida')
  })
  it('limiares conferem com as referências divergentes (MATTA x VRAHAS)', () => {
    expect(LIMIARES_ARCO.vrahas).toMatchObject({ medial: 45, anterior: 25, posterior: 70 })
    expect(REFERENCIAS_ACETABULO_PELVE.arcoAnteriorGraus.faixas.map((f) => f.valor)).toEqual([45, 25])
    expect(REFERENCIAS_ACETABULO_PELVE.arcoPosteriorGraus.faixas.map((f) => f.valor)).toEqual([45, 70])
  })
})

describe('acetabuloPelve: referências', () => {
  it('toda referência tem fonte e revisado false; divergência tem valor null e faixas', () => {
    for (const [nome, ref] of Object.entries(REFERENCIAS_ACETABULO_PELVE)) {
      const r = ref as { valor: number | null; faixas?: unknown[]; fonte: string; revisado: boolean }
      expect(r.fonte.length, nome).toBeGreaterThan(3)
      expect(r.revisado, nome).toBe(false)
      if (r.faixas) expect(r.valor, nome).toBeNull()
    }
  })
  it('sem fonte confirmada fica null', () => {
    expect(REFERENCIAS_ACETABULO_PELVE.aberturaSacroiliacaMm.valor).toBeNull()
    expect(REFERENCIAS_ACETABULO_PELVE.tornettaMattaCortesMm.valor).toBeNull()
    expect(REFERENCIAS_ACETABULO_PELVE.reducaoRuimMm.valor).toBeNull()
    expect(REFERENCIAS_ACETABULO_PELVE.diastaseSinfiseMm.valor).toBe(25)
  })
})

describe('acetabuloPelve: redução e distâncias', () => {
  it('11: desvio máximo ignora NaN', () => expect(desvioMaximo([0.5, -2.5, NaN, 1])).toBeCloseTo(2.5, 6))
  it('desvio máximo de lista vazia ou só NaN é NaN', () => {
    expect(desvioMaximo([])).toBeNaN()
    expect(desvioMaximo([NaN])).toBeNaN()
  })
  it('12: qualidade da redução', () => {
    expect(qualidadeReducaoMatta(0.8)).toBe('anatomica')
    expect(qualidadeReducaoMatta(2.5)).toBe('imperfeita')
    expect(qualidadeReducaoMatta(3.2)).toBe('ruim')
    expect(qualidadeReducaoMatta(NaN)).toBeNull()
    expect(qualidadeReducaoMatta(-1)).toBeNull()
  })
  it('13: gota × ilioisquiática', () => {
    const r = gotaIlioisquiatica(v(108, 300), v(100, 0), v(100, 500), 0.5)
    expect(r.px).toBeCloseTo(8, 3)
    expect(r.mm).toBeCloseTo(4, 3)
    expect(gotaIlioisquiatica(v(108, 300), v(100, 0), v(100, 0), 0.5).px).toBeNaN()
  })
  it('14: distância', () => expect(distanciaMm(v(100, 200), v(130, 200), 1).mm).toBeCloseTo(30, 3))
  it('distância sem calibração: px vale, mm NaN', () => {
    const r = distanciaMm(v(0, 0), v(3, 4), NaN)
    expect(r.px).toBeCloseTo(5, 6)
    expect(r.mm).toBeNaN()
  })
  it('28: grau de TORNETTA e MATTA (cortes sem fonte confirmada)', () => {
    expect([3, 7, 15, 25].map(grauTornettaMatta)).toEqual(['excelente', 'bom', 'regular', 'ruim'])
    expect(grauTornettaMatta(NaN)).toBeNull()
  })
})

describe('acetabuloPelve: anel pélvico', () => {
  const cran = v(200, 0)
  const caud = v(200, 500)
  it('15: deslocamento vertical, D mais cranial', () => {
    const r = deslocamentoVertical(cran, caud, v(100, 100), v(300, 120), 0.5)
    expect(r.mm).toBeCloseTo(10, 3)
    expect(r.maisCranial).toBe('D')
  })
  it('16: sem deslocamento vertical', () => {
    const r = deslocamentoVertical(cran, caud, v(100, 100), v(300, 100), 0.5)
    expect(r.mm).toBeCloseTo(0, 6)
    expect(r.maisCranial).toBe('iguais')
  })
  it('vertical com E mais cranial e eixo nulo', () => {
    expect(deslocamentoVertical(cran, caud, v(100, 130), v(300, 100), 1).maisCranial).toBe('E')
    expect(deslocamentoVertical(cran, cran, v(100, 130), v(300, 100), 1).maisCranial).toBeNull()
  })
  it('17: deslocamento horizontal, E mais afastado', () => {
    const r = deslocamentoHorizontal(cran, caud, v(100, 100), v(320, 120), 0.5)
    expect(r.mm).toBeCloseTo(10, 3)
    expect(r.maisAfastado).toBe('E')
    expect(deslocamentoHorizontal(cran, caud, v(100, 100), v(300, 120), 0.5).maisAfastado).toBe('iguais')
  })
  it('18: KESHISHYAN simétrico', () => {
    const r = keshishyan(v(150, 300), v(250, 300), v(120, 500), v(280, 500), 0.5)
    expect(r.diagonalD).toBeCloseTo(238.537, 3)
    expect(r.diagonalE).toBeCloseTo(238.537, 3)
    expect(r.razao).toBeCloseTo(1, 6)
    expect(r.diferencaMm).toBeCloseTo(0, 6)
  })
  it('19: KESHISHYAN assimétrico', () => {
    const r = keshishyan(v(150, 300), v(250, 300), v(120, 500), v(280, 520), 0.5)
    expect(r.diagonalD).toBeCloseTo(255.539, 3)
    expect(r.diagonalE).toBeCloseTo(238.537, 3)
    expect(r.razao).toBeCloseTo(1.0713, 4)
    expect(r.diferencaMm).toBeCloseTo(8.501, 3)
  })
  it('KESHISHYAN com diagonal E nula: razão NaN', () => {
    expect(keshishyan(v(0, 0), v(5, 5), v(5, 5), v(9, 9), 1).razao).toBeNaN()
  })
})

describe('acetabuloPelve: LETOURNEL (só tipos compatíveis)', () => {
  it('a lista de tipos tem os dez rótulos do letournel.json', () => expect(TIPOS_LETOURNEL).toHaveLength(10))
  it('20: coluna posterior', () => {
    expect(letournelCompativeis({ ...TUDO_NULL, iliopectinea: false, ilioisquiatica: true, paredePosterior: false })).toEqual(['Coluna posterior'])
  })
  it('21: ambas as colunas', () => {
    expect(letournelCompativeis({ ...TUDO_NULL, iliopectinea: true, ilioisquiatica: true, tetoLigadoAoIlio: false })).toEqual(['Ambas as colunas'])
  })
  it('22: em T', () => {
    expect(
      letournelCompativeis({
        iliopectinea: true,
        ilioisquiatica: true,
        tetoLigadoAoIlio: true,
        ramoIsquiopubico: true,
        hemitransversoPosterior: false,
        paredePosterior: false,
      }),
    ).toEqual(['Em T'])
  })
  it('23: parede ou coluna anterior', () => {
    expect(letournelCompativeis({ ...TUDO_NULL, iliopectinea: true, ilioisquiatica: false })).toEqual(['Parede anterior', 'Coluna anterior'])
  })
  it('24: tudo null devolve os dez tipos na ordem', () => {
    expect(letournelCompativeis(TUDO_NULL)).toEqual([...TIPOS_LETOURNEL])
  })
  it('respostas contraditórias não casam com nenhum tipo', () => {
    expect(letournelCompativeis({ ...TUDO_NULL, iliopectinea: false, ilioisquiatica: false, paredePosterior: false })).toEqual([])
  })
  it('parede posterior e coluna e parede posteriores', () => {
    expect(letournelCompativeis({ ...TUDO_NULL, iliopectinea: false, ilioisquiatica: false, paredePosterior: true })).toEqual(['Parede posterior'])
    expect(letournelCompativeis({ ...TUDO_NULL, iliopectinea: false, ilioisquiatica: true, paredePosterior: true })).toEqual(['Coluna e parede posteriores'])
  })
  it('transversa, transversa e parede, anterior e hemitransversa', () => {
    const base = { ...TUDO_NULL, iliopectinea: true, ilioisquiatica: true, tetoLigadoAoIlio: true }
    expect(letournelCompativeis({ ...base, ramoIsquiopubico: false, paredePosterior: false, hemitransversoPosterior: false })).toEqual(['Transversa'])
    expect(letournelCompativeis({ ...base, ramoIsquiopubico: false, paredePosterior: true, hemitransversoPosterior: false })).toEqual([
      'Transversa e parede posterior',
    ])
    expect(letournelCompativeis({ ...base, hemitransversoPosterior: true })).toEqual(['Anterior e hemitransversa posterior'])
  })
})

describe('acetabuloPelve: YOUNG e BURGESS (só tipos compatíveis)', () => {
  const sem: Partial<RespostasYoungBurgess> = { impaccaoSacro: false, crescente: false, livroAbertoContralateral: false }
  it('25: CAP II', () => {
    expect(youngBurgessCompativeis({ ...YB_NULL, ...sem, diastaseMm: 30, siPosteriorRota: false, hemipelveSubida: false })).toEqual(['CAP II'])
  })
  it('26: CAP I', () => {
    expect(youngBurgessCompativeis({ ...YB_NULL, ...sem, diastaseMm: 18, siPosteriorRota: false, hemipelveSubida: false })).toEqual(['CAP I'])
  })
  it('27: hemipelve subida é só CV', () => {
    expect(youngBurgessCompativeis({ ...YB_NULL, hemipelveSubida: true })).toEqual(['CV'])
  })
  it('CAP III e limite de 25 mm', () => {
    expect(youngBurgessCompativeis({ ...YB_NULL, ...sem, diastaseMm: 40, siPosteriorRota: true, hemipelveSubida: false })).toEqual(['CAP III'])
    expect(youngBurgessCompativeis({ ...YB_NULL, ...sem, diastaseMm: 25, siPosteriorRota: false, hemipelveSubida: false })).toEqual(['CAP I'])
  })
  it('compressão lateral', () => {
    const base = { ...YB_NULL, diastaseMm: null, siPosteriorRota: false, hemipelveSubida: false }
    const soCL = (r: RespostasYoungBurgess) => youngBurgessCompativeis(r).filter((t) => t.startsWith('CL'))
    expect(soCL({ ...base, impaccaoSacro: true, crescente: false, livroAbertoContralateral: false })).toEqual(['CL I'])
    expect(soCL({ ...base, impaccaoSacro: false, crescente: true, livroAbertoContralateral: false })).toEqual(['CL II'])
    expect(soCL({ ...base, impaccaoSacro: false, crescente: false, livroAbertoContralateral: true })).toEqual(['CL III'])
  })
  it('tudo null devolve todos os tipos que nada exclui', () => {
    expect(youngBurgessCompativeis(YB_NULL)).toEqual(['CL I', 'CL II', 'CL III', 'CAP I', 'CAP II', 'CAP III', 'CV'])
  })
  it('diástase NaN é tratada como não informada', () => {
    expect(youngBurgessCompativeis({ ...YB_NULL, diastaseMm: NaN, siPosteriorRota: false })).toContain('CAP I')
  })
})

describe('acetabuloPelve: invariância a rotação e translação', () => {
  it('casos 4, 13, 15 e 19', () => {
    const cranial = v(0, -1)
    // direção é vetor: gira sem transladar
    const rot = (p: Vec) => girarEmTorno(p, v(0, 0), 37)
    expect(arcoDoTeto(T(v(0, 0)), rot(cranial), T(v(50, -50)))).toBeCloseTo(45, 9)
    expect(gotaIlioisquiatica(T(v(108, 300)), T(v(100, 0)), T(v(100, 500)), 0.5).mm).toBeCloseTo(4, 9)
    const vert = deslocamentoVertical(T(v(200, 0)), T(v(200, 500)), T(v(100, 100)), T(v(300, 120)), 0.5)
    expect(vert.mm).toBeCloseTo(10, 9)
    expect(vert.maisCranial).toBe('D')
    const k = keshishyan(T(v(150, 300)), T(v(250, 300)), T(v(120, 500)), T(v(280, 520)), 0.5)
    expect(k.diagonalD).toBeCloseTo(255.539, 3)
    expect(k.diferencaMm).toBeCloseTo(8.501, 3)
    expect(deslocamentoHorizontal(T(v(200, 0)), T(v(200, 500)), T(v(100, 100)), T(v(320, 120)), 0.5).maisAfastado).toBe('E')
  })
  it('espelhar em x com os rótulos trocados troca D e E', () => {
    const e = (p: Vec) => v(-p.x, p.y)
    const r = deslocamentoVertical(e(v(200, 0)), e(v(200, 500)), e(v(300, 120)), e(v(100, 100)), 0.5)
    expect(r.maisCranial).toBe('E')
    expect(r.mm).toBeCloseTo(10, 9)
  })
})
