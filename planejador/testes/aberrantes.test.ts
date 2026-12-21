/**
 * Trava dos achados da auditoria de "coisas aberrantes" (docs/planejador/AUDITORIA-ABERRANTES-2026-12-15.md).
 * Cada bloco cita o achado (AB-xx) e falha se o erro voltar. AB-10 e AB-13 (formas de implante) ficam fora.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { dist, vec } from '../../src/planejador/nucleo/geometria'
import { CASOS, sugerirCortes } from '../../src/planejador/modulos/casoPanoramica'
import { avaliarAlinhamento, type MarcosMembro } from '../../src/planejador/nucleo/membro'
import { bloqueioHto, miniaci, pontoNoPlanalto, HTO_CORRECAO_MAX_GRAUS, HTO_MPTA_MAX_GRAUS } from '../../src/planejador/nucleo/osteotomia'
import { ALVO_EXEMPLO_HTO } from '../../src/planejador/v2/joelho/Osteotomia'
import {
  CATALOGO_HASTE_FEMUR, CATALOGO_HASTE_TIBIA, DIM_BANDA, catalogoHaste, furoDaBanda, parafusoBicortical, parafusoCurto, planejarHaste, tamanhoHastePadrao, type MarcosDiafise,
} from '../../src/planejador/nucleo/autoFraturas'
import { CATALOGO_TT, anguloNoCatalogo, angulosDoImplante, planejarTranstrocanterica } from '../../src/planejador/nucleo/autoImplante'
import { CATALOGO_COMERCIAL, comprimentoComercial, eComercial } from '../../src/planejador/nucleo/comercial'
import { COMPRIMENTOS_GENERICOS } from '../../src/planejador/nucleo/placas'
import { INICIAL_TT } from '../../src/planejador/modulos/ModuloTranstrocanterica'
import { DIM } from '../../src/planejador/v2/fraturas/moldes'
import { alargamentoExibido, DEFINICAO_JANGADA } from '../../src/planejador/nucleo/planaltoTibial'
import { distanciaAoLongoDoEixoAteReta } from '../../src/planejador/nucleo/olecrano'
import { CFG_R12B, FURO_OLE_EXEMPLO } from '../../src/planejador/v2/fraturas/r12b'
import { entradaTrocanterMenorTexto, MONTAGEM_CANULADOS } from '../../src/planejador/nucleo/coloFemur'
import { gotaLagrimaForaDoNormal } from '../../src/planejador/nucleo/radioDistal'
import { aproximar, aproximarMm, aproximarTexto } from '../../src/planejador/v2/escalaExemplo'
import { avaliarLaudo, lerValor } from '../../src/planejador/v2/laudo/avaliar'
import { carregarLaudos, LAUDOS } from '../../src/planejador/v2/laudo/dados'

beforeAll(async () => {
  await Promise.all(['cotovelo', 'acromioclavicular', 'metacarpo', 'transtrocanterica', 'radio-distal'].map(carregarLaudos))
})

const L = (id: string) => LAUDOS[id]
/** o que o laudo escreve (frases das linhas, síntese e pós-op), sem o JSON de definição */
const textoLaudo = (r: ReturnType<typeof avaliarLaudo>) => [...r.linhas.map((l) => l.frase), r.sintese.frase, r.posOp?.sintese.frase ?? ''].join(' ')

describe('AB-01 · osteotomia da tíbia: correção acima do limite bloqueia o plano', () => {
  const caso = CASOS[0], m = caso.lados.D as MarcosMembro, cortes = sugerirCortes(m, 'tibia')
  const mmPx = caso.regua!.mm / dist(caso.regua!.a, caso.regua!.b)
  const plano = (pct: number) => {
    const mi = miniaci(m.quadril, m.tornozelo, cortes.dobradica, pontoNoPlanalto(m.planaltoMedial, m.planaltoLateral, pct / 100))
    return { mi, depois: avaliarAlinhamento(m, mmPx, mi.tornozeloNovo) }
  }
  it('o alvo de Fujisawa (62,5%) neste caso passa de 20° e de mMPTA 95°: bloqueado', () => {
    const r = plano(62.5)
    expect(r.mi.anguloGraus).toBeGreaterThan(HTO_CORRECAO_MAX_GRAUS)
    const b = bloqueioHto(r.mi.anguloGraus, r.depois.mMPTA)
    expect(b.bloqueado).toBe(true)
    expect(b.motivos.join(' ')).toMatch(/20°/)
    expect(b.motivos.join(' ')).toMatch(/95°/)
  })
  it('o exemplo abre com uma correção plausível (até 20° e mMPTA até 95°)', () => {
    const r = plano(ALVO_EXEMPLO_HTO)
    expect(r.mi.anguloGraus).toBeLessThanOrEqual(HTO_CORRECAO_MAX_GRAUS)
    expect(r.depois.mMPTA).toBeLessThanOrEqual(HTO_MPTA_MAX_GRAUS)
    expect(bloqueioHto(r.mi.anguloGraus, r.depois.mMPTA).bloqueado).toBe(false)
  })
  it('qualquer um dos dois limites basta para bloquear; NaN também bloqueia', () => {
    expect(bloqueioHto(21, 90).bloqueado).toBe(true)
    expect(bloqueioHto(10, 96).bloqueado).toBe(true)
    expect(bloqueioHto(12, 92).bloqueado).toBe(false)
    expect(bloqueioHto(Number.NaN, 90).bloqueado).toBe(true)
  })
})

describe('AB-02 · haste: catálogos separados e a mesma regra no automático e no manual', () => {
  it('fêmur e tíbia têm listas diferentes; a tíbia segue a técnica (255 a 465, Ø 8 a 13); o fêmur é genérico, com selo', () => {
    expect(catalogoHaste(true)).toBe(CATALOGO_HASTE_TIBIA)
    expect(catalogoHaste(false)).toBe(CATALOGO_HASTE_FEMUR)
    expect(CATALOGO_HASTE_TIBIA.comprimentos[0]).toBe(255)
    expect(CATALOGO_HASTE_TIBIA.comprimentos.at(-1)).toBe(465)
    expect(CATALOGO_HASTE_TIBIA.diametros).toEqual([8, 9, 10, 11, 12, 13])
    expect(CATALOGO_HASTE_TIBIA.fonte).toMatch(/Expert Tibial Nail/)
    expect(CATALOGO_HASTE_FEMUR.fonte).toBeNull()
    expect(CATALOGO_HASTE_FEMUR.nome).toMatch(/genérico \(forma aproximada\)/)
    expect(CATALOGO_HASTE_FEMUR.conferir && CATALOGO_HASTE_TIBIA.conferir).toBe(true)
  })
  it('a haste padrão nunca passa do alvo (o exemplo de 371,7 mm não abre com 380)', () => {
    const t = tamanhoHastePadrao(false, 371.7, 14.2)
    expect(t.comp).toBe(360)
    expect(t.comp).toBeLessThanOrEqual(371.7)
    expect(t.passa).toBe(false)
    expect(tamanhoHastePadrao(true, 340, 10.4)).toMatchObject({ comp: 330, diam: 10, passa: false })
  })
  it('Planejar sozinho escolhe o mesmo tamanho que o padrão manual', () => {
    const q = { entrada: vec(0, 0), alvo: vec(0, 1000), proxA: vec(0, 100), proxB: vec(0, 300), distA: vec(0, 600), distB: vec(0, 900), tracoA: vec(-20, 500), tracoB: vec(20, 500),
      lpA: vec(-15, 150), lpB: vec(15, 150), ldA: vec(-15, 900), ldB: vec(15, 900) } as MarcosDiafise
    for (const tibia of [false, true]) {
      const r = planejarHaste(q, 0.35, { tibia, istmoMm: 11.3 })
      const t = tamanhoHastePadrao(tibia, r.baseMm, 11.3)
      expect([r.comp, r.diam]).toEqual([t.comp, t.diam])
      expect(catalogoHaste(tibia).comprimentos).toContain(r.comp)
    }
  })
})

describe('AB-03 · DHS: parafuso de 12,7 mm e barril coerente', () => {
  it('a rosca é 12,7; a haste lisa cabe no canal; o barril é mais largo que o canal', () => {
    expect(DIM.dhs.parafusoDiamMm).toBe(12.7)
    expect(DIM.dhs.parafusoHasteMm).toBeLessThan(DIM.dhs.canalMm)
    expect(DIM.dhs.barrilDiamMm).toBeGreaterThan(DIM.dhs.canalMm)
    expect(DIM.dhs.barrilMm).toBe(38)
  })
})

describe('AB-04 · ângulos separados: DHS 130 a 150° (135 padrão); haste 125/130/135°', () => {
  it('cada implante tem o seu catálogo', () => {
    expect(angulosDoImplante('dhs')).toEqual([130, 135, 140, 145, 150])
    expect(angulosDoImplante('haste-curta')).toEqual([125, 130, 135])
    expect(CATALOGO_TT.anguloPadraoDhs).toBe(135)
    expect(anguloNoCatalogo(125, 'dhs')).toBe(130)
    expect(anguloNoCatalogo(150, 'haste-curta')).toBe(135)
  })
  it('o planejador sozinho não devolve DHS de 125° e aceita DHS de 145°', () => {
    const TT = { ...INICIAL_TT, tuber: vec(40, 480), pontaTroc: vec(82, 330), cortLat: vec(57, 640) }
    const mmPx = 25 / dist(TT.calA, TT.calB)
    expect(planejarTranstrocanterica(TT, mmPx, { tipo: 'dhs', anguloGraus: 125 }).anguloGraus).toBe(135)
    expect(planejarTranstrocanterica(TT, mmPx, { tipo: 'dhs', anguloGraus: 145 }).anguloGraus).toBe(145)
    expect(planejarTranstrocanterica(TT, mmPx, { tipo: 'haste-curta', anguloGraus: 145 }).anguloGraus).toBe(130)
  })
})

describe('AB-05 · cotovelo: frase de Mason só com o desvio medido', () => {
  it('100% da cabeça não é fragmento de Mason II', () => {
    const r = avaliarLaudo(L('cotovelo'), [{ id: 'superficie', rot: 'Superfície no fragmento', val: '100', un: '%' }])
    const t = textoLaudo(r)
    expect(t).not.toMatch(/Mason II modificado\./)
    expect(t).toMatch(/cabeça inteira, não um fragmento parcial/)
  })
  it('sem desvio medido, a fração sozinha não fala em Mason', () => {
    const t = textoLaudo(avaliarLaudo(L('cotovelo'), [{ id: 'superficie', rot: 'Superfície no fragmento', val: '45', un: '%' }]))
    expect(t).not.toMatch(/Mason/)
  })
  it.each(['20', '45'])('com desvio medido e largura de %s%%, pede conferir a área antes de considerar Mason II', (val) => {
    const r = avaliarLaudo(L('cotovelo'), [{ id: 'superficie', rot: 'Superfície no fragmento', val, un: '%' }, { id: 'desvio-fragmento', rot: 'Desvio', val: '3,2', un: 'mm' }])
    expect(r.sintese.frase).toMatch(/Antes de considerar Mason II/)
    expect(r.sintese.frase).toContain('A largura projetada não mede a área')
    expect(r.linhas.every(l => !l.grau && l.status === 'sem-referencia')).toBe(true)
  })
})

describe('AB-06 · acromioclavicular: um critério só (Rockwood pela coracoclavicular)', () => {
  it('nunca dá tipo III e V no mesmo caso; o desvio vertical não dá tipo', () => {
    const r = avaliarLaudo(L('acromioclavicular'), [{ id: 'aumento-cc', rot: 'Aumento coracoclavicular', val: '+106', un: '%' }, { id: 'desvio-vertical', rot: 'Desvio vertical', val: '162', un: '%' }])
    const graus = r.linhas.map((l) => l.grau).filter(Boolean)
    // Aumento de 106% está na faixa descrita para V. A direção exige confirmação clínica.
    expect(graus).toEqual([])
    expect(r.linhas[0].frase).toContain('faixa de V')
    expect(r.linhas[1].status).toBe('sem-referencia')
    const dv = L('acromioclavicular').medidas['desvio-vertical']
    expect(dv.faixas.every((f) => !f.grau)).toBe(true)
    expect(dv.faixas.every((f) => /regra do modelo, sem fonte/.test(f.texto))).toBe(true)
    expect(dv.conferir).toBe(true)
  })
})

describe('AB-07 · comprimento comercial: uma função para tudo', () => {
  it('2 em 2 até 60 e 5 em 5 depois; cefálico de 70 a 130 de 5 em 5', () => {
    expect(comprimentoComercial(47, 'usual', 'perto')).toBe(46)
    expect(comprimentoComercial(43, 'usual', 'cima')).toBe(44)
    expect(comprimentoComercial(64, 'usual', 'baixo')).toBe(60)
    expect(comprimentoComercial(68, 'usual', 'perto')).toBe(70)
    expect(comprimentoComercial(73.5, 'cefalico', 'perto')).toBe(75)
    expect(comprimentoComercial(73.5, 'cefalico', 'baixo')).toBe(70)
    expect(comprimentoComercial(107, 'canulado', 'baixo')).toBe(105)
    expect(comprimentoComercial(113, 'canulado', 'baixo')).toBe(110)
    expect(comprimentoComercial(40, 'cefalico')).toBe(70)
    expect(comprimentoComercial(Number.NaN)).toBeNaN()
    expect(CATALOGO_COMERCIAL.cefalico[0]).toBe(70)
    expect(CATALOGO_COMERCIAL.cefalico.at(-1)).toBe(130)
  })
  it('o catálogo genérico das placas é o mesmo da função', () => {
    expect(COMPRIMENTOS_GENERICOS).toEqual([...CATALOGO_COMERCIAL.usual])
    expect(COMPRIMENTOS_GENERICOS).not.toContain(64)
    expect(COMPRIMENTOS_GENERICOS).not.toContain(68)
  })
  it('bicortical e curto saem sempre de tamanhos comerciais', () => {
    for (let mm = 8; mm < 98; mm += 0.7) {
      expect(eComercial(parafusoBicortical(mm))).toBe(true)
      expect(eComercial(parafusoCurto(mm + 12, 2))).toBe(true)
    }
    expect(parafusoBicortical(62)).toBe(65)
  })
  it('o cefálico da transtrocantérica é sempre comercial', () => {
    const TT = { ...INICIAL_TT, tuber: vec(40, 480), pontaTroc: vec(82, 330), cortLat: vec(57, 640) }
    const mmPx = 25 / dist(TT.calA, TT.calB)
    for (const tipo of ['dhs', 'haste-curta'] as const) expect(eComercial(planejarTranstrocanterica(TT, mmPx, { tipo }).comprimentoParafusoMm, 'cefalico')).toBe(true)
  })
})

describe('AB-08 · metacarpo: a conduta do pós-op segue as faixas do colo', () => {
  it('não usa o trecho da diáfise e cita a fonte do colo', () => {
    const c = L('metacarpos-falanges').posOperatorio!.conduta
    expect(c.some((x) => /30° no mínimo, 20° no anular/.test(x.texto))).toBe(false)
    expect(c.some((x) => x.fonte === 'green7-7-274')).toBe(false)
    expect(c.some((x) => x.fonte === 'green7-7-271' && /70°/.test(x.texto) && /40°/.test(x.texto))).toBe(true)
  })
})

describe('AB-09 · transtrocantérica pré-op: sem implante, sem "falha da fixação"', () => {
  it('o colo em varo no pré não fala de fixação', () => {
    const r = avaliarLaudo(L('transtrocanterica'), [{ id: '2.4-ccd', rot: 'Colo-diáfise', val: '122,1', un: '°' }])
    expect(textoLaudo(r)).not.toMatch(/falha da fixação/)
  })
})

describe('AB-11 · alargamento: nunca negativo; jangada definida', () => {
  it('diferença negativa sai como 0 e "sem alargamento"', () => {
    expect(alargamentoExibido(-2.4)).toMatchObject({ mm: 0, sem: true })
    expect(alargamentoExibido(-2.4).nota).toMatch(/sem alargamento/)
    expect(alargamentoExibido(6.1)).toMatchObject({ mm: 6.1, sem: false })
    expect(DEFINICAO_JANGADA).toMatch(/subcondra/)
  })
})

describe('AB-12 · olécrano: furo a 20 mm do traço', () => {
  it('o furo do exemplo é o da regra (20 mm distal ao traço posterior)', () => {
    const c = CFG_R12B.olecrano, p = { ...c.inicial, ...c.implante!.inicial }
    const mmPx = 25 / dist(p.calA, p.calB)
    const f = furoDaBanda(p, mmPx, 5)
    expect(dist(f, FURO_OLE_EXEMPLO)).toBeLessThan(1)
    const d = distanciaAoLongoDoEixoAteReta(p.furo, { prox: p.ulA, dist: p.ulB }, p.tPost, p.bDist, mmPx)!
    expect(Math.abs(d.mm)).toBeCloseTo(DIM_BANDA.furoAoTracoMm, 0)
  })
})

describe('AB-14 · DHS: furos iguais no automático e no manual; −5 só com encurtamento', () => {
  it('a placa do Planejar sozinho tem o mesmo número de furos do molde manual', () => {
    const TT = { ...INICIAL_TT, tuber: vec(40, 480), pontaTroc: vec(82, 330), cortLat: vec(57, 640) }
    const mmPx = 25 / dist(TT.calA, TT.calB)
    expect(planejarTranstrocanterica(TT, mmPx, { tipo: 'dhs' }).furosPlaca).toBe(DIM.dhs.furos)
    const r = planejarTranstrocanterica(TT, mmPx, { tipo: 'dhs', classificacao: 'A1', compressao: false })
    expect(JSON.stringify(r.escolhas)).not.toMatch(/regra do serviço/)
  })
})

describe('AB-15 · colo do fêmur: três canulados e entrada por extenso', () => {
  it('a montagem é de três e a entrada diz acima ou abaixo', () => {
    expect(MONTAGEM_CANULADOS.n).toBe(3)
    expect(MONTAGEM_CANULADOS.texto).toMatch(/triângulo invertido/)
    expect(entradaTrocanterMenorTexto(-6.3)).toEqual({ texto: '6,3 mm acima do trocânter menor', abaixo: false })
    expect(entradaTrocanterMenorTexto(4)).toEqual({ texto: '4,0 mm abaixo do trocânter menor', abaixo: true })
  })
})

describe('AB-16 · escala de exemplo: mm de implante com "≈"', () => {
  it('cartões em mm e rótulos do desenho ganham "≈"; graus não', () => {
    const itens = aproximarMm([{ val: '380 × 14', un: 'mm' }, { val: '130', un: '°' }, { val: '—', un: 'mm' }], true)
    expect(itens.map((x) => x.val)).toEqual(['≈380 × 14', '130', '—'])
    expect(aproximarMm([{ val: '12', un: 'mm' }], false)[0].val).toBe('12')
    expect(aproximarTexto('Haste 380 × Ø 14 mm', true)).toBe('≈ Haste 380 × Ø 14 mm')
    expect(aproximarTexto('reduzida', true)).toBe('reduzida')
    expect(aproximar(aproximar('12'))).toBe('≈12')
    expect(lerValor('≈380').nums).toEqual([380])
  })
})

describe('AB-17 · rádio distal: gota de lágrima fora do normal vira alerta no laudo', () => {
  it('51,5° (normal ≈ 70°) é alterado, com a referência', () => {
    expect(gotaLagrimaForaDoNormal(51.5)).toBe('baixa')
    expect(gotaLagrimaForaDoNormal(70)).toBeNull()
    const r = avaliarLaudo(L('radio-distal'), [{ id: '2.7-gota-de-lagrima', rot: 'Gota de lágrima', val: '51,5', un: '°' }])
    const l = r.linhas.find((x) => x.id === '2.7-gota-de-lagrima')!
    expect(l.status).toBe('alterado')
    expect(l.frase).toMatch(/70°/)
    expect(r.sintese.frase).toContain('Conferir a gota de lágrima no perfil')
    expect(r.sintese.frase).toContain('regra do modelo, sem fonte')
    expect(r.sintese.frase).not.toContain('fora da faixa')
  })
})
