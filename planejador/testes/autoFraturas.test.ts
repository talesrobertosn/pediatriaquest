import { describe, expect, it } from 'vitest'
import { dist, girar, radianos, sub, unit, vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { ajusteRigido, anguloDiafiseHoje } from '../../src/planejador/nucleo/ladoBom'
import { alturaPelaJangada, ateSubcondral, planejarFiosMetacarpo, reduzirMetacarpo, maiorAte, planejarBanda, planejarClavicula, reduzirClavicula, parafusoBicortical, parafusoCurto, parafusosVolar, placaVolarPadrao, planejarHaste, planejarTornozelo, reduzirDiafise, reduzirFibula, reduzirRadio, reduzirUmero, type MarcosDiafise, type MarcosRadio, type MarcosTornozelo } from '../../src/planejador/nucleo/autoFraturas'
import { inclinacaoRadial, tiltVolar } from '../../src/planejador/nucleo/radioDistal'

const perto = (a: Vec, b: Vec, tol = 1e-6) => expect(dist(a, b)).toBeLessThan(tol)

describe('ajuste rígido do lado são ao fraturado', () => {
  it('espelha e gira: leva os marcos exatamente quando a forma é a mesma', () => {
    const sao = [vec(100, 100), vec(120, 400), vec(90, 700)]
    // o fraturado: o mesmo osso espelhado (x → 1000 − x), girado 7° em torno de (900, 400)
    const g = (q: Vec) => { const r = girar(vec(q.x - 900, q.y - 400), radianos(7)); return vec(900 + r.x, 400 + r.y) }
    const frat = sao.map((q) => g(vec(1000 - q.x, q.y)))
    const T = ajusteRigido(sao, frat)
    sao.forEach((q, i) => perto(T(q), frat[i], 1e-6))
    // a distância entre pontos não muda (bloco rígido)
    expect(dist(T(vec(0, 0)), T(vec(30, 40)))).toBeCloseTo(50, 6)
  })
})

describe('tamanhos de catálogo', () => {
  it('bicortical: largura + 2, para cima de 2 em 2', () => {
    expect(parafusoBicortical(42.1)).toBe(46)
    expect(parafusoBicortical(34)).toBe(36)
    expect(parafusoBicortical(Number.NaN)).toBeNaN()
  })
  it('curto: medida − desconto, para baixo', () => {
    expect(parafusoCurto(21.7, 2)).toBe(18)
    expect(parafusoCurto(20, 2)).toBe(18)
  })
  it('o maior do catálogo que não passa', () => {
    expect(maiorAte(373, [300, 320, 340, 360, 380])).toBe(360)
    expect(maiorAte(15.5, [9, 10, 11, 12, 13, 14])).toBe(14)
    expect(maiorAte(250, [300, 320])).toBe(300)
  })
})

/** Fêmur sintético reto (eixo vertical em x = 500), 0,25 mm/px; distal angulado `ang` graus em torno do traço. */
function femur(ang: number): MarcosDiafise {
  const traco = vec(500, 800)
  const gi = (q: Vec) => { const r = girar(vec(q.x - traco.x, q.y - traco.y), radianos(ang)); return vec(traco.x + r.x, traco.y + r.y) }
  return {
    entrada: vec(500, 100), alvo: gi(vec(500, 1560)), proxA: vec(500, 300), proxB: vec(500, 700), distA: gi(vec(500, 900)), distB: gi(vec(500, 1400)),
    tracoA: vec(480, 790), tracoB: vec(520, 810), lpA: vec(580, 260), lpB: vec(420, 260), ldA: gi(vec(570, 1530)), ldB: gi(vec(430, 1530)),
  }
}

describe('haste na diáfise', () => {
  it('a redução alinha o distal ao proximal (o ângulo corrigido)', () => {
    const r = reduzirDiafise(femur(12), 0.25)
    expect(r.graus).toBeCloseTo(12, 5)
    expect(Math.abs(r.p.alvo.x - 500)).toBeLessThan(1e-6)
  })
  it('comprimento, diâmetro e bloqueios pela largura no furo', () => {
    const q = reduzirDiafise(femur(10), 0.25).p
    const r = planejarHaste(q, 0.25, { tibia: false, istmoMm: 12.6 })
    expect(r.medidoMm).toBeCloseTo(365, 5)
    expect(r.comp).toBe(360) // não passa do alvo
    expect(r.diam).toBe(12) // não maior que o istmo
    expect(r.bp.larguraMm).toBeCloseTo(40, 6)
    expect(r.bp.comprimentoMm).toBe(42)
    expect(dist(r.bp.a, r.bp.b) * 0.25).toBeCloseTo(42, 6)
    // o parafuso proximal começa na cortical de entrada e cruza a haste
    perto(r.bp.a, vec(580, 260))
    expect(r.bd.comprimentoMm).toBe(38)
    // o furo distal ficou dentro da haste (a 10 mm da ponta, no máximo)
    expect(r.bd.centro.y).toBeLessThanOrEqual(100 + (360 - 10) / 0.25 + 1e-6)
    expect(r.avisos.some((a) => a.includes('subiu'))).toBe(true)
  })
  it('o outro lado digitado manda no comprimento (reserva)', () => {
    const r = planejarHaste(femur(0), 0.25, { tibia: false, istmoMm: 12, contraMm: 395 })
    expect(r.comp).toBe(380)
    expect(r.usaContra).toBe(true)
  })
})

describe('placa volar do rádio distal', () => {
  // perfil sintético: distal para cima (y menor), volar à direita; 0,1 mm/px; diáfise com 16 mm (160 px)
  const q: MarcosRadio = {
    eixoA: vec(0, 0), eixoB: vec(0, 0), estiloide: vec(0, 0), cantoUlnar: vec(0, 0), cabecaUlna: vec(0, 0),
    eixoLA: vec(500, 1500), eixoLB: vec(500, 900), bordaVolar: vec(580, 600), bordaDorsal: vec(380, 565),
    corVol: vec(580, 1000), corDor: vec(420, 1000),
  }
  it('o topo da placa 3 mm proximal à borda volar e os distais 2 mm mais curtos, de 2 em 2', () => {
    const { pvA, pvB } = placaVolarPadrao(q, 0.1)
    expect(pvA.y - 600).toBeCloseTo(30, 6)
    const r = parafusosVolar(q, pvA, pvB, 0.1)
    expect(r.bordaMm).toBeCloseTo(3, 6)
    for (const s of r.distais) {
      expect(s.comprimentoMm % 2).toBe(0)
      expect(s.comprimentoMm).toBeLessThanOrEqual(s.medidaMm - 2 + 1e-9)
      expect(s.comprimentoMm).toBeGreaterThan(s.medidaMm - 4)
    }
    // diáfise: 16 mm de cortical a cortical → 18 mm
    expect(r.diafise.map((s) => s.comprimentoMm)).toEqual([18, 18, 18])
  })
  it('a redução leva a inclinação do perfil ao alvo', () => {
    const tilt = (a: Vec, b: Vec, eA: Vec, eB: Vec) => tiltVolar({ prox: eA, dist: eB }, a, b)
    const incl = (c: Vec, e: Vec, eA: Vec, eB: Vec) => inclinacaoRadial({ prox: eA, dist: eB }, c, e)
    const p = { ...q, eixoA: vec(300, 1500), eixoB: vec(300, 900), cantoUlnar: vec(220, 620), estiloide: vec(380, 600) }
    const r = reduzirRadio(p, { tilt: 11, incl: 23 }, { tilt, incl })
    expect(tilt(r.p.bordaVolar, r.p.bordaDorsal, p.eixoLA, p.eixoLB)).toBeCloseTo(11, 4)
    expect(incl(r.p.cantoUlnar, r.p.estiloide, p.eixoA, p.eixoB)).toBeCloseTo(23, 4)
  })
})

describe('tornozelo: terço de tubo e sindesmose', () => {
  // AP sintética, 0,1 mm/px, distal para baixo; plafond em y = 700 (lateral x = 300 → medial x = 600)
  const q: MarcosTornozelo = {
    plafondA: vec(300, 700), plafondB: vec(600, 700), tfA: vec(290, 600), tfB: vec(320, 600), fibMed: vec(290, 300),
    fibLat: vec(150, 600), malLat: vec(150, 900), tracoA: vec(150, 560), tracoB: vec(290, 640),
    fibLatP: vec(150, 200), tibMed: vec(650, 450),
  }
  it('três furos acima do traço, bicorticais acima e unicorticais no maléolo, sindesmose entre 2 e 3 cm', () => {
    const pl = planejarTornozelo(q, 0.1, true)
    expect(pl.r.acima).toBe(3)
    const bi = pl.r.furos.filter((f) => !f.unicortical)
    for (const f of bi) expect(f.comprimentoMm).toBe(16) // 14 mm de largura + 2
    for (const f of pl.r.furos.filter((x) => x.unicortical)) expect(f.comprimentoMm).toBe(12) // 14 − 2
    expect(pl.r.sind!.alturaMm).toBeGreaterThanOrEqual(20)
    expect(pl.r.sind!.alturaMm).toBeLessThanOrEqual(30)
    expect(pl.r.sind!.comprimentoMm).toBe(52) // 50 mm até a tíbia medial + 2
  })
  it('a redução só fecha o que passa do espaço tibiofibular normal', () => {
    expect(reduzirFibula(q, 0.1).translacaoMm).toBe(0)
    const r = reduzirFibula({ ...q, tfA: vec(240, 600) }, 0.1)
    expect(r.translacaoMm).toBeCloseTo(2, 6)
    expect(r.p.tfA.x).toBeCloseTo(260, 6)
  })
})

describe('úmero proximal', () => {
  it('cada parafuso da cabeça para 4 mm antes do subcondral, de 2 em 2', () => {
    // círculo de raio 250 px a 0,1 mm/px (25 mm); parafuso entrando a 100 px do centro, para o centro
    const s = ateSubcondral(vec(-100, 0), vec(1, 0), vec(0, 0), 250, 0.1)
    expect(s.medidaMm).toBeCloseTo(35, 6)
    expect(s.comprimentoMm).toBe(30) // 35 − 4 = 31 → 30
  })
  it('a redução leva o ângulo cabeça-diáfise ao alvo', () => {
    const acd = (q: Record<string, Vec>) => { const u = unit(sub(q.coloSup, q.coloInf)); return (Math.atan2(u.y, u.x) * 180) / Math.PI }
    const p = { coloInf: vec(0, 0), coloSup: vec(100, -100), cab1: vec(10, -50), cab2: vec(30, -80), cab3: vec(60, -90), topoCab: vec(50, -95), topoTub: vec(110, -100), tubLat: vec(120, -60) }
    const r = reduzirUmero(p, -60, acd)
    expect(acd(r.p)).toBeCloseTo(-60, 4)
    expect(r.p.coloInf).toEqual(p.coloInf)
  })
})

describe('olécrano: banda de tensão', () => {
  it('os fios passam por trás da incisura (folga de 3 mm) e saem na cortical anterior; o furo a 2 cm do traço', () => {
    // perfil sintético, 0,1 mm/px: ulna horizontal (proximal à esquerda), anterior para cima
    const q = { ponta: vec(0, 300), ulA: vec(300, 300), ulB: vec(1300, 300), cantA: vec(400, 220), cantB: vec(1400, 260),
      cpA: vec(300, 360), cpB: vec(1300, 360), tPost: vec(250, 360) }
    const inc = { centro: vec(250, 100), raio: 150 }
    const r = planejarBanda(q, 0.1, inc, 5)!
    const distReta = (c: Vec, a: Vec, b: Vec) => Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / dist(a, b)
    expect(distReta(inc.centro, r.f1.e, r.f1.p)).toBeCloseTo(180, 4)
    expect(distReta(inc.centro, r.f2.e, r.f2.p)).toBeGreaterThan(180)
    // a ponta 2 mm além da cortical anterior
    const y = (x: number) => 220 + (x - 400) * 0.04
    expect(r.f1.p.y).toBeLessThan(y(r.f1.p.x))
    expect(r.furo.x).toBeCloseTo(450, 6)
    expect(r.furo.y).toBeCloseTo(310, 6)
  })
})

describe('planalto: altura pela jangada', () => {
  it('a altura que deixa a jangada mais perto de 3 mm sem cruzar a linha', () => {
    // a jangada sobe 1 mm por mm de altura a menos; cruza abaixo de 5 mm de altura
    const j = (h: number) => ({ mm: h - 5, cruza: h < 5 })
    expect(alturaPelaJangada(j)).toEqual({ altura: 8, mm: 3 })
    expect(alturaPelaJangada(() => null)).toBeNull()
  })
})

describe('clavícula: placa superior', () => {
  const p = { medA: vec(1000, 200), medB: vec(800, 200), latA: vec(700, 280), latB: vec(400, 280), pontaMed: vec(780, 190), pontaLat: vec(820, 290),
    csLat: vec(760, 250), csA: vec(1000, 160), csB: vec(800, 160), largA: vec(800, 160), largB: vec(800, 240) }
  it('a redução põe o lateral no eixo do medial, ponta na altura da ponta', () => {
    const r = reduzirClavicula(p, 0.16)
    expect(r.p.latA.y).toBeCloseTo(200, 6)
    expect(r.p.pontaLat.x).toBeCloseTo(780, 6)
    expect(r.encurtamentoMm).toBeCloseTo(6.4, 6)
  })
  it('8 furos centrados no foco; parafuso = altura + 2', () => {
    const r = planejarClavicula(p, 0.16)
    expect(r.furos).toBe(8)
    expect(r.alturaMm).toBeCloseTo(12.8, 6)
    expect(r.paraf).toBe(16)
    // o meio da placa sobre o foco (x = 800), na cortical superior
    expect(r.placaA.x + (48 / 0.16)).toBeCloseTo(800, 6)
    expect(r.placaA.y).toBeCloseTo(160, 6)
  })
})

describe('lado bom: ângulo da diáfise de hoje', () => {
  it('a diáfise de hoje com a ponta distal para fora (longe da cabeça) está em abdução', () => {
    // eixo reduzido vertical em x = 100, cabeça à esquerda (x = 50); a de hoje desce inclinada para a direita
    const r = anguloDiafiseHoje(vec(100, 0), vec(100 + Math.tan(Math.PI / 18) * 300, 300), vec(100, 0), vec(100, 300), vec(50, -50))
    expect(r.graus).toBeCloseTo(10, 6)
    expect(r.abducao).toBe(true)
    expect(anguloDiafiseHoje(vec(100, 0), vec(80, 300), vec(100, 0), vec(100, 300), vec(50, -50)).abducao).toBe(false)
  })
})

describe('metacarpo: fios em buquê', () => {
  it('pontas 4 mm abaixo da cabeça, 2,5 mm de cada lado; redução só na oblíqua', () => {
    const q = { base: vec(0, 0), cabeca: vec(0, -300), oDiaA: vec(0, 0), oDiaB: vec(0, -100), oColo: vec(0, -150), oCab: vec(30, -200) }
    const r = planejarFiosMetacarpo(q, 0.2)
    expect(r.f1.p.y).toBeCloseTo(-300 + 20, 6)
    expect(Math.abs(r.f1.p.x - r.f2.p.x)).toBeCloseTo(25, 6)
    expect(r.c1).toBeCloseTo(r.c2, 6)
    const red = reduzirMetacarpo(q)
    expect(red.p.oCab.x).toBeCloseTo(0, 6)
    expect(red.p.cabeca).toEqual(q.cabeca)
  })
})
