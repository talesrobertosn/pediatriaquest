/**
 * Tutorial "Como marcar" (P3): distância do toque ao ponto do exemplo (com reta e contorno livres), veredito, dica,
 * nota, e os pontos que cada ferramenta entrega (fraturas, joelho, ATQ).
 */
import { loadImage } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { vec } from '../../src/planejador/nucleo/geometria'
import { desserializar } from '../../src/planejador/nucleo/historico'
import { CASOS } from '../../src/planejador/modulos/casoPanoramica'
import { CFG, TITULOS_FRATURA } from '../../src/planejador/v2/fraturas/Fratura'
import { alvoMaisPerto, avaliarToque, direcao, LIMITES, nota } from '../../src/planejador/v2/tutorial/avaliar'
import { fonteAtq, fonteDeConfig, fonteDoPlanoAtq, fonteJoelho } from '../../src/planejador/v2/tutorial/fontes'
import { fraseDoPonto } from '../../src/planejador/v2/tutorial/frases'
import type { FonteTutorial } from '../../src/planejador/v2/tutorial/tipos'

describe('avaliarToque', () => {
  const p = vec(100, 100)
  it('mede em mm com escala e classifica pelos limites do app', () => {
    expect(avaliarToque(vec(102, 100), { p }, 1, 1000)).toMatchObject({ dist: 2, un: 'mm', veredito: 'bom', dica: '' })
    expect(avaliarToque(vec(104, 100), { p }, 1, 1000).veredito).toBe('quase')
    expect(avaliarToque(vec(100, 100 + LIMITES.mm.quase), { p }, 1, 1000).veredito).toBe('refaca')
  })
  it('sem escala, em % do maior lado da vista', () => {
    const r = avaliarToque(vec(115, 100), { p }, undefined, 1000)
    expect(r.un).toBe('%'); expect(r.dist).toBeCloseTo(1.5); expect(r.veredito).toBe('quase')
  })
  it('reta livre: só a distância até o eixo conta (dentro do trecho com folga)', () => {
    const livre = { tipo: 'reta' as const, a: vec(0, 0), b: vec(0, 200) }
    expect(avaliarToque(vec(1, 150), { p: vec(0, 0), livre }, 1, 1000)).toMatchObject({ veredito: 'bom' })
    expect(alvoMaisPerto(vec(5, 150), vec(0, 0), livre)).toEqual(vec(0, 150))
    // além da folga de 15%: conta a distância até a ponta da folga
    expect(avaliarToque(vec(0, 300), { p: vec(0, 0), livre }, 1, 1000).dist).toBeCloseTo(70)
  })
  it('contorno livre: a distância até o círculo', () => {
    const livre = { tipo: 'circulo' as const, c: vec(0, 0), r: 50 }
    expect(avaliarToque(vec(0, -51), { p: vec(50, 0), livre }, 1, 1000)).toMatchObject({ dist: 1, veredito: 'bom' })
    expect(avaliarToque(vec(0, -60), { p: vec(50, 0), livre }, 1, 1000).veredito).toBe('refaca')
  })
  it('dica de direção (y cresce para baixo)', () => {
    expect(direcao(vec(0, 0), vec(0, -10))).toBe('Vá mais para cima.')
    expect(direcao(vec(0, 0), vec(-10, 10))).toBe('Vá mais para baixo e para a esquerda.')
    expect(avaliarToque(vec(110, 100), { p }, 1, 1000).dica).toBe('Vá mais para a esquerda.')
  })
  it('nota de 0 a 10 pela primeira tentativa', () => {
    expect(nota(['bom', 'bom', 'quase', 'refaca'])).toBe(6.3)
    expect(nota([])).toBe(0)
    expect(nota(['bom'])).toBe(10)
  })
})

/** cada ponto dentro da imagem e da sua região, com nome e frase */
function conferirFonte(f: FonteTutorial) {
  expect(f.pontos.length).toBeGreaterThan(0)
  for (const q of f.pontos) {
    expect(Number.isFinite(q.p.x) && Number.isFinite(q.p.y), `${f.ferramenta}.${q.id}`).toBe(true)
    expect(q.nome.length, `${f.ferramenta}.${q.id} sem nome`).toBeGreaterThan(1)
    expect(q.frase.length, `${f.ferramenta}.${q.id} sem frase`).toBeGreaterThan(5)
    const r = q.regiao
    expect(q.p.x >= r.x - 1 && q.p.x <= r.x + r.w + 1 && q.p.y >= r.y - 1 && q.p.y <= r.y + r.h + 1, `${f.ferramenta}.${q.id} fora da região`).toBe(true)
  }
  // o próprio exemplo tem nota 10
  for (const q of f.pontos) expect(avaliarToque(q.p, q, f.mmPorPx, Math.max(f.largura, f.altura)), `${f.ferramenta}.${q.id}`).toMatchObject({ veredito: "bom" })
  // as medidas com o gabarito não quebram
  if (f.medidas) expect(Array.isArray(f.medidas(f.gabarito))).toBe(true)
}

describe('fontes do tutorial', () => {
  it('todas as ferramentas das fraturas com caso pronto', () => {
    let n = 0
    for (const [chave, c] of Object.entries(CFG)) {
      const f = fonteDeConfig(chave, c, TITULOS_FRATURA[chave] ?? chave)
      if (c.semImagem) { expect(f).toBeNull(); continue }
      if (!f) continue
      conferirFonte(f); n++
    }
    expect(n).toBeGreaterThan(15)
  })
  it('transtrocantérica, hálux e rádio distal têm frase própria em cada ponto', () => {
    for (const ch of ['transtrocanterica', 'pe', 'radio-distal']) {
      const f = fonteDeConfig(ch, CFG[ch], ch)!
      for (const q of f.pontos) expect(q.frase, `${ch}.${q.id}`).toBe(fraseDoPonto(ch, q.id, 'x'))
    }
    // os pontos do meio da diáfise do 1º metatarso ficam livres ao longo do eixo
    const pe = fonteDeConfig('pe', CFG.pe, 'pe')!
    expect(pe.pontos.find((q) => q.id === 'm1A')?.livre?.tipo).toBe('reta')
    expect(pe.pontos.find((q) => q.id === 'artM')?.livre).toBeUndefined()
  })
  it('prepara o tutorial de ATQ só com o plano, na escala da radiografia original', async () => {
    const nome = 'pelve-ap-normal-1'
    const raiz = resolve(__dirname, '../public/casos')
    const texto = readFileSync(resolve(raiz, nome + '.plano.json'), 'utf8')
    const imagem = await loadImage(resolve(raiz, nome + '.jpg'))
    const pedido = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(texto))
    try {
      const fonte = await fonteAtq('/app/', nome + '.jpg', nome + '.plano.json')
      expect(pedido).toHaveBeenCalledTimes(1)
      expect(pedido).toHaveBeenCalledWith('/app/casos/' + nome + '.plano.json')
      expect(fonte?.imagens[0]).toMatchObject({ url: '/app/casos/' + nome + '.jpg', w: imagem.width, h: imagem.height })
    } finally {
      pedido.mockRestore()
    }
  })
  it('joelho e ATQ', () => {
    conferirFonte(fonteJoelho(CASOS[0])!)
    const plano = desserializar(readFileSync(resolve(__dirname, '../public/casos/pelve-ap-normal-1.plano.json'), 'utf8')).planos[0]
    const atq = fonteDoPlanoAtq(plano, 'x.jpg', 630, 510)!
    conferirFonte(atq)
    expect(atq.pontos.map((q) => q.id)).toEqual(expect.arrayContaining(['lagrimaD', 'lagrimaE', 'cabeca1', 'trocanterMenor', 'eixoProximal']))
  })
})
