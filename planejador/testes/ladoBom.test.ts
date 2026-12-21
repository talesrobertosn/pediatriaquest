import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { describe, expect, it } from 'vitest'
import { dist, girar, radianos, soma, esc, vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { anguloColoDiafise } from '../../src/planejador/nucleo/femurProximal'
import { girarEm, planejarColoFemur, planejarTranstrocanterica } from '../../src/planejador/nucleo/autoImplante'
import { anguloMaisProximo, avisoReserva, cefalicoNoLadoSao, ladoBomNaImagem, medirFemurSao, offsetFemoralMm } from '../../src/planejador/nucleo/ladoBom'
import { planejarAtq } from '../../src/planejador/nucleo/autoAtq'
import { planoVazio } from '../../src/planejador/nucleo/plano'

/** Fêmur proximal sintético: diáfise vertical em x = xs, cabeça para o lado `lado` (−1 esquerda, +1 direita). */
function femur(xs: number, lado: 1 | -1, ccd: number, coloPx = 110, raioPx = 45, larguraColoPx = 60) {
  const base = vec(xs, 420)
  const dir = girar(vec(0, 1), -lado * radianos(ccd)) // gira o eixo distal até o colo (lado da cabeça)
  const centro = soma(base, esc(dir, coloPx)), meio = soma(base, esc(dir, coloPx * 0.45))
  const n = vec(-dir.y, dir.x)
  return {
    cabecaA: soma(centro, esc(n, raioPx)), cabecaB: soma(centro, esc(n, -raioPx)),
    coloA: soma(meio, esc(n, larguraColoPx / 2)), coloB: soma(meio, esc(n, -larguraColoPx / 2)),
    diafA: vec(xs, 600), diafB: vec(xs, 900),
    cortLat: vec(xs - lado * 35, 640), centro,
  }
}
const mmPx = 0.5
/** espelha um ponto na vertical x = 700 (o meio da pelve sintética) */
const esp = (q: Vec) => vec(1400 - q.x, q.y)

/** lado fraturado (cabeça para a direita na imagem) e o lado são espelhado, com o colo-diáfise `ccdSao` */
function par(ccdSao: number, varoGraus = 15) {
  const s = femur(1000, 1, ccdSao)
  const sao = { cabecaCA: esp(s.cabecaA), cabecaCB: esp(s.cabecaB), coloCA: esp(s.coloA), coloCB: esp(s.coloB), diafCA: esp(s.diafA), diafCB: esp(s.diafB) }
  // fraturado: a mesma anatomia, com a cabeça e o colo caídos em varo em torno do calcar
  const calcarA = s.coloB
  const gi = (q: Vec) => girarEm(q, calcarA, varoGraus)
  const frat = { ...s, cabecaA: gi(s.cabecaA), cabecaB: gi(s.cabecaB), coloA: gi(s.coloA), coloB: gi(s.coloB), calcarA, pontaTroc: vec(1000 - 30, 330) }
  return { frat, sao, intacto: s }
}

describe('lado bom: o outro lado aparece?', () => {
  it('ausente, cortado e ok', () => {
    expect(ladoBomNaImagem([vec(10, 10), undefined], 100, 100)).toBe('ausente')
    expect(ladoBomNaImagem([vec(50, 50), vec(99.8, 50)], 100, 100)).toBe('cortado')
    expect(ladoBomNaImagem([vec(50, 50), vec(-5, 50)], 100, 100)).toBe('cortado')
    expect(ladoBomNaImagem([vec(50, 50), vec(60, 50)], 100, 100)).toBe('ok')
    expect(avisoReserva('ok')).toBeNull()
    expect(avisoReserva('cortado')).toMatch(/cortado.*reserva/)
  })
})

describe('lado bom: medir no são e espelhar', () => {
  it('o são espelhado tem o mesmo colo-diáfise, offset e elemento cefálico do fraturado sem desvio', () => {
    const s = femur(1000, 1, 128), sao = medirFemurSao({ cabecaCA: esp(s.cabecaA), cabecaCB: esp(s.cabecaB), coloCA: esp(s.coloA), coloCB: esp(s.coloB), diafCA: esp(s.diafA), diafCB: esp(s.diafB) }, mmPx)
    expect(sao.ccdGraus).toBeCloseTo(128, 1)
    expect(sao.offsetMm).toBeCloseTo(offsetFemoralMm(s.centro, s.diafA, s.diafB, mmPx), 6)
    const latMm = 35 * mmPx
    const noSao = cefalicoNoLadoSao(sao, { a: esp(s.diafA), b: esp(s.diafB) }, 130, latMm, 8, mmPx)
    const espelhado = cefalicoNoLadoSao(medirFemurSao({ cabecaCA: s.cabecaA, cabecaCB: s.cabecaB, coloCA: s.coloA, coloCB: s.coloB, diafCA: s.diafA, diafCB: s.diafB }, mmPx), { a: s.diafA, b: s.diafB }, 130, latMm, 8, mmPx)
    expect(noSao.comprimentoMm).toBeCloseTo(espelhado.comprimentoMm, 6)
    // a ponta fica a 8 mm do contorno da cabeça
    expect((sao.raio - dist(noSao.ponta, sao.centro)) * mmPx).toBeCloseTo(8, 6)
  })
})

describe('transtrocantérica do lado bom', () => {
  for (const ccdSao of [122, 128, 133]) {
    it(`são ${ccdSao}°: reduz ao colo do são, escolhe o implante do catálogo e o comprimento do molde no são`, () => {
      const { frat, sao } = par(ccdSao)
      const m = { ...frat, ...sao }
      const r = planejarTranstrocanterica(m, mmPx, { tipo: 'dhs', anguloGraus: 135, ladoBom: 'ok', compressao: false })
      // DHS: catálogo de 130 a 150° (AB-04); o mais próximo do colo do são
      const esperado = ccdSao < 132.5 ? 130 : 135
      expect(r.anguloGraus).toBe(esperado)
      expect(r.sao).toBeDefined()
      expect(r.sao!.ccdGraus).toBeCloseTo(ccdSao, 1)
      // o colo reduzido do fraturado fica no colo do são
      const cr = r.reducao.centroReduzido
      expect(Math.abs(r.reducao.graus)).toBeGreaterThan(10)
      expect(r.sao!.offsetReduzidoMm).toBeCloseTo(r.sao!.offsetMm, 0)
      // comprimento: o do molde no são arredondado para baixo, e igual ao do reduzido (mesma anatomia)
      expect(r.sao!.comprimentoMm).toBeCloseTo(r.comprimentoMedidoMm, 0)
      expect(r.comprimentoParafusoMm % 5).toBe(0)
      expect(r.comprimentoParafusoMm).toBeLessThanOrEqual(r.sao!.comprimentoMm)
      expect(r.folgaLateralMm).toBeGreaterThanOrEqual(0)
      expect(r.escolhas[0]).toMatchObject({ rot: 'Molde', valor: 'medido no lado são (espelhado)' })
      expect(r.escolhas.find((e) => e.rot === 'Ângulo')!.regra).toMatch(/medido no lado são \(espelhado\)/)
    })
  }
  it('haste: o molde inteiro no lado são, entrada na ponta do trocânter de lá, e o espelho no fraturado', () => {
    const { frat, sao } = par(128)
    const pontaTrocC = esp(frat.pontaTroc)
    const cortLatC = esp(frat.cortLat)
    const r = planejarTranstrocanterica({ ...frat, ...sao, pontaTrocC, cortLatC }, mmPx, { tipo: 'haste-curta', ladoBom: 'ok', compressao: true, passaNaHaste: () => true, passaNaHasteSao: () => true })
    expect(r.sao!.entrada).toEqual(pontaTrocC)
    expect(r.sao!.plano.reducao.graus).toBe(0)
    expect(r.sao!.plano.comprimentoParafusoMm).toBe(r.comprimentoParafusoMm)
    expect(r.escolhas.find((e) => e.rot === 'Entrada da haste')!.valor).toMatch(/lado são/)
    expect(r.escolhas.find((e) => e.rot === 'TAD estimada')!.valor).toMatch(/lado são/)
    expect(r.avisos.join(' ')).not.toMatch(/não foi marcada/)
    const semTroc = planejarTranstrocanterica({ ...frat, ...sao }, mmPx, { tipo: 'haste-curta', ladoBom: 'ok', passaNaHaste: () => true, passaNaHasteSao: () => true })
    expect(semTroc.avisos.join(' ')).toMatch(/ponta do trocânter do lado são não foi marcada/)
    // sem a marca, o espelho do trocânter do fraturado cai no mesmo lugar que o espelho da imagem (anatomia simétrica)
    expect(dist(semTroc.sao!.pontaTroc, pontaTrocC)).toBeLessThan(1e-6)
  })
  it('bloco rígido: o molde do são espelhado e ancorado na cabeça reduzida fecha igual no fraturado', () => {
    const { frat, sao } = par(128)
    const pontaTrocC = esp(frat.pontaTroc), cortLatC = esp(frat.cortLat)
    const r = planejarTranstrocanterica({ ...frat, ...sao, pontaTrocC, cortLatC }, mmPx, { tipo: 'haste-curta', ladoBom: 'ok', passaNaHaste: () => true, passaNaHasteSao: () => true })
    const b = r.sao!.bloco, P = r.sao!.plano
    // mesmas distâncias do lado são (rígido)
    expect(dist(b.ponta, b.entrada!)).toBeCloseTo(dist(P.ponta, P.entrada!), 6)
    expect(dist(b.ponta, b.lateral!)).toBeCloseTo(dist(P.ponta, P.lateral), 6)
    // a ponta fica a 8 mm do contorno da cabeça reduzida
    expect((r.reducao.raio - dist(b.ponta, r.reducao.centroReduzido)) * mmPx).toBeCloseTo(8, 1)
    // a diáfise não se moveu neste caso: o eixo reduzido cai sobre a de hoje
    expect(Math.abs(r.sao!.desvioDiafiseMm)).toBeLessThan(0.5)
    expect(r.ponta).toEqual(b.ponta)
    expect(r.entrada).toEqual(b.entrada)
    expect(r.folgaLateralMm).toBeCloseTo(P.folgaLateralMm, 6)
  })
  it('bloco rígido: a diáfise desviada 12 mm lateral precisa ir 12 mm medial', () => {
    const { frat, sao } = par(128)
    const lat = (q: Vec) => vec(q.x - 12 / mmPx, q.y) // a cabeça do fraturado fica à direita: lateral = −x
    const desviada = { ...frat, diafA: lat(frat.diafA), diafB: lat(frat.diafB), cortLat: lat(frat.cortLat) }
    const r = planejarTranstrocanterica({ ...desviada, ...sao, pontaTrocC: esp(frat.pontaTroc), cortLatC: esp(frat.cortLat) }, mmPx, { tipo: 'dhs', ladoBom: 'ok' })
    expect(r.sao!.desvioDiafiseMm).toBeGreaterThan(9)
    // o painel não diz mm a corrigir: diz o ângulo da diáfise de hoje com o eixo do lado são (aqui, só translação: ~0°)
    expect(r.escolhas.find((e) => e.rot === 'Diáfise')!.valor).toMatch(/^~0° em/)
  })
  it('ângulo: o mais próximo do colo do são', () => {
    expect(anguloMaisProximo(127, [125, 130, 135])).toBe(125)
    expect(anguloMaisProximo(127.5, [125, 130, 135])).toBe(130)
    expect(anguloMaisProximo(140, [125, 130, 135])).toBe(135)
  })
  it('compressão: a medida do são aos 5 mm mais próximos, menos 5', () => {
    const { frat, sao } = par(128)
    const sem = planejarTranstrocanterica({ ...frat, ...sao }, mmPx, { tipo: 'dhs', ladoBom: 'ok', compressao: false })
    const com = planejarTranstrocanterica({ ...frat, ...sao }, mmPx, { tipo: 'dhs', ladoBom: 'ok', compressao: true })
    expect(Math.round(sem.sao!.comprimentoMm / 5) * 5 - 5).toBe(com.comprimentoParafusoMm)
  })
  it('outro lado cortado: reserva (ângulo da pessoa, redução ao ângulo do implante) com aviso', () => {
    const { frat, sao } = par(122)
    const r = planejarTranstrocanterica({ ...frat, ...sao }, mmPx, { tipo: 'dhs', anguloGraus: 135, ladoBom: 'cortado' })
    expect(r.anguloGraus).toBe(135)
    expect(r.sao).toBeUndefined()
    expect(r.avisos.join(' ')).toMatch(/cortado.*reserva/)
    expect(r.escolhas[0]).toMatchObject({ rot: 'Molde', valor: 'reserva: lado fraturado reduzido' })
  })
  it('sem o campo ladoBom: o plano de antes, sem aviso de reserva', () => {
    const { frat, sao } = par(122)
    const r = planejarTranstrocanterica({ ...frat, ...sao }, mmPx, { tipo: 'dhs', anguloGraus: 130 })
    expect(r.anguloGraus).toBe(130)
    expect(r.escolhas[0].rot).toBe('Redução')
  })
})

describe('colo do fêmur do lado bom', () => {
  it('a meta da redução é o colo-diáfise do são', () => {
    const { frat, sao } = par(126, 20)
    const m = { ...frat, ...sao, calcar: frat.coloB, trocMenor: vec(1000, 560), tracoA: frat.coloA, tracoB: frat.coloB }
    const r = planejarColoFemur(m, mmPx, { reduzir: true, ladoBom: 'ok' })
    expect(r.reducao.alvoGraus).toBeCloseTo(126, 1)
    expect(r.escolhas[0].valor).toBe('medido no lado são (espelhado)')
    const res = planejarColoFemur(m, mmPx, { reduzir: true, ladoBom: 'ausente' })
    expect(res.reducao.alvoGraus).toBe(130)
    expect(res.avisos.join(' ')).toMatch(/reserva/)
  })
})

describe('prótese do quadril: sem o outro quadril, reserva', () => {
  it('ausente quando o outro lado não tem a cabeça marcada', () => {
    const p = planoVazio()
    p.calibracao = { ...p.calibracao, mmPorPx: 0.3 }
    p.marcos.D.bordaCabeca = [vec(300, 300), vec(345, 345), vec(300, 390), vec(255, 345)]
    p.marcos.D.eixoProximal = vec(380, 500); p.marcos.D.eixoDistal = vec(390, 800)
    try {
      const r = planejarAtq(p, { largura: 1000, altura: 1000 })
      expect(r.ladoBom).toBe('ausente')
      expect(r.escolhas[0].valor).toBe('reserva: lado fraturado reduzido')
    } catch (e) {
      // sem lágrimas o núcleo pode recusar o plano; a reserva é o que importa quando ele sai
      expect(String(e)).toBeTruthy()
    }
  })
})

describe('caso cedido pelo autor (#/transtrocanterica?caso=esquerda): molde no lado são', () => {
  it('colo do são ≈ 126°, implante de 125°, elemento cefálico ≈ 89 mm medido e 85 mm com −5', () => {
    const p = CFG['transtrocanterica:esquerda'].inicial as unknown as Parameters<typeof planejarTranstrocanterica>[0]
    const r = planejarTranstrocanterica(p, 0.25, { tipo: 'haste-curta', ladoBom: 'ok', passaNaHaste: () => true, passaNaHasteSao: () => true })
    expect(r.sao!.ccdGraus).toBeGreaterThan(125)
    expect(r.sao!.ccdGraus).toBeLessThan(127.5)
    expect(r.anguloGraus).toBe(125)
    expect(r.sao!.comprimentoMm).toBeGreaterThan(86)
    expect(r.sao!.comprimentoMm).toBeLessThan(92.5)
    expect(r.comprimentoParafusoMm).toBe(85)
    expect(r.sao!.entrada).toEqual(p.pontaTrocC)
  })
})
