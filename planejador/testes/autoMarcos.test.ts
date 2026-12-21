import { describe, expect, it } from 'vitest'
import {
  ajustarEixoRobusto, aplicarLeitura, CONFIANCA_MINIMA, detectarCanal, larguraContornoMm, lerPerfilCanal, nivelConfianca,
  type ResultadoMarcos,
} from '../../src/planejador/nucleo/autoMarcos'
import type { ImagemCinza } from '../../src/planejador/nucleo/visao'
import { planoVazio, contornoHasteImg } from '../../src/planejador/nucleo/plano'
import { vec } from '../../src/planejador/nucleo/geometria'
import { CATALOGO, haste } from '../../src/planejador/nucleo/implantes'

/**
 * Diáfise sintética: partes moles escuras, duas corticais claras de 8 px e o canal (mais escuro que a
 * cortical) entre elas. Eixo em x = x0 + incl·y; canal de `canal` px; ruído uniforme opcional.
 */
function diafise(opc: { w?: number; h?: number; x0?: number; incl?: number; canal?: number; ruido?: number; semente?: number } = {}): ImagemCinza {
  const { w = 160, h = 240, x0 = 80, incl = 0, canal = 20, ruido = 0 } = opc
  let s = opc.semente ?? 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5
  const px = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = x0 + incl * y, d = Math.abs(x - c)
    let v = 0.2 // partes moles
    if (d < canal / 2) v = 0.45 // canal medular
    else if (d < canal / 2 + 8) v = 0.85 // cortical
    px[y * w + x] = v + ruido * rnd()
  }
  return { w, h, px }
}

describe('leitura automática: perfil do canal (duas corticais claras)', () => {
  it('acha as bordas internas das corticais a meia altura', () => {
    const p = lerPerfilCanal(diafise(), 120, 20, 140, [10, 60])!
    expect(p).toBeDefined()
    expect(Math.abs(p.e1 - 70)).toBeLessThan(1.5)
    expect(Math.abs(p.e2 - 90)).toBeLessThan(1.5)
    expect(Math.abs(p.centro - 80)).toBeLessThan(0.5)
    expect(Math.abs(p.largura - 20)).toBeLessThan(2)
  })
  it('sem osso (fundo liso) não inventa corticais', () => {
    const plano: ImagemCinza = { w: 160, h: 240, px: new Float32Array(160 * 240).fill(0.3) }
    expect(lerPerfilCanal(plano, 100, 10, 150, [10, 60])).toBeUndefined()
  })
})

describe('leitura automática: eixo do canal', () => {
  it('diáfise inclinada: reta pelo centro do canal, todos os perfis válidos e confiança alta', () => {
    const r = detectarCanal(diafise({ incl: 0.12, x0: 60, ruido: 0.04 }), { x0: 10, x1: 150, y0: 5, y1: 235 }, [10, 60])!
    expect(r).toBeDefined()
    expect(Math.abs(r.valor.b - 0.12)).toBeLessThan(0.01)
    expect(Math.abs(r.valor.a - 60)).toBeLessThan(1)
    expect(r.valor.validos).toBe(r.valor.total)
    expect(r.confianca).toBeGreaterThan(0.85)
    expect(nivelConfianca(r.confianca)).toBe('alta')
    expect(r.detalhe).toMatch(/24 de 24 perfis/)
  })
  it('estrutura clara cruzando alguns perfis: esses perfis saem como outliers e a reta não se desvia', () => {
    const im = diafise({ x0: 80 })
    // "outro osso" claro deslocado para o lado em algumas linhas
    for (let y = 60; y < 100; y++) for (let x = 100; x < 150; x++) im.px[y * im.w + x] = x < 108 || x > 142 ? 0.9 : 0.5
    for (let y = 60; y < 100; y++) for (let x = 55; x < 100; x++) im.px[y * im.w + x] = 0.2
    const r = detectarCanal(im, { x0: 10, x1: 155, y0: 5, y1: 235 }, [10, 60])!
    expect(r.valor.validos).toBeLessThan(r.valor.total)
    expect(Math.abs(r.valor.b)).toBeLessThan(0.01)
    expect(Math.abs(r.valor.a - 80)).toBeLessThan(1)
    expect(r.confianca).toBeLessThan(0.9)
  })
  it('imagem sem diáfise: falha honesta (nada devolvido)', () => {
    let s = 5; const px = new Float32Array(160 * 240).map(() => ((s = (s * 16807) % 2147483647) / 2147483647) * 0.05 + 0.3)
    expect(detectarCanal({ w: 160, h: 240, px }, { x0: 10, x1: 150, y0: 5, y1: 235 }, [10, 60])).toBeUndefined()
  })
  it('mínimos quadrados robustos descartam o ponto fora da reta', () => {
    const pts = [0, 10, 20, 30, 40, 50, 60].map((y) => vec(5 + 0.5 * y, y))
    pts[3] = vec(60, 30)
    const r = ajustarEixoRobusto(pts)!
    expect(r.dentro).not.toContain(3)
    expect(Math.abs(r.b - 0.5)).toBeLessThan(1e-6)
    expect(Math.abs(r.a - 5)).toBeLessThan(1e-6)
  })
})

describe('leitura automática: aplicação ao plano', () => {
  // leitura "perfeita" num quadril direito: cabeça em (100, 100) r 40 px, canal vertical em x = 70 abaixo dela
  const perfis = Array.from({ length: 20 }, (_, i) => { const y = 260 + i * 12; return { y, e1: 62, e2: 78, centro: 70, largura: 16, contraste: 0.3, c1: 56, c2: 84 } })
  const leitura = (confCabeca = 0.6): ResultadoMarcos => ({
    detector: 'teste',
    cabeca: {
      D: { valor: { centro: vec(100, 100), raio: 40, borda: [0, 1, 2, 3, 4, 5].map((k) => vec(100 + 40 * Math.cos(k), 100 + 40 * Math.sin(k))) }, confianca: confCabeca, detalhe: 'sintética' },
      E: { valor: { centro: vec(400, 100), raio: 40, borda: [0, 1, 2].map((k) => vec(400 + 40 * Math.cos(k), 100 + 40 * Math.sin(k))) }, confianca: 0.1, detalhe: 'fraca' },
    },
    lagrimas: { valor: { D: vec(170, 150), E: vec(330, 150) }, confianca: 0.4, detalhe: 'sintética' },
    trocanterMenor: { D: { valor: vec(95, 220), confianca: 0.5, detalhe: 'sintético' } },
    canal: { D: { valor: { a: 70, b: 0, proximal: vec(70, 260), distal: vec(70, 488), perfis, validos: 20, total: 24, istmo: perfis[10] }, confianca: 0.83, detalhe: '20 de 24 perfis do canal válidos' } },
    avisos: [],
  })

  it('sem calibração: marcos entram, implantes não, com aviso honesto; o plano original não muda', () => {
    const p0 = planoVazio()
    const antes = JSON.stringify(p0)
    const r = aplicarLeitura(p0, leitura())
    expect(JSON.stringify(p0)).toBe(antes)
    expect(r.plano.marcos.D.bordaCabeca.length).toBe(6)
    expect(r.plano.marcos.D.eixoProximal).toEqual(vec(70, 260))
    expect(r.plano.marcos.D.trocanterMenor).toEqual(vec(95, 220))
    // lado direito: medial é +x → borda M é a de x maior
    expect(r.plano.marcos.D.canalIstmoM!.x).toBeGreaterThan(r.plano.marcos.D.canalIstmoL!.x)
    expect(r.plano.haste).toBeUndefined()
    expect(r.avisos.join(' ')).toMatch(/sem calibração/i)
    // cabeça esquerda com confiança abaixo do mínimo: relatada, não aplicada
    const fraca = r.itens.find((i) => i.marco.includes('esquerda'))!
    expect(fraca.confianca).toBeLessThan(CONFIANCA_MINIMA)
    expect(fraca.aplicado).toBe(false)
    expect(r.plano.marcos.E.bordaCabeca).toEqual([])
  })

  it('com calibração: haste no eixo do canal pela regra existente e tamanho do catálogo que cabe no canal', () => {
    const p0 = planoVazio()
    p0.calibracao = { ...p0.calibracao, metodo: 'esfera', mmPorPx: 0.8, confianca: 'alta' }
    const r = aplicarLeitura(p0, leitura())
    expect(r.plano.cupula).toBeDefined()
    expect(r.plano.haste).toBeDefined()
    const h = r.plano.haste!
    expect(haste(h.modelo).tamanhos.map((t) => t.rotulo)).toContain(h.tamanho)
    // eixo vertical: ângulo 0 e origem sobre x = 70
    expect(Math.abs(h.angulo)).toBeLessThan(1e-6)
    expect(Math.abs(h.origem.x - 70)).toBeLessThan(1e-6)
    // o contorno escolhido cabe na largura medida do canal (16 px × 0,8 = 12,8 mm) em todo perfil que alcança
    const t = haste(h.modelo).tamanhos.find((x) => x.rotulo === h.tamanho)!
    for (const q of perfis) {
      const yLocal = (q.y - h.origem.y) * 0.8
      if (yLocal < 0 || yLocal > t.ponta.y - 4) continue
      expect(larguraContornoMm(t.contorno, yLocal)!).toBeLessThanOrEqual(12.8 + 1e-9)
    }
    // nem o menor nem o maior do catálogo (o critério escolheu de fato) e a mesma leitura dá o mesmo tamanho
    const ts = haste(h.modelo).tamanhos, i = ts.findIndex((x) => x.rotulo === h.tamanho)
    expect(i).toBeGreaterThan(0)
    expect(i).toBeLessThan(ts.length - 1)
    const prox = aplicarLeitura({ ...r.plano, haste: undefined }, leitura())
    expect(prox.plano.haste!.tamanho).toBe(h.tamanho)
    expect(contornoHasteImg(r.plano).length).toBeGreaterThan(0)
    expect(r.itens.some((x) => /Haste femoral/.test(x.marco))).toBe(true)
  })

  it('haste bloqueada (🔒) não é movida', () => {
    const p0 = planoVazio()
    p0.calibracao = { ...p0.calibracao, metodo: 'esfera', mmPorPx: 0.8, confianca: 'alta' }
    p0.haste = { modelo: CATALOGO.hastes[0].id, tamanho: '3', variante: 'std', colo: 0, cabecaMm: 32, origem: vec(1, 2), angulo: 5 }
    p0.bloqueios.haste = true
    const r = aplicarLeitura(p0, leitura())
    expect(r.plano.haste).toEqual(p0.haste)
  })

  it('largura do contorno da haste do catálogo cresce com o tamanho na mesma profundidade', () => {
    const ts = haste(CATALOGO.hastes[0].id).tamanhos
    const l = ts.map((t) => larguraContornoMm(t.contorno, 60)!)
    for (let k = 1; k < l.length; k++) expect(l[k]).toBeGreaterThan(l[k - 1])
  })
})
