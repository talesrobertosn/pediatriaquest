import { describe, expect, it } from 'vitest'
import { dist, vec } from '../../src/planejador/nucleo/geometria'
import { anguloColoDiafise } from '../../src/planejador/nucleo/femurProximal'
import { INICIAL_TT } from '../../src/planejador/modulos/ModuloTranstrocanterica'
import {
  CATALOGO_TT, angulosDoImplante, anguloDoCatalogo, arredondarCatalogo, bordaAoCalcarMm, descreverTipo, escalaPelaCabeca, planejarColoFemur, planejarTranstrocanterica, reduzirCabecaColo, girarEm, planejarEscafoide,
} from '../../src/planejador/nucleo/autoImplante'

const TT = { ...INICIAL_TT, tuber: vec(40, 480), pontaTroc: vec(82, 330), cortLat: vec(57, 640) }
const mmPx = 25 / dist(TT.calA, TT.calB)
/** escala de um fêmur adulto (o marcador de 25 mm do exemplo dá cefálicos abaixo de 70 mm, fora do catálogo comercial; AB-07) */
const mmPxAdulto = mmPx * 1.25

describe('catálogo', () => {
  it('arredonda para baixo de 5 em 5', () => {
    expect(arredondarCatalogo(97.9)).toBe(95)
    expect(arredondarCatalogo(100)).toBe(100)
    expect(arredondarCatalogo(NaN)).toBeNaN()
  })
  it('ângulo: o menor do catálogo que não fica abaixo do colo nativo', () => {
    expect(anguloDoCatalogo(127, [125, 130, 135])).toBe(130)
    expect(anguloDoCatalogo(118, [125, 130, 135])).toBe(125)
    expect(anguloDoCatalogo(141, [125, 130, 135])).toBe(135)
  })
  it('escala estimada pela cabeça', () => {
    expect(escalaPelaCabeca(vec(0, 0), vec(96, 0))).toBeCloseTo(0.5)
    expect(escalaPelaCabeca(vec(0, 0), vec(0, 0))).toBeNaN()
  })
})

describe('transtrocantérica: caso de exemplo (na posição reduzida)', () => {
  for (const tipo of ['haste-curta', 'dhs'] as const) {
    for (const anguloGraus of angulosDoImplante(tipo)) {
      it(`${tipo} ${anguloGraus}°: colo reduzido ao ângulo, ponta a 8 mm do ápice, TAD < 25, tamanho de catálogo`, () => {
        const r = planejarTranstrocanterica(TT, mmPxAdulto, { tipo, anguloGraus, passaNaHaste: () => true })
        expect(r.ok).toBe(true)
        expect(r.anguloGraus).toBe(anguloGraus)
        expect(r.comprimentoParafusoMm % 5).toBe(0)
        expect(r.comprimentoParafusoMm).toBeLessThanOrEqual(r.comprimentoMedidoMm)
        expect(r.folgaLateralMm).toBeGreaterThanOrEqual(0)
        expect(r.pontaApiceApMm).toBeGreaterThan(7)
        expect(r.pontaApiceApMm).toBeLessThan(9.5)
        expect(r.tadEstimadaMm).toBeLessThan(25)
        // a ponta fica dentro da cabeça reduzida
        expect(dist(r.ponta, r.reducao.centroReduzido)).toBeLessThan(r.reducao.raio)
        expect(r.folgaColoMm.inferior).toBeGreaterThan(0)
        expect(r.folgaColoMm.superior).toBeGreaterThan(0)
        for (const e of r.escolhas) expect(e.regra.length).toBeGreaterThan(5)
        if (tipo === 'dhs') expect(r.furosPlaca).toBe(CATALOGO_TT.furosPlaca)
        else { expect(r.entrada).toBeDefined(); expect(r.hasteDiamMm).toBe(10) }
      })
    }
  }
  it('compressão esperada (A2): escolha 5 mm menor que a medida, folga lateral de 5 a 10 mm', () => {
    const r = planejarTranstrocanterica(TT, mmPxAdulto, { tipo: 'haste-curta', classificacao: 'A2' })
    expect(r.compressao).toBe(true)
    expect(r.folgaLateralMm).toBeGreaterThanOrEqual(5)
    expect(r.folgaLateralMm).toBeLessThan(10)
    const s = planejarTranstrocanterica(TT, mmPxAdulto, { tipo: 'haste-curta', compressao: false })
    expect(s.folgaLateralMm).toBeLessThan(5)
  })
  it('redução: o colo reduzido fica no ângulo do implante', () => {
    const r = reduzirCabecaColo(TT, TT.calcarA, 130)
    const q = r.marcos
    const c = vec((q.cabecaA.x + q.cabecaB.x) / 2, (q.cabecaA.y + q.cabecaB.y) / 2), mc = vec((q.coloA.x + q.coloB.x) / 2, (q.coloA.y + q.coloB.y) / 2)
    expect(anguloColoDiafise(c, mc, q.diafA, q.diafB)).toBeCloseTo(130, 5)
  })
  it('centro-baixo: Parker menor (mais inferior) que centro-centro', () => {
    const c = planejarTranstrocanterica(TT, mmPx, { tipo: 'dhs' }), i = planejarTranstrocanterica(TT, mmPx, { tipo: 'dhs', alvo: 'inferior' })
    expect(i.parker).toBeLessThan(c.parker)
  })
  it('entrada da haste: a menor medialização que o molde aceita', () => {
    const r = planejarTranstrocanterica(TT, mmPx, { tipo: 'haste-curta', passaNaHaste: (e) => e.x > TT.pontaTroc.x + 3 / mmPx })
    expect(r.entradaMedialMm).toBeGreaterThan(2.9)
    expect(r.entradaMedialMm).toBeLessThan(4)
  })
  it('tipo: só descreve o que os livros dizem', () => {
    expect(descreverTipo(15, undefined)).toBeNull()
    expect(descreverTipo(30, undefined)).toBeNull()
    expect(descreverTipo(30, 'A2')).toBeNull()
    expect(descreverTipo(15, 'A1')).toBeNull()
    expect(descreverTipo(null, 'A2')).toBeNull()
    expect(descreverTipo(20.5, 'A2')?.valor).toBe('haste')
    expect(descreverTipo(30, 'A1')?.valor).toBe('DHS ou haste')
    expect(descreverTipo(30, 'A3')?.valor).toBe('haste')
    expect(descreverTipo(null, undefined)).toBeNull()
  })
})

describe('transtrocantérica: plano de referência feito à mão (haste cefalomedular, sem calibração)', () => {
  // números do plano à mão (coordenadas da imagem, não a imagem): cabeça (272,422) r 68; eixo (100,600)-(95,700);
  // entrada (112,362); cortical lateral (60,583); escala 48 mm / 136 px; colo ≈102° → 130°; medida 115, escolha 110
  const m = {
    cabecaA: vec(204, 422), cabecaB: vec(340, 422), coloA: vec(215, 380), coloB: vec(230, 492), calcarA: vec(215, 505),
    diafA: vec(100, 600), diafB: vec(95, 700), cortLat: vec(60, 583), pontaTroc: vec(112, 362),
  }
  it('chega perto do plano à mão', () => {
    const esc = escalaPelaCabeca(m.cabecaA, m.cabecaB)
    const r = planejarTranstrocanterica(m, esc, { tipo: 'haste-curta', classificacao: 'A2', passaNaHaste: () => true })
    expect(r.ok).toBe(true)
    expect(r.anguloGraus).toBe(130)
    // os marcos do colo e do calcar aqui são aproximados (o plano à mão não os traz): só a ordem de grandeza
    expect(r.comprimentoParafusoMm).toBeGreaterThanOrEqual(80)
    expect(r.comprimentoParafusoMm).toBeLessThanOrEqual(120)
    expect(r.compressao).toBe(true)
    expect(r.comprimentoMedidoMm - r.comprimentoParafusoMm).toBeGreaterThanOrEqual(5)
    expect(r.reducao.ccdHojeGraus).toBeLessThan(120)
    expect(r.pontaApiceApMm).toBeLessThan(10)
  })
})

describe('colo do fêmur: três canulados', () => {
  // fêmur sintético em mm (1 px = 1 mm): cabeça r 23 em (100,100), colo a 135°, diáfise vertical em x 145
  const m = {
    cabecaA: vec(77, 100), cabecaB: vec(123, 100), coloA: vec(138.9, 117.7), coloB: vec(117.7, 138.9),
    diafA: vec(145, 150), diafB: vec(145, 300), calcar: vec(125, 170), trocMenor: vec(130, 215), cortLat: vec(165, 200),
  }
  it('inferior junto ao calcar, paralelos, ponta antes do contorno, entrada não abaixo do trocânter menor', () => {
    const r = planejarColoFemur(m, 1)
    expect(r.ok).toBe(true)
    expect(r.bordaCalcarMm).toBeGreaterThanOrEqual(1.99)
    expect(r.bordaCalcarMm).toBeLessThan(4)
    expect(r.afastamentoMm).toBeGreaterThanOrEqual(10)
    for (const v of r.pontaContornoMm) { expect(v).toBeGreaterThanOrEqual(5); expect(v).toBeLessThanOrEqual(15.01) }
    expect(r.inferior.comprimentoMm % 5).toBe(0)
    expect(r.superior.comprimentoMm % 5).toBe(0)
    expect(r.entradaAbaixoTrocanterMenorMm).toBeLessThanOrEqual(0.5)
    expect(r.avisos).toEqual([])
  })
  it('a medida do módulo depois de Aplicar é a mesma borda ao calcar do plano', () => {
    const r = planejarColoFemur(m, 1)
    const b = bordaAoCalcarMm(r.inferior.entrada, r.inferior.ponta, m, 1, 7)
    expect(b).toBeCloseTo(r.bordaCalcarMm, 6)
    expect(b).toBeLessThan(4)
  })
  it('desviada: a cabeça gira em torno da ponta inferior do traço até 130° e o plano é feito nela', () => {
    // cabeça caída em varo: gira 15° em torno da ponta do traço
    const pv = vec(118, 140)
    const caida = { ...m, tracoA: vec(130, 95), tracoB: pv, cabecaA: girarEm(m.cabecaA, pv, -15), cabecaB: girarEm(m.cabecaB, pv, -15) }
    const r = planejarColoFemur(caida, 1, { reduzir: true })
    const q = r.reducao
    expect(Math.abs(q.ccdHojeGraus - 130)).toBeGreaterThan(5)
    const cab = { A: girarEm(caida.cabecaA, pv, q.graus), B: girarEm(caida.cabecaB, pv, q.graus) }
    expect(anguloColoDiafise(vec((cab.A.x + cab.B.x) / 2, (cab.A.y + cab.B.y) / 2), vec((m.coloA.x + m.coloB.x) / 2, (m.coloA.y + m.coloB.y) / 2), m.diafA, m.diafB)).toBeCloseTo(130, 0)
    expect(dist(r.inferior.ponta, q.centroReduzido)).toBeLessThan(q.raio)
  })
  it('cabeça desviada: avisa em vez de inventar', () => {
    const r = planejarColoFemur({ ...m, cabecaA: vec(37, 40), cabecaB: vec(83, 40) }, 1)
    expect(r.avisos.length).toBeGreaterThan(0)
  })
})

describe('planejar sozinho: escafoide', () => {
  const m = { poloDist: vec(0, 0), poloProx: vec(0, 30), cDist: vec(0, 2), cProx: vec(0, 28), bDist: vec(-6, 15), bProx: vec(-6, 15) }
  it('sem desvio: fio de polo a polo e parafuso 4 mm menor', () => {
    const r = planejarEscafoide(m, 1)
    expect(r.fioMm).toBeCloseTo(30, 5)
    expect(r.comprimentoMm).toBe(26)
  })
  it('com degrau de 2 mm, planeja no reduzido: o polo proximal volta para o eixo', () => {
    const r = planejarEscafoide({ ...m, poloProx: vec(2, 30), cProx: vec(2, 28), bProx: vec(-4, 15) }, 1)
    expect(r.desvioMm).toBeCloseTo(2, 5)
    expect(r.saida.x).toBeCloseTo(0, 5)
    expect(r.comprimentoMm).toBe(26)
  })
})

describe('colo do fêmur: caso de exemplo (a regra com fonte manda)', () => {
  // os pontos de partida do caso real da tela (Fratura.tsx, CF_INICIAL), escala de exemplo 75 px = 25 mm
  const m = {
    cabecaA: vec(1005, 520), cabecaB: vec(1165, 520), coloA: vec(1218, 540), coloB: vec(1118, 640),
    diafA: vec(1231, 860), diafB: vec(1230, 1080), tracoA: vec(1178, 448), tracoB: vec(1108, 602), calcar: vec(1132, 700), trocMenor: vec(1095, 760),
    cortLat: vec(1318, 720),
  }
  it('o inferior fica a menos de 4 mm do calcar (Campbell), sem o limite de 70% sem fonte travar', () => {
    const r = planejarColoFemur(m, 25 / 75)
    expect(r.bordaCalcarMm).toBeLessThan(4)
    expect(r.bordaCalcarMm).toBeGreaterThanOrEqual(1.99)
    expect(Number.isFinite(r.inferior.ponta.x)).toBe(true)
  })
})
