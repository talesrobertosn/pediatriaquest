import { describe, expect, it } from 'vitest'
import { dist, vec, type Vec } from '../../src/planejador/nucleo/geometria'
import { areaPoligono, centroide, depressao, fragmentoEm, girarFragmento, matrizFragmento, medidasArticulares, moverFragmento, novoFragmento, origemDe, posicaoAtual } from '../../src/planejador/nucleo/fragmentos'
import { alertasParafusos, contornoPlacaImg, geometriaParafuso, limitarAoCone, listaDeMateriais, PLACAS_GENERICAS, saidaDoOsso, segmentosCruzam, sugerirComprimento, templatePlaca, type Parafuso, type PosePlaca } from '../../src/planejador/nucleo/placas'
import { GradeVizinhos, anguloPose, aplicarPose, comporPose, dist3, espelharSagital, icp, inverterPose, quatEixoAngulo, registrarPares, v3, type Pose3, type V3, icpPontoPlano, cruz3, sub3, esc3, norma3, soma3 } from '../../src/planejador/nucleo/rigido3d'

const quadrado = (x: number, y: number, l: number): Vec[] => [vec(x, y), vec(x + l, y), vec(x + l, y + l), vec(x, y + l)]

describe('fragmentos 2D', () => {
  it('centroide e área de polígono', () => {
    const q = quadrado(10, 20, 40)
    expect(centroide(q)).toEqual({ x: 30, y: 40 })
    expect(areaPoligono(q)).toBe(1600)
  })
  it('movimento rígido: preserva distâncias e área; inversa volta à origem', () => {
    let f = novoFragmento('f1', 'Lateral', quadrado(0, 0, 50))
    f = girarFragmento(moverFragmento(f, 12, -7), 23)
    const a = f.contorno.map((p) => posicaoAtual(f, p))
    expect(dist(a[0], a[2])).toBeCloseTo(dist(f.contorno[0], f.contorno[2]), 10)
    expect(areaPoligono(a)).toBeCloseTo(2500, 8)
    for (const p of f.contorno) {
      const o = origemDe(f, posicaoAtual(f, p))
      expect(o.x).toBeCloseTo(p.x, 10)
      expect(o.y).toBeCloseTo(p.y, 10)
    }
    // o pivô (centroide) só translada
    const piv = posicaoAtual(f, f.pivo)
    expect(piv.x).toBeCloseTo(25 + 12, 10)
    expect(piv.y).toBeCloseTo(25 - 7, 10)
    expect(matrizFragmento(f).a ** 2 + matrizFragmento(f).b ** 2).toBeCloseTo(1, 12)
  })
  it('fragmento travado não se move', () => {
    const f = { ...novoFragmento('f', 'F', quadrado(0, 0, 10)), travado: true }
    expect(moverFragmento(f, 5, 5)).toBe(f)
    expect(girarFragmento(f, 10)).toBe(f)
  })
  it('seleção pelo ponto respeita a posição atual e a pilha', () => {
    const a = novoFragmento('a', 'A', quadrado(0, 0, 20))
    const b = moverFragmento(novoFragmento('b', 'B', quadrado(0, 0, 20)), 100, 0)
    expect(fragmentoEm([a, b], vec(105, 5))?.id).toBe('b')
    expect(fragmentoEm([a, b], vec(5, 5))?.id).toBe('a')
    expect(fragmentoEm([a, b], vec(50, 5))).toBeUndefined()
  })
  it('degrau e depressão articulares (Schatzker II sintético)', () => {
    // linha articular horizontal y = 100, articulação para cima (normal 0,−1)
    const n = vec(0, -1)
    const lateralAfundado = vec(40, 106) // fragmento 6 px abaixo
    const medialIntacto = vec(42, 100)
    const m = medidasArticulares(lateralAfundado, medialIntacto, vec(0, 100), vec(100, 100), n)
    expect(m.degrauPx).toBeCloseTo(6, 12)
    expect(m.diastasePx).toBeCloseTo(2, 12)
    expect(depressao(lateralAfundado, vec(0, 100), vec(100, 100), n)).toBeCloseTo(6, 12)
    // após elevar 6 px, degrau zero
    const reduzido = moverFragmento(novoFragmento('L', 'L', [vec(0, 106), vec(40, 106), vec(40, 150), vec(0, 150)]), 0, -6)
    const borda = posicaoAtual(reduzido, lateralAfundado)
    expect(medidasArticulares(borda, medialIntacto, vec(0, 100), vec(100, 100), n).degrauPx).toBeCloseTo(0, 12)
  })
})

describe('placas e parafusos 2D', () => {
  const mm = 0.2 // 0,2 mm/px
  const tC = templatePlaca('edu-placa-tibia-proximal-lateral-convencional')
  const tB = templatePlaca('edu-placa-tibia-proximal-lateral-bloqueada')
  // osso: retângulo de tíbia proximal 80 mm de largura (400 px), placa na borda lateral x = 100
  const osso = [vec(100, 0), vec(500, 0), vec(500, 1200), vec(100, 1200)]
  const pose = (t: string, ang = 90, espelhar = false): PosePlaca & { id: string } => ({ id: 'P1', templateId: t, origem: vec(100, 200), anguloGraus: ang, espelhar })

  it('templates genéricos têm procedência educacional declarada', () => {
    for (const t of PLACAS_GENERICAS) {
      expect(t.procedencia).toBe('generico-educacional')
      expect(t.fonte).toMatch(/não corresponde a produto comercial/)
    }
  })
  it('a placa mantém o tamanho real em mm sob a calibração', () => {
    const c = contornoPlacaImg(tC, pose(tC.id), mm)
    const c2 = contornoPlacaImg(tC, pose(tC.id), mm / 2)
    const comp = (pts: Vec[]) => Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y))
    expect(comp(c2)).toBeCloseTo(2 * comp(c), 9)
  })
  it('parafuso vinculado acompanha a placa; comprimento preserva a entrada', () => {
    const s: Parafuso = { id: 'S1', tipo: 'bloqueado', diametroMm: 5, comprimentoMm: 70, placaId: 'P1', furoId: 'C1', desvioGraus: 0 }
    // placa ao longo de +y (90°); furo C1 a −30 mm no eixo; direção nominal 90° no referencial → −x na imagem? verificar: perpendicular
    const g1 = geometriaParafuso(s, mm, [{ pose: pose(tB.id), template: tB }])
    expect(g1.entrada.x).toBeCloseTo(100, 9)
    expect(g1.entrada.y).toBeCloseTo(200 - 30 / mm, 9)
    expect(Math.abs(g1.direcao.y)).toBeLessThan(1e-12) // perpendicular à placa
    expect(dist(g1.entrada, g1.ponta) * mm).toBeCloseTo(70, 9)
    const g2 = geometriaParafuso({ ...s, comprimentoMm: 50 }, mm, [{ pose: pose(tB.id), template: tB }])
    expect(g2.entrada).toEqual(g1.entrada)
    // mover a placa 10 px: a entrada se move 10 px
    const p2 = { ...pose(tB.id), origem: vec(110, 200) }
    expect(geometriaParafuso(s, mm, [{ pose: p2, template: tB }]).entrada.x).toBeCloseTo(110, 9)
  })
  it('ângulo fixo ignora desvio; poliaxial limita ao cone', () => {
    const fixo = tB.furos[0], conv = tC.furos[0]
    expect(limitarAoCone(15, fixo)).toBe(0)
    expect(limitarAoCone(15, conv)).toBe(15)
    expect(limitarAoCone(40, conv)).toBe(conv.limiteGraus)
    expect(limitarAoCone(-40, conv)).toBe(-conv.limiteGraus)
    const s: Parafuso = { id: 'S', tipo: 'cortical', diametroMm: 3.5, comprimentoMm: 60, placaId: 'P1', furoId: 'C1', desvioGraus: 50 }
    const g = geometriaParafuso(s, mm, [{ pose: pose(tC.id), template: tC }])
    expect(g.limitado).toBe(true)
    expect(g.desvioAplicadoGraus).toBe(conv.limiteGraus)
  })
  it('espelhar a placa espelha a direção do parafuso', () => {
    const s: Parafuso = { id: 'S', tipo: 'cortical', diametroMm: 3.5, comprimentoMm: 60, placaId: 'P1', furoId: 'C2', desvioGraus: 10 }
    const a = geometriaParafuso(s, mm, [{ pose: pose(tC.id, 0, false), template: tC }])
    const b = geometriaParafuso(s, mm, [{ pose: pose(tC.id, 0, true), template: tC }])
    expect(b.direcao.x).toBeCloseTo(a.direcao.x, 12)
    expect(b.direcao.y).toBeCloseTo(-a.direcao.y, 12)
  })
  it('saída do osso e sugestão de comprimento pelo catálogo', () => {
    // entrada na cortical lateral (x=100), direção medial (+x): sai em x=500 → 400 px = 80 mm
    const t = saidaDoOsso(vec(100.001, 300), vec(1, 0), osso)!
    expect(t * mm).toBeCloseTo(80, 2)
    const s = sugerirComprimento(vec(100.001, 300), vec(1, 0), osso, mm, 2)!
    expect(s.medidoMm).toBeCloseTo(80, 2)
    expect(s.sugeridoMm).toBe(80) // 82 → maior do catálogo que cabe: 80
    expect(sugerirComprimento(vec(100.001, 300), vec(1, 0), osso, mm, 6)!.sugeridoMm).toBe(85) // 86 → 85
    expect(sugerirComprimento(vec(100.001, 300), vec(1, 0), osso, mm, 0)!.sugeridoMm).toBe(75) // 79,99… → 75, nunca acima do medido
  })
  it('alertas 2D: ponta além da cortical e cruzamento na projeção', () => {
    const g = (e: Vec, p: Vec) => ({ entrada: e, ponta: p, direcao: { x: (p.x - e.x) / dist(e, p), y: (p.y - e.y) / dist(e, p) }, desvioAplicadoGraus: 0, limitado: false })
    const longo = g(vec(100.001, 300), vec(550, 300)) // 10 mm além
    const curto = g(vec(100.001, 400), vec(450, 400))
    const cruzando = g(vec(100.001, 250), vec(450, 450))
    const al = alertasParafusos([{ id: 'A', g: longo }, { id: 'B', g: curto }, { id: 'C', g: cruzando }], osso, mm)
    expect(al.some((x) => x.parafusoId === 'A' && /10\.0 mm além/.test(x.texto))).toBe(true)
    expect(al.some((x) => x.parafusoId === 'B' && /além/.test(x.texto))).toBe(false)
    expect(al.filter((x) => /Cruza/.test(x.texto)).length).toBe(2) // C cruza A e B
    expect(segmentosCruzam(vec(0, 0), vec(10, 10), vec(0, 10), vec(10, 0))).toBe(true)
    expect(segmentosCruzam(vec(0, 0), vec(10, 0), vec(0, 5), vec(10, 5))).toBe(false)
  })
  it('lista de materiais agrupa e conta', () => {
    const ps: Parafuso[] = [
      { id: '1', tipo: 'bloqueado', diametroMm: 3.5, comprimentoMm: 70, desvioGraus: 0 },
      { id: '2', tipo: 'bloqueado', diametroMm: 3.5, comprimentoMm: 70, desvioGraus: 0 },
      { id: '3', tipo: 'cortical', diametroMm: 3.5, comprimentoMm: 30, desvioGraus: 0 },
    ]
    const l = listaDeMateriais([{ template: tB }], ps)
    expect(l).toContainEqual({ descricao: 'Parafuso bloqueado 3,5 × 70 mm', quantidade: 2 })
    expect(l).toContainEqual({ descricao: 'Parafuso cortical 3,5 × 30 mm', quantidade: 1 })
    expect(l.find((x) => x.descricao.startsWith('Placa'))?.quantidade).toBe(1)
  })
})

describe('3D rígido: poses, Horn e ICP', () => {
  const pose: Pose3 = { q: quatEixoAngulo(v3(1, 2, 3), 27), t: v3(5, -3, 12) }
  // nuvem assimétrica sintética: pontos numa superfície irregular (sem simetrias que confundam o ICP)
  const nuvem: V3[] = []
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
    const x = i * 4, y = j * 3
    nuvem.push(v3(x, y, 0.02 * x * x + 0.05 * x * y - 0.03 * y * y + 3 * Math.sin(x / 7)))
  }
  it('composição com a inversa dá identidade', () => {
    const I = comporPose(inverterPose(pose), pose)
    const p = v3(7, 8, 9)
    expect(dist3(aplicarPose(I, p), p)).toBeLessThan(1e-12)
    expect(anguloPose(pose)).toBeCloseTo(27, 9)
  })
  it('Horn recupera a pose exata a partir de pares', () => {
    const destino = nuvem.map((p) => aplicarPose(pose, p))
    const r = registrarPares(nuvem, destino)
    for (let i = 0; i < nuvem.length; i += 17) expect(dist3(aplicarPose(r, nuvem[i]), destino[i])).toBeLessThan(1e-9)
  })
  it('ICP recupera rotação de 10° + 4 mm sem pares conhecidos (RMS ≈ 0)', () => {
    const pequena: Pose3 = { q: quatEixoAngulo(v3(0.3, -1, 0.5), 10), t: v3(4, -2, 1) }
    const fixa = nuvem.map((p) => aplicarPose(pequena, p))
    const r = icp(nuvem, fixa)
    expect(r.convergiu).toBe(true)
    expect(r.rmsMm).toBeLessThan(1e-6)
    const erro = Math.max(...nuvem.map((p) => dist3(aplicarPose(r.pose, p), aplicarPose(pequena, p))))
    expect(erro).toBeLessThan(1e-5)
  })
  it('ICP com ruído de 0,2 mm: erro de pose pequeno', () => {
    let s = 7
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 0.4
    const pequena: Pose3 = { q: quatEixoAngulo(v3(1, 0, 0), 6), t: v3(2, 1, -1) }
    const fixa = nuvem.map((p) => { const q = aplicarPose(pequena, p); return v3(q.x + rnd(), q.y + rnd(), q.z + rnd()) })
    const r = icp(nuvem, fixa)
    const erro = Math.max(...nuvem.map((p) => dist3(aplicarPose(r.pose, p), aplicarPose(pequena, p))))
    expect(erro).toBeLessThan(0.5)
  })
  it('espelhamento sagital é involutivo e preserva distâncias', () => {
    const a = v3(10, 2, 3), b = v3(-4, 5, 6)
    expect(espelharSagital(espelharSagital(a, 3), 3)).toEqual(a)
    expect(dist3(espelharSagital(a), espelharSagital(b))).toBeCloseTo(dist3(a, b), 12)
  })
})

describe('grade de vizinhos', () => {
  it('dá o mesmo vizinho que a força bruta (2.000 consultas)', () => {
    let s = 3
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 100
    const pts = Array.from({ length: 3000 }, () => v3(r(), r(), r() / 4))
    const g = new GradeVizinhos(pts, 3)
    for (let i = 0; i < 2000; i++) {
      const q = v3(r() * 1.2 - 10, r() * 1.2 - 10, r() / 2 - 5)
      let d = Infinity
      for (const p of pts) d = Math.min(d, dist3(p, q))
      expect(dist3(g.maisProximo(q), q)).toBeCloseTo(d, 12)
    }
  })
})

describe('registro com marcos + ponto a plano', () => {
  // superfície assimétrica (elipsoide deformado) com normais analíticas aproximadas por diferenças finitas
  const sup = (u: number, v: number) => v3(30 * Math.cos(u) * Math.sin(v) * (1 + 0.2 * Math.cos(3 * u)), 18 * Math.sin(u) * Math.sin(v), 45 * Math.cos(v) + 4 * Math.sin(2 * u))
  const nuvem: { p: ReturnType<typeof v3>; n: ReturnType<typeof v3> }[] = []
  for (let i = 0; i < 70; i++) for (let j = 1; j < 40; j++) {
    const u = (2 * Math.PI * i) / 70, v = (Math.PI * j) / 40
    const p = sup(u, v), du = sub3(sup(u + 1e-5, v), p), dv = sub3(sup(u, v + 1e-5), p)
    const c = cruz3(du, dv), n = esc3(c, 1 / norma3(c))
    nuvem.push({ p, n })
  }
  it('marcos → ponto a ponto → ponto a plano recupera a pose (< 0,01 mm, < 0,01°)', () => {
    const verdade = { q: quatEixoAngulo(v3(0.3, 1, 0.2), 25), t: v3(12, -7, 30) }
    const fixa = nuvem.map((x) => x.p), normais = nuvem.map((x) => x.n)
    const inv = inverterPose(verdade)
    const movel = fixa.filter((_, i) => i % 3 === 0).map((p) => aplicarPose(inv, p)) // fragmento deslocado (parcial)
    const marcosMovel = [0, 200, 400, 600].map((i) => movel[i])
    const marcosFixa = marcosMovel.map((p) => aplicarPose(verdade, p))
    // marcos clicados com erro de ~1 mm
    const ruido = [v3(0.8, -0.5, 0.3), v3(-0.6, 0.7, -0.4), v3(0.2, 0.9, -0.7), v3(-0.9, -0.3, 0.6)]
    const ini = registrarPares(marcosMovel, marcosFixa.map((p, k) => soma3(p, ruido[k])))
    const r1 = icp(movel, fixa, ini, 30)
    const r2 = icpPontoPlano(movel, fixa, normais, r1.pose)
    const erro = Math.max(...movel.map((p) => dist3(aplicarPose(r2.pose, p), aplicarPose(verdade, p))))
    expect(erro).toBeLessThan(0.01)
    expect(anguloPose(comporPose(inverterPose(verdade), r2.pose))).toBeLessThan(0.01)
  })
})
