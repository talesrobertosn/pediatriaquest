import { describe, expect, it } from 'vitest'
import {
  ajustarCirculo, aplicar, compor, escala, inverter, rotacao, translacao, vec, dist, radianos, resolver3, type Vec,
} from '../../src/planejador/nucleo/geometria'
import { calibrarPorDicom, calibrarPorDistancia, calibrarPorEsfera, SEM_CALIBRACAO } from '../../src/planejador/nucleo/calibracao'
import { CATALOGO, HASTE_EDU_132, tamanhoVizinho, cabecaCompativel, CUPULA_EDU } from '../../src/planejador/nucleo/implantes'
import {
  anteversaoLewinnek, avaliar, centroCabecaLocal, contornoHasteImg, inclinacaoMedida, matrizHaste, planoVazio,
  sugerirCupula, sugerirHaste, trocarTamanhoHaste, type Plano,
} from '../../src/planejador/nucleo/plano'
import { FANTOMA, bordaEsferaPx, marcosDoFantoma, mmParaImg, pontosArco, pxPorMmReal } from '../../src/planejador/nucleo/fantoma'
import { desfazer, desserializar, iniciar, refazer, registrar, serializar } from '../../src/planejador/nucleo/historico'

/*
 * Tolerâncias (justificativa em SURGICAL_PLANNER_VALIDATION.md):
 *  - matemática pura, dados exatos: 1e-9 (erro de ponto flutuante);
 *  - ponta a ponta com marcos exatos: 0,01 mm / 0,01°;
 *  - com ruído de ±1 px na marcação: calibração ≤ 1%, medidas ≤ 1 mm / 1°.
 */
const EXATO = 1e-9

// distância ponto-reta escrita de forma independente do motor
function distPontoReta(p: Vec, a: Vec, b: Vec) {
  return Math.abs((b.y - a.y) * p.x - (b.x - a.x) * p.y + b.x * a.y - b.y * a.x) / Math.hypot(b.y - a.y, b.x - a.x)
}

function planoFantoma(ruido = 0): Plano {
  const p = planoVazio()
  p.lado = 'D'
  p.marcos = marcosDoFantoma(ruido)
  p.calibracao = calibrarPorEsfera(bordaEsferaPx(12, ruido), FANTOMA.esferaDiametroMm)
  return p
}

describe('geometria', () => {
  it('ajuste de círculo recupera centro e raio exatos', () => {
    const c = ajustarCirculo([vec(10, 0), vec(0, 10), vec(-10, 0), vec(0, -10), vec(7.0710678118654755, 7.0710678118654755)].map((p) => vec(p.x + 3, p.y - 4)))
    expect(c.centro.x).toBeCloseTo(3, 9)
    expect(c.centro.y).toBeCloseTo(-4, 9)
    expect(c.raio).toBeCloseTo(10, 9)
  })
  it('ajuste em arco curto (60°) não subestima o raio após o refinamento geométrico', () => {
    const pts = Array.from({ length: 9 }, (_, i) => {
      const a = radianos(240 + (60 * i) / 8)
      return vec(100 + 50 * Math.cos(a), 100 + 50 * Math.sin(a))
    })
    expect(ajustarCirculo(pts).raio).toBeCloseTo(50, 6)
  })
  it('rejeita pontos colineares', () => {
    expect(() => ajustarCirculo([vec(0, 0), vec(1, 1), vec(2, 2)])).toThrow()
  })
  it('matriz composta e inversa: ida e volta exata', () => {
    const m = compor(translacao(120.5, -33), compor(rotacao(0.7), escala(2.37)))
    const inv = inverter(m)
    for (const p of [vec(0, 0), vec(1234.5, -987.25), vec(-1e4, 3e3)]) {
      const q = aplicar(inv, aplicar(m, p))
      expect(Math.abs(q.x - p.x) + Math.abs(q.y - p.y)).toBeLessThan(1e-9 * Math.max(1, Math.abs(p.x)))
    }
  })
})

describe('calibração', () => {
  it('esfera exata recupera mm do paciente (corrige a magnificação de 115%)', () => {
    const cal = calibrarPorEsfera(bordaEsferaPx(8), 25)
    expect(cal.mmPorPx).toBeCloseTo(1 / pxPorMmReal, 12)
    expect(cal.metodo).toBe('esfera')
  })
  it('esfera com ruído de ±1 px: erro de escala ≤ 1%', () => {
    const cal = calibrarPorEsfera(bordaEsferaPx(12, 1), 25)
    expect(Math.abs(cal.mmPorPx * pxPorMmReal - 1)).toBeLessThan(0.01)
  })
  it('distância conhecida', () => {
    const cal = calibrarPorDistancia(vec(0, 0), vec(300, 400), 100)
    expect(cal.mmPorPx).toBeCloseTo(0.2, 12)
  })
  it('DICOM: ImagerPixelSpacing sozinho NÃO vira calibração de alta confiança', () => {
    const cal = calibrarPorDicom({ imagerPixelSpacing: [0.2, 0.2] })
    expect(cal.confianca).toBe('baixa')
    expect(cal.metodo).toBe('magnificacao-presumida')
    expect(cal.mmPorPx).toBeCloseTo(0.2 / 1.2, 12)
  })
  it('DICOM com fator de magnificação estimado divide o espaçamento do detector', () => {
    const cal = calibrarPorDicom({ imagerPixelSpacing: [0.2, 0.2], magnificacaoEstimada: 1.15 })
    expect(cal.mmPorPx).toBeCloseTo(0.2 / 1.15, 12)
    expect(cal.confianca).toBe('baixa')
  })
  it('sem calibração, a avaliação avisa e usa px', () => {
    const p = planoVazio()
    p.marcos = marcosDoFantoma()
    const av = avaliar(p)
    expect(av.unidade).toBe('px')
    expect(av.alertas[0]).toMatch(/SEM CALIBRAÇÃO/)
  })
})

describe('mensurações pré-operatórias no fantoma (marcos exatos)', () => {
  const p = planoFantoma(0)
  const av = avaliar(p)
  const F = FANTOMA
  it('altura do trocânter menor e discrepância (−5 mm: operado mais curto)', () => {
    expect(av.pre.D.alturaTrocanterMm).toBeCloseTo(F.D.trocanterMenor.y - F.lagrimaD.y, 6)
    expect(av.pre.E.alturaTrocanterMm).toBeCloseTo(F.E.trocanterMenor.y - F.lagrimaE.y, 6)
    expect(av.discrepanciaPreMm).toBeCloseTo(-5, 6)
  })
  it('raio da cabeça e altura do centro', () => {
    expect(av.pre.D.raioMm).toBeCloseTo(23, 6)
    expect(av.pre.D.alturaCentroMm).toBeCloseTo(20, 6)
    expect(av.pre.E.alturaCentroMm).toBeCloseTo(17, 6)
  })
  it('offsets femoral, acetabular e global', () => {
    const offFem = distPontoReta(F.D.centro, F.D.eixoProximal, F.D.eixoDistal)
    expect(av.pre.D.offsetFemoralMm).toBeCloseTo(offFem, 6)
    expect(av.pre.D.offsetAcetabularMm).toBeCloseTo(35, 6)
    expect(av.pre.E.offsetAcetabularMm).toBeCloseTo(37, 6)
    expect(av.pre.D.offsetGlobalMm).toBeCloseTo(35 + offFem, 6)
  })
  it('ângulo cervicodiafisário e ângulos acetabulares batem com fórmula independente', () => {
    const q = F.D
    const neck = vec(q.centro.x - q.meioColo.x, q.centro.y - q.meioColo.y)
    const shaft = vec(q.eixoDistal.x - q.eixoProximal.x, q.eixoDistal.y - q.eixoProximal.y)
    const ccd = (Math.acos((neck.x * shaft.x + neck.y * shaft.y) / (Math.hypot(neck.x, neck.y) * Math.hypot(shaft.x, shaft.y))) * 180) / Math.PI
    expect(av.pre.D.ccdGraus).toBeCloseTo(ccd, 6)
    // Sharp: linha lágrima→borda lateral contra a horizontal (linha interlágrimas é horizontal no fantoma)
    const sharp = (Math.atan2(F.lagrimaD.y - q.bordaLateral.y, F.lagrimaD.x - q.bordaLateral.x) * 180) / Math.PI
    expect(av.pre.D.sharpGraus).toBeCloseTo(sharp, 6)
    // Wiberg: vertical pelo centro vs centro→borda; borda lateral (à esquerda na imagem) → positivo
    const wib = (Math.atan2(q.centro.x - q.bordaLateral.x, q.centro.y - q.bordaLateral.y) * 180) / Math.PI
    expect(av.pre.D.wibergGraus).toBeCloseTo(wib, 6)
    expect(av.pre.D.wibergGraus!).toBeGreaterThan(0)
  })
  it('as medidas não dependem da resolução: mesma anatomia em imagem 2× maior dá o mesmo resultado em mm', () => {
    const dobro = planoVazio()
    const m = marcosDoFantoma()
    const x2 = (v: Vec) => vec(v.x * 2, v.y * 2)
    dobro.marcos = {
      lagrimaD: x2(m.lagrimaD!), lagrimaE: x2(m.lagrimaE!),
      D: { ...m.D, bordaCabeca: m.D.bordaCabeca.map(x2), trocanterMenor: x2(m.D.trocanterMenor!), eixoProximal: x2(m.D.eixoProximal!), eixoDistal: x2(m.D.eixoDistal!), meioColo: x2(m.D.meioColo!), bordaLateralAcetabulo: x2(m.D.bordaLateralAcetabulo!) },
      E: { ...m.E, bordaCabeca: m.E.bordaCabeca.map(x2), trocanterMenor: x2(m.E.trocanterMenor!), eixoProximal: x2(m.E.eixoProximal!), eixoDistal: x2(m.E.eixoDistal!), meioColo: x2(m.E.meioColo!), bordaLateralAcetabulo: x2(m.E.bordaLateralAcetabulo!) },
    }
    dobro.calibracao = calibrarPorEsfera(bordaEsferaPx(8).map(x2), 25)
    const a2 = avaliar(dobro)
    expect(a2.pre.D.offsetGlobalMm).toBeCloseTo(av.pre.D.offsetGlobalMm!, 9)
    expect(a2.discrepanciaPreMm).toBeCloseTo(av.discrepanciaPreMm!, 9)
  })
  it('com ruído de ±1 px nos marcos: erros ≤ 1 mm e ≤ 1°', () => {
    const ruido = avaliar(planoFantoma(1))
    expect(Math.abs(ruido.pre.D.offsetGlobalMm! - av.pre.D.offsetGlobalMm!)).toBeLessThan(1)
    expect(Math.abs(ruido.pre.D.raioMm! - 23)).toBeLessThan(1)
    expect(Math.abs(ruido.pre.D.ccdGraus! - av.pre.D.ccdGraus!)).toBeLessThan(1)
  })
})

describe('implantes e templates', () => {
  it('troca de tamanho só entre tamanhos do catálogo, sem redimensionamento livre', () => {
    expect(tamanhoVizinho(HASTE_EDU_132.tamanhos, '8', +1)).toBe('9')
    expect(tamanhoVizinho(HASTE_EDU_132.tamanhos, '10', +1)).toBe('10')
    expect(() => tamanhoVizinho(HASTE_EDU_132.tamanhos, '8.5', +1)).toThrow()
  })
  it('compatibilidade cúpula–cabeça', () => {
    expect(cabecaCompativel(CUPULA_EDU, '44 mm', 36)).toBe(false)
    expect(cabecaCompativel(CUPULA_EDU, '54 mm', 36)).toBe(true)
  })
  it('todo modelo tem procedência educacional explícita', () => {
    for (const h of [...CATALOGO.hastes, ...CATALOGO.cupulas]) {
      expect(h.procedencia.tipo).toBe('parametrico-educacional')
      expect(h.procedencia.aviso).toMatch(/EDUCACIONAL/)
    }
  })
  it('tamanho físico da haste em mm não muda com a calibração da imagem nem com o zoom da tela', () => {
    const p = planoFantoma()
    p.haste = sugerirHaste(p, { modelo: HASTE_EDU_132.id, tamanho: '6', variante: 'std', colo: 0, cabecaMm: 32 })
    const pts = contornoHasteImg(p)
    const k = p.calibracao.mmPorPx
    const comprimentoMm = dist(pts[0], pts[6]) * k // ombro lateral → ponta, em mm
    const localMm = dist(HASTE_EDU_132.tamanhos[5].contorno[0], HASTE_EDU_132.tamanhos[5].contorno[6])
    expect(comprimentoMm).toBeCloseTo(localMm, 9)
    // zoom de tela: qualquer matriz de visão com escala s multiplica igualmente imagem e implante
    for (const zoom of [0.1, 1, 3.7, 16]) {
      const vista = compor(translacao(13, -40), escala(zoom * 2)) // DPR 2
      const a = aplicar(vista, pts[0]); const b = aplicar(vista, pts[6])
      expect((dist(a, b) / (zoom * 2)) * k).toBeCloseTo(localMm, 9)
    }
  })
  it('espelhamento: quadril esquerdo é o direito refletido; offset preservado', () => {
    const p = planoFantoma()
    const base = { modelo: HASTE_EDU_132.id, tamanho: '5', variante: 'std' as const, colo: 0, cabecaMm: 32, origem: vec(500, 500), angulo: 0 }
    const D = aplicar(matrizHaste(base, 'D', p.calibracao), centroCabecaLocal(base))
    const E = aplicar(matrizHaste(base, 'E', p.calibracao), centroCabecaLocal(base))
    expect(D.x - 500).toBeCloseTo(-(E.x - 500), 9)
    expect(D.y).toBeCloseTo(E.y, 9)
    expect(D.x).toBeGreaterThan(500) // direito: medial = +x na imagem
  })
  it('rotação da haste preserva distâncias (corpo rígido)', () => {
    const p = planoFantoma()
    const base = { modelo: HASTE_EDU_132.id, tamanho: '5', variante: 'std' as const, colo: 0, cabecaMm: 32, origem: vec(500, 500), angulo: 0 }
    const r = { ...base, angulo: 17.3 }
    const t = HASTE_EDU_132.tamanhos[4]
    const M0 = matrizHaste(base, 'D', p.calibracao); const M1 = matrizHaste(r, 'D', p.calibracao)
    for (let i = 0; i < t.contorno.length - 1; i++) {
      expect(dist(aplicar(M1, t.contorno[i]), aplicar(M1, t.contorno[i + 1]))).toBeCloseTo(dist(aplicar(M0, t.contorno[i]), aplicar(M0, t.contorno[i + 1])), 9)
    }
  })
})

describe('planejamento, osteotomia e redução virtual', () => {
  function planejado(colo = 0, variante: 'std' | 'ho' = 'std') {
    const p = planoFantoma()
    p.cupula = sugerirCupula(p)
    p.haste = sugerirHaste(p, { modelo: HASTE_EDU_132.id, tamanho: '6', variante, colo, cabecaMm: 32 })
    return p
  }
  it('haste sugerida fica no eixo femoral e restaura a altura do centro', () => {
    const p = planejado()
    const av = avaliar(p)
    const F = FANTOMA.D
    expect(distPontoReta(p.haste!.origem, mmParaImg(F.eixoProximal), mmParaImg(F.eixoDistal))).toBeLessThan(1e-6)
    expect(Math.abs(av.haste!.alinhamentoGraus!)).toBeLessThan(1e-9)
    // com cúpula no centro nativo, a redução não altera o comprimento
    expect(av.reducao!.deltaComprimentoMm).toBeCloseTo(0, 6)
    expect(av.reducao!.discrepanciaResidualMm).toBeCloseTo(-5, 6)
  })
  it('colo +3,5 mm alonga exatamente 3,5·cos(180°−CCD) no eixo e lateraliza 3,5·sen(…)', () => {
    const a = avaliar(planejado(0))
    const b = planejado(3.5)
    b.haste!.origem = planejado(0).haste!.origem // mesma posição, só muda o colo
    const av = avaliar(b)
    const ccd = radianos(HASTE_EDU_132.ccdGraus)
    const th = radianos(b.haste!.angulo)
    // colo (local) = (sen CCD, cos CCD); girado de θ na imagem; componente "para baixo" = (0,1)
    const ux = Math.sin(ccd), uy = Math.cos(ccd)
    const desceCabeca = 3.5 * (ux * Math.sin(th) + uy * Math.cos(th))
    // se a cabeça sobe (desce < 0), o fêmur desce na redução: alonga
    expect(av.reducao!.deltaComprimentoMm - a.reducao!.deltaComprimentoMm).toBeCloseTo(-desceCabeca, 9)
    // offset femoral (haste alinhada ao eixo): cresce a componente medial = 3,5·sen(CCD)
    expect(av.reducao!.offsetFemoralMm - a.reducao!.offsetFemoralMm).toBeCloseTo(3.5 * ux, 9)
    expect(-desceCabeca).toBeGreaterThan(2) // ~2,3 mm de alongamento para +3,5 mm de colo a 132°
  })
  it('high offset acrescenta 6 mm de offset femoral sem mudar o comprimento (haste alinhada)', () => {
    const s = avaliar(planejado(0, 'std'))
    const hp = planejado(0, 'ho')
    hp.haste!.origem = planejado(0, 'std').haste!.origem
    const h = avaliar(hp)
    expect(h.reducao!.offsetFemoralMm - s.reducao!.offsetFemoralMm).toBeCloseTo(6, 1)
    expect(Math.abs(h.reducao!.deltaComprimentoMm - s.reducao!.deltaComprimentoMm)).toBeLessThan(0.25)
  })
  it('afundar a haste 4 mm no eixo encurta ~4 mm', () => {
    const p = planejado()
    const a = avaliar(p)
    const d = vec(-Math.sin(radianos(p.haste!.angulo)), Math.cos(radianos(p.haste!.angulo)))
    p.haste!.origem = vec(p.haste!.origem.x + (d.x * 4) / p.calibracao.mmPorPx, p.haste!.origem.y + (d.y * 4) / p.calibracao.mmPorPx)
    const b = avaliar(p)
    expect(b.reducao!.deltaComprimentoMm - a.reducao!.deltaComprimentoMm).toBeCloseTo(-4 * Math.cos(radianos(p.haste!.angulo)), 6)
  })
  it('subir a cúpula 3 mm encurta 3 mm e a superiorização é reportada', () => {
    const p = planejado()
    const a = avaliar(p)
    p.cupula!.centro = vec(p.cupula!.centro.x, p.cupula!.centro.y - 3 / p.calibracao.mmPorPx)
    const b = avaliar(p)
    expect(b.reducao!.deltaComprimentoMm - a.reducao!.deltaComprimentoMm).toBeCloseTo(-3, 6)
    expect(b.cupula!.superiorizacaoMm).toBeCloseTo(3, 6)
  })
  it('medializar a cúpula 4 mm reduz o offset acetabular em 4 mm', () => {
    const p = planejado()
    const a = avaliar(p)
    p.cupula!.centro = vec(p.cupula!.centro.x + 4 / p.calibracao.mmPorPx, p.cupula!.centro.y) // direito: medial = +x
    const b = avaliar(p)
    expect(b.cupula!.medializacaoMm).toBeCloseTo(4, 6)
    expect(b.reducao!.offsetAcetabularMm - a.reducao!.offsetAcetabularMm).toBeCloseTo(-4, 6)
  })
  it('troca de tamanho com âncora no corte mantém a origem; âncora na cabeça mantém o centro', () => {
    const p = planejado()
    const t1 = trocarTamanhoHaste(p, '7', 'corte')
    expect(t1.origem).toEqual(p.haste!.origem)
    const t2 = trocarTamanhoHaste(p, '7', 'cabeca')
    const antes = avaliar(p).haste!.centroCabeca
    const q = { ...p, haste: t2 }
    const depois = avaliar(q).haste!.centroCabeca
    // deslizar no eixo só zera a componente axial; a lateral muda com o offset do tamanho
    const d = vec(-Math.sin(radianos(t2.angulo)), Math.cos(radianos(t2.angulo)))
    expect((depois.x - antes.x) * d.x + (depois.y - antes.y) * d.y).toBeCloseTo(0, 9)
    expect(() => trocarTamanhoHaste(p, '11')).toThrow()
  })
  it('distância do corte ao trocânter menor bate com cálculo independente', () => {
    const p = planejado()
    const av = avaliar(p)
    const F = FANTOMA.D
    const ax = mmParaImg(F.eixoProximal); const bx = mmParaImg(F.eixoDistal)
    const len = Math.hypot(bx.x - ax.x, bx.y - ax.y)
    const d = vec((bx.x - ax.x) / len, (bx.y - ax.y) / len)
    const lt = mmParaImg(F.trocanterMenor)
    const esperado = ((lt.x - av.haste!.calcar.x) * d.x + (lt.y - av.haste!.calcar.y) * d.y) * p.calibracao.mmPorPx
    expect(av.haste!.distanciaCorteTrocanterMm).toBeCloseTo(esperado, 9)
  })
  it('inclinação desenhada da cúpula = inclinação pedida, mesmo com pelve inclinada', () => {
    const p = planejado()
    for (const inc of [30, 40, 45, 55]) {
      p.cupula!.inclinacao = inc
      expect(inclinacaoMedida(p)).toBeCloseTo(inc, 9)
    }
    // inclina a pelve 4°: gira lágrimas em torno do meio
    const m = p.marcos
    const c = vec((m.lagrimaD!.x + m.lagrimaE!.x) / 2, (m.lagrimaD!.y + m.lagrimaE!.y) / 2)
    const R = compor(translacao(c.x, c.y), compor(rotacao(radianos(4)), translacao(-c.x, -c.y)))
    m.lagrimaD = aplicar(R, m.lagrimaD!); m.lagrimaE = aplicar(R, m.lagrimaE!)
    p.cupula!.inclinacao = 42
    expect(inclinacaoMedida(p)).toBeCloseTo(42, 9)
  })
  it('anteversão de Lewinnek', () => {
    expect(anteversaoLewinnek(0.5, 1)).toBeCloseTo(30, 9)
    expect(anteversaoLewinnek(0, 1)).toBeCloseTo(0, 9)
  })
  it('comparação de planos A/B/C reproduz as diferenças esperadas', () => {
    const A = planejado(0, 'std')
    const B = planejado(0, 'ho'); B.haste!.origem = A.haste!.origem
    const C = planejado(3.5, 'std'); C.haste!.origem = A.haste!.origem
    const [a, b, c] = [A, B, C].map(avaliar)
    expect(b.reducao!.offsetGlobalMm - a.reducao!.offsetGlobalMm).toBeCloseTo(6, 1)
    expect(c.reducao!.deltaComprimentoMm).toBeGreaterThan(a.reducao!.deltaComprimentoMm)
  })
})

describe('histórico e persistência', () => {
  it('desfazer/refazer', () => {
    const p0 = planoFantoma()
    let h = iniciar(p0)
    const p1 = { ...p0, cupula: sugerirCupula(p0) }
    h = registrar(h, p1)
    h = registrar(h, { ...p1, cupula: { ...p1.cupula!, inclinacao: 45 } })
    h = desfazer(h)
    expect(h.presente.cupula!.inclinacao).toBe(40)
    h = desfazer(h)
    expect(h.presente.cupula).toBeUndefined()
    h = refazer(refazer(h))
    expect(h.presente.cupula!.inclinacao).toBe(45)
  })
  it('salvar e reabrir reproduz exatamente os mesmos resultados', () => {
    const p = planoFantoma()
    p.cupula = sugerirCupula(p)
    p.haste = sugerirHaste(p, { modelo: HASTE_EDU_132.id, tamanho: '6', variante: 'ho', colo: 3.5, cabecaMm: 32 })
    const texto = serializar({ formato: 'ortoquestoes.planejamento', versaoEsquema: 1, criadoEm: '2026-12-10', imagem: { nome: 'fantoma', larguraPx: 100, alturaPx: 100 }, planos: [p] })
    const volta = desserializar(texto).planos[0]
    const a = avaliar(p); const b = avaliar(volta)
    expect(b.reducao).toEqual(a.reducao)
    expect(b.pre).toEqual(a.pre)
    expect(() => desserializar('{"formato":"outro"}')).toThrow()
  })
  it('SEM_CALIBRACAO é marcado como não confiável', () => {
    expect(SEM_CALIBRACAO.confianca).toBe('nenhuma')
  })
})

describe('desempenho', () => {
  it('avaliar() roda 10 000 vezes em menos de 2 s (recalcular a cada quadro de arrasto é viável)', () => {
    const p = planoFantoma()
    p.cupula = sugerirCupula(p)
    p.haste = sugerirHaste(p, { modelo: HASTE_EDU_132.id, tamanho: '6', variante: 'std', colo: 0, cabecaMm: 32 })
    const t0 = performance.now()
    for (let i = 0; i < 10000; i++) avaliar(p)
    expect(performance.now() - t0).toBeLessThan(2000)
  })
})

void EXATO

describe('métodos de anteversão (nota 06: fórmulas verificadas)', () => {
  it('Widmer é regressão linear, não arcsen', async () => {
    const { anteversaoWidmer } = await import('../../src/planejador/nucleo/plano')
    expect(anteversaoWidmer(0.4, 1)).toBeCloseTo(48.05 * 0.4 - 0.3, 12)
  })
  it('Widmer por diâmetro usa TL = (D + S)/2 (Liaw 2009, Eq. 1) e concorda com Lewinnek perto de 15–20°', async () => {
    const { anteversaoWidmerPorDiametro, anteversaoLewinnek } = await import('../../src/planejador/nucleo/plano')
    // cúpula de 50 mm, eixo menor 15 mm: TL = 32,5; S/TL = 0,4615
    expect(anteversaoWidmerPorDiametro(15, 50)).toBeCloseTo(48.05 * (15 / 32.5) - 0.3, 12)
    expect(Math.abs(anteversaoWidmerPorDiametro(15, 50) - anteversaoLewinnek(15, 50))).toBeLessThan(5)
  })
})

describe('revisão cruzada (10/12/2026)', () => {
  /** Kåsa algébrico puro, para comparar com o ajuste final (Kåsa + Gauss-Newton). */
  function kasa(pts: Vec[]) {
    let sxx = 0, sxy = 0, syy = 0, sx = 0, sy = 0, sxz = 0, syz = 0, sz = 0
    for (const p of pts) {
      const z = p.x * p.x + p.y * p.y
      sxx += p.x * p.x; sxy += p.x * p.y; syy += p.y * p.y; sx += p.x; sy += p.y; sxz += p.x * z; syz += p.y * z; sz += z
    }
    const [D, E, F] = resolver3([[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, pts.length]], [-sxz, -syz, -sz])!
    return Math.sqrt((D * D + E * E) / 4 - F)
  }
  it('arco curto com ruído: o refinamento geométrico erra menos o raio que o Kåsa puro', () => {
    let erroKasa = 0, erroFinal = 0
    for (let s = 1; s <= 40; s++) {
      const pts = pontosArco(vec(300, 300), 100, 10, 200, 290, 1.5, s)
      erroKasa += Math.abs(kasa(pts) - 100)
      erroFinal += Math.abs(ajustarCirculo(pts).raio - 100)
    }
    expect(erroFinal).toBeLessThan(erroKasa)
    expect(erroFinal / 40).toBeLessThan(5) // erro médio < 5 px (5%) com arco de 90° e ruído de ±1,5 px
  })
  it('a ordem de clique das lágrimas não muda nenhuma medida (bug de sinal do CendovaPlan)', () => {
    const p = planoVazio()
    p.calibracao = calibrarPorEsfera(bordaEsferaPx(12), FANTOMA.esferaDiametroMm)
    p.marcos = marcosDoFantoma()
    const q = structuredClone(p)
    q.marcos.lagrimaD = p.marcos.lagrimaE
    q.marcos.lagrimaE = p.marcos.lagrimaD
    const a = avaliar(p), b = avaliar(q)
    for (const l of ['D', 'E'] as const) {
      expect(b.pre[l].offsetGlobalMm).toBeCloseTo(a.pre[l].offsetGlobalMm!, 9)
      expect(b.pre[l].alturaTrocanterMm).toBeCloseTo(a.pre[l].alturaTrocanterMm!, 9)
    }
    expect(b.discrepanciaPreMm).toBeCloseTo(a.discrepanciaPreMm!, 9)
  })
})

describe('correções das fontes (nota 09)', () => {
  const circ = (cx: number, cy: number, r: number) => [0, 1, 2, 3, 4, 5].map((i) => ({ x: cx + r * Math.cos(i), y: cy + r * Math.sin(i) }))
  it('offset acetabular usa a borda medial da lágrima quando marcada (Mahmood 2016)', async () => {
    const { planoVazio, avaliar } = await import('../../src/planejador/nucleo/plano')
    const { calibrarPorDistancia } = await import('../../src/planejador/nucleo/calibracao')
    const p = planoVazio()
    p.calibracao = calibrarPorDistancia({ x: 0, y: 0 }, { x: 100, y: 0 }, 100)
    p.marcos.lagrimaD = { x: 150, y: 300 }; p.marcos.lagrimaE = { x: 350, y: 300 }
    p.marcos.D.bordaCabeca = circ(110, 260, 24); p.marcos.E.bordaCabeca = circ(390, 260, 24)
    const sem = avaliar(p)
    expect(sem.pre.D.offsetAcetabularMm).toBeCloseTo(40, 6)
    expect(sem.alertas.some((a) => a.includes('borda medial'))).toBe(true)
    p.marcos.lagrimaMedialD = { x: 156, y: 290 }
    const com = avaliar(p)
    expect(com.pre.D.offsetAcetabularMm).toBeCloseTo(46, 6)
    expect(com.pre.D.offsetAcetabularReferencia).toBe('borda-medial')
  })
  it('discrepância pelo centro da cabeça: operado mais alto = mais curto', async () => {
    const { planoVazio, avaliar } = await import('../../src/planejador/nucleo/plano')
    const { calibrarPorDistancia } = await import('../../src/planejador/nucleo/calibracao')
    const p = planoVazio()
    p.calibracao = calibrarPorDistancia({ x: 0, y: 0 }, { x: 100, y: 0 }, 100)
    p.marcos.lagrimaD = { x: 150, y: 300 }; p.marcos.lagrimaE = { x: 350, y: 300 }
    p.marcos.D.bordaCabeca = circ(110, 255, 24); p.marcos.E.bordaCabeca = circ(390, 262, 24)
    const av = avaliar(p) // lado operado D, 7 mm mais alto
    expect(av.discrepanciaCentroMm).toBeCloseTo(-7, 6)
    expect(av.discrepanciaReferencia).toBe('centro-cabeca')
  })
})
