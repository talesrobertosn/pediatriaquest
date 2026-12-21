import { describe, expect, it } from 'vitest'
import { LIMIAR_ALTA } from '../../src/planejador/nucleo/motor/contrato'
import { argmax, cabecaDaMancha, eixoDaMancha, maiorComponente, marcosDaRede, preprocessar, type PontosRede, type SaidaRede } from '../../src/planejador/nucleo/motor/rede'

/** Saída falsa de 13 classes (h × w): fundo em tudo e, onde `classeEm` disser, a classe com logit alto. */
function saida(w: number, h: number, classeEm: (x: number, y: number) => number): SaidaRede {
  const c = 13, logits = new Float32Array(c * w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) logits[classeEm(x, y) * w * h + y * w + x] = 8
  return { logits, c, h, w }
}

describe('rede no aparelho (parte pura)', () => {
  it('preprocessar: CHW normalizado pelo ImageNet, no tamanho pedido', () => {
    const w = 4, h = 2, rgba = new Uint8ClampedArray(4 * w * h).fill(255)
    const x = preprocessar(rgba, w, h, 8)
    expect(x.length).toBe(3 * 8 * 8)
    expect(x[0]).toBeCloseTo((1 - 0.485) / 0.229, 4)
    expect(x[2 * 64 + 63]).toBeCloseTo((1 - 0.406) / 0.225, 4)
  })

  it('maior componente e argmax', () => {
    const s = saida(10, 10, (x, y) => (x < 2 && y < 2 ? 11 : x > 5 && y > 3 ? 11 : 0))
    const { classe, prob } = argmax(s)
    expect(prob[0]).toBeGreaterThan(0.9)
    expect(maiorComponente(classe, 10, 10, 11).length).toBe(4 * 6)
  })

  it('eixo de uma diáfise inclinada: a reta passa pelo meio da mancha de baixo', () => {
    // mancha de 6 px de largura, centro x = 20 + 0,1·y (inclinação conhecida), de y = 10 a 90
    const s = saida(64, 100, (x, y) => (y >= 10 && y <= 90 && Math.abs(x - (20 + 0.1 * y)) <= 3 ? 11 : 0))
    const { classe, prob } = argmax(s)
    const e = eixoDaMancha(maiorComponente(classe, 64, 100, 11), s, prob, 64, 100)!
    expect(e.dir.x / e.dir.y).toBeCloseTo(0.1, 1)
    expect(e.centro.x - (20 + 0.1 * e.centro.y)).toBeLessThan(1.2)
  })

  it('marcosDaRede: lado pela posição, escala para a imagem, nunca "alta", só os ids do caso', () => {
    // fêmur à esquerda (classe 12) e à direita (classe 11) da imagem: o lado vem da posição, não do rótulo
    const s = saida(100, 100, (x, y) => (y > 40 && Math.abs(x - 25) <= 4 ? 12 : y > 40 && Math.abs(x - 75) <= 4 ? 11 : 0))
    const m = marcosDaRede(s, 1000, 1000, ['diafA', 'diafB', 'diafCA', 'cabecaA'], undefined, { refs: { DA: { x: 250, y: 600 }, DC: { x: 750, y: 600 } } })
    expect(m.filter((x) => x.p).map((x) => x.id).sort()).toEqual(['diafA', 'diafB', 'diafCA'])
    expect(m.find((x) => x.id === 'cabecaA')!.p).toBeNull() // sem mancha de cabeça: abstém-se
    const a = m.find((x) => x.id === 'diafA')!, b = m.find((x) => x.id === 'diafB')!, ca = m.find((x) => x.id === 'diafCA')!
    expect(Math.abs(a.p!.x - 255)).toBeLessThan(10)
    expect(b.p!.y).toBeGreaterThan(a.p!.y)
    expect(Math.abs(ca.p!.x - 755)).toBeLessThan(10)
    for (const x of m) expect(x.confianca).toBeLessThan(LIMIAR_ALTA)
  })

  it('sem fêmur do lado: ponto vazio, para a pessoa marcar', () => {
    const s = saida(50, 50, () => 0)
    const m = marcosDaRede(s, 500, 500, ['diafA', 'diafB'], undefined, { refs: { DA: { x: 125, y: 300 } } })
    expect(m.every((x) => x.p === null && x.confianca === 0)).toBe(true)
  })
})

/** Cabeças sintéticas: discos {cx, cy, r, classe} numa grade 100 × 100; o mapa de calor vai no canal 4 (classe 9) ou 5 (classe 10). */
function cabecas(discos: { cx: number; cy: number; r: number; classe?: number }[], prob = 8) {
  const w = 100, h = 100, c = 13, n = w * h, logits = new Float32Array(c * n), dados = new Float32Array(8 * n).fill(-3) // logits: longe do centro, sigmoide ~ 0,05
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = discos.find((q) => (x - q.cx) ** 2 + (y - q.cy) ** 2 <= q.r * q.r)
    logits[(d ? d.classe ?? 9 : 0) * n + y * w + x] = prob
    for (const q of discos) dados[((q.classe ?? 9) === 10 ? 5 : 4) * n + y * w + x] = Math.max(dados[((q.classe ?? 9) === 10 ? 5 : 4) * n + y * w + x], 6 * Math.exp(-((x - q.cx) ** 2 + (y - q.cy) ** 2) / 8) - 3)
  }
  return { s: { logits, c, h, w } as SaidaRede, pontos: { dados, k: 8, h, w } as PontosRede }
}
function cabeca(cx: number, cy: number, r: number, classe = 9, prob = 8) { return cabecas([{ cx, cy, r, classe }], prob) }
const IDS = ['cabecaA', 'cabecaB', 'cabecaCA', 'cabecaCB']
/** A à esquerda da imagem e C à direita (quadril/transtrocantérica); o colo-femur é o contrário */
const REFS = { A: { x: 250, y: 400 }, C: { x: 750, y: 400 } }

describe('cabeça femoral pela rede de pelve (mancha + mapa de calor)', () => {
  // imagem de 1000 px; raio 6 na grade de 100 = diâmetro ~120 px = 0,12 da largura
  it('cabeça boa é proposta: centro no pico, A e B opostas, lado esquerdo da imagem = cabecaA/B, nunca "alta"', () => {
    const { s, pontos } = cabeca(25, 40, 6)
    const m = marcosDaRede(s, 1000, 1000, IDS, undefined, { pontos, refs: REFS })
    expect(m.filter((x) => x.p).map((x) => x.id).sort()).toEqual(['cabecaA', 'cabecaB'])
    const a = m.find((x) => x.id === 'cabecaA')!, b = m.find((x) => x.id === 'cabecaB')!
    expect(a.p).not.toBeNull()
    expect((a.p!.x + b.p!.x) / 2).toBeCloseTo(255, -1)
    expect((a.p!.y + b.p!.y) / 2).toBeCloseTo(405, -1)
    expect(Math.hypot(a.p!.x - b.p!.x, a.p!.y - b.p!.y)).toBeGreaterThan(100)
    expect(a.p!.x).toBeLessThan(b.p!.x) // superolateral: lateral é a esquerda da imagem
    expect(a.p!.y).toBeLessThan(b.p!.y)
    for (const x of m) expect(x.confianca).toBeLessThan(LIMIAR_ALTA)
  })

  it('cabeça no lado direito da imagem vai para cabecaCA/CB (classe 10)', () => {
    const { s, pontos } = cabeca(75, 40, 6, 10)
    const m = marcosDaRede(s, 1000, 1000, IDS, undefined, { pontos, refs: REFS })
    expect(m.filter((x) => x.p).map((x) => x.id).sort()).toEqual(['cabecaCA', 'cabecaCB'])
  })

  it('sem a saída pontos: usa só a mancha (centróide)', () => {
    const { s } = cabeca(25, 40, 6)
    const m = marcosDaRede(s, 1000, 1000, IDS, undefined, { refs: REFS })
    const a = m.find((x) => x.id === 'cabecaA')!, b = m.find((x) => x.id === 'cabecaB')!
    expect(a.p).not.toBeNull()
    expect((a.p!.x + b.p!.x) / 2).toBeCloseTo(255, -1)
  })

  const abstem = (m: ReturnType<typeof marcosDaRede>) => m.length === 4 && m.every((x) => x.p === null && x.confianca === 0 && /absteve|não achou|não sabe/.test(x.motivo ?? ''))

  it('abstenção: baixa confiança média da mancha', () => {
    const { s, pontos } = cabeca(25, 40, 6, 9, 0.9) // softmax ~ 0,7
    expect(abstem(marcosDaRede(s, 1000, 1000, IDS, undefined, { pontos, refs: REFS }))).toBe(true)
  })

  it('abstenção: pico do mapa de calor baixo', () => {
    const { s, pontos } = cabeca(25, 40, 6)
    pontos.dados.forEach((v, i) => { pontos.dados[i] = Math.min(v, -1) })
    expect(abstem(marcosDaRede(s, 1000, 1000, IDS, undefined, { pontos, refs: REFS }))).toBe(true)
  })

  it('o pico é LOGIT: 0,3 (sigmoide 0,57) aceita; −1 (0,27) abstém-se', () => {
    const mudar = (v: number) => { const { s, pontos } = cabeca(25, 40, 6); pontos.dados.forEach((_, i) => { pontos.dados[i] = Math.min(pontos.dados[i], v) }); return marcosDaRede(s, 1000, 1000, IDS, undefined, { pontos, refs: REFS }) }
    expect(mudar(0.3).filter((x) => x.p).length).toBe(2)
    expect(abstem(mudar(-1))).toBe(true)
  })

  it('abstenção: diâmetro inflado (68 mm) com escala; 46 mm com a mesma escala é aceito', () => {
    const { s, pontos } = cabeca(25, 40, 6) // diâmetro ~ 120 px
    expect(abstem(marcosDaRede(s, 1000, 1000, IDS, undefined, { pontos, mmPx: 68 / 120, refs: REFS }))).toBe(true)
    expect(marcosDaRede(s, 1000, 1000, IDS, undefined, { pontos, mmPx: 46 / 120, refs: REFS }).filter((x) => x.p).length === 2).toBe(true)
  })

  it('abstenção: sem escala, diâmetro fora de 0,08 a 0,16 da largura', () => {
    expect(abstem(marcosDaRede(cabeca(25, 40, 3).s, 1000, 1000, IDS, undefined, { refs: REFS }))).toBe(true) // ~0,06 < 0,07
    // recorte de um quadril só (uma cabeça): sem limite superior; 0,30 da largura é aceito
    expect(marcosDaRede(cabeca(50, 50, 15).s, 1000, 1000, IDS, undefined, { refs: { A: { x: 500, y: 500 } } }).filter((x) => x.p).length).toBe(2)
    // pelve inteira (as duas cabeças): 0,19 da largura é recusada, 0,12 passa
    const par = (rE: number) => cabecas([{ cx: 25, cy: 40, r: 6, classe: 9 }, { cx: 75, cy: 40, r: rE, classe: 10 }])
    expect(marcosDaRede(par(6).s, 1000, 1000, IDS, undefined, { pontos: par(6).pontos, refs: REFS }).filter((x) => x.p).length).toBe(4)
    const grande = cabecas([{ cx: 25, cy: 40, r: 9.5, classe: 9 }, { cx: 75, cy: 40, r: 9.5, classe: 10 }])
    expect(marcosDaRede(grande.s, 1000, 1000, IDS, undefined, { pontos: grande.pontos, refs: REFS }).every((x) => x.p === null)).toBe(true)
  })

  it('razão D/E fora de 0,8 a 1,25: recusa AS DUAS (68 mm com o outro lado normal de 45 mm)', () => {
    // E ~ 68 mm (r ≈ 8,5) e D ~ 45 mm (r = 6): razão ~1,4
    const { s, pontos } = cabecas([{ cx: 25, cy: 40, r: 6, classe: 9 }, { cx: 75, cy: 40, r: 8.5, classe: 10 }])
    const m = marcosDaRede(s, 1000, 1000, IDS, undefined, { pontos, refs: REFS })
    expect(abstem(m)).toBe(true)
    // o implante pode estar no lado menor (recapeamento): inverter os lados dá o mesmo
    const inv = cabecas([{ cx: 25, cy: 40, r: 8.5, classe: 9 }, { cx: 75, cy: 40, r: 6, classe: 10 }])
    expect(abstem(marcosDaRede(inv.s, 1000, 1000, IDS, undefined, { pontos: inv.pontos, refs: REFS }))).toBe(true)
  })

  it('razão fora do intervalo com a menor pequena: também recusa as duas', () => {
    const { s, pontos } = cabecas([{ cx: 25, cy: 40, r: 4.2, classe: 9 }, { cx: 75, cy: 40, r: 6, classe: 10 }]) // D ~0,084, E ~0,12: razão 0,7
    expect(marcosDaRede(s, 1000, 1000, IDS, undefined, { pontos, refs: REFS }).every((x) => x.p === null)).toBe(true)
  })

  it('o pico vem só do canal do lado (4 = D, 5 = E), mesmo com outro canal maior dentro da mancha', () => {
    const { s, pontos } = cabeca(25, 40, 6)
    // canal 0 (trirradiada) com valor 1 num canto da mancha, longe do centro; canal 4 com pico em (25, 40)
    pontos.dados[0 * 10000 + 40 * 100 + 30] = 6
    const m = marcosDaRede(s, 1000, 1000, IDS, undefined, { pontos, refs: REFS })
    const a = m.find((x) => x.id === 'cabecaA')!, b = m.find((x) => x.id === 'cabecaB')!
    expect((a.p!.x + b.p!.x) / 2).toBeCloseTo(255, -1)
    // e sem valor no canal do lado, o pico é baixo e a rede se abstém, mesmo com outro canal alto
    const z = cabeca(25, 40, 6); z.pontos.dados.fill(-3); z.pontos.dados.fill(3, 0, 10000)
    expect(marcosDaRede(z.s, 1000, 1000, IDS, undefined, { pontos: z.pontos, refs: REFS }).every((x) => x.p === null)).toBe(true)
  })

  it('abstenção: mancha tocando a borda da imagem', () => {
    const { s, pontos } = cabeca(6, 40, 6) // encosta em x = 0
    expect(abstem(marcosDaRede(s, 1000, 1000, IDS, undefined, { pontos, refs: REFS }))).toBe(true)
  })

  it('duas manchas de cabeça do mesmo lado: ambíguo, sem proposta', () => {
    const a = cabeca(25, 20, 6, 9), b = cabeca(25, 70, 6, 10)
    for (let i = 0; i < 10000; i++) if (b.s.logits[10 * 10000 + i] === 8) { a.s.logits[10 * 10000 + i] = 9; a.s.logits[9 * 10000 + i] = 0; a.s.logits[i] = 0 }
    const m = marcosDaRede(a.s, 1000, 1000, IDS, undefined, { pontos: a.pontos, refs: REFS })
    expect(m.every((x) => x.p === null)).toBe(true)
  })

  it('cabecaDaMancha: mancha minúscula não é proposta', () => {
    const { s } = cabeca(25, 40, 1)
    const { classe, prob } = argmax(s)
    expect(cabecaDaMancha(maiorComponente(classe, 100, 100, 9), s, prob, 1000, 1000, -1).ok).toBe(false)
  })

  it('colo-femur: cabecaA/B à direita da imagem e cabecaCA/CB à esquerda; a mancha vai para o conjunto do mesmo lado', () => {
    const { s, pontos } = cabeca(25, 40, 6) // cabeça no lado esquerdo da imagem
    const m = marcosDaRede(s, 1000, 1000, IDS, undefined, { pontos, refs: { A: { x: 750, y: 400 }, C: { x: 250, y: 400 } } })
    expect(m.filter((x) => x.p).map((x) => x.id).sort()).toEqual(['cabecaCA', 'cabecaCB'])
    expect(m.find((x) => x.id === 'cabecaA')!.p).toBeNull()
  })

  it('sem referência de lado, ou com as duas referências no mesmo lado: abstém-se', () => {
    const { s, pontos } = cabeca(25, 40, 6)
    expect(abstem(marcosDaRede(s, 1000, 1000, IDS, undefined, { pontos }))).toBe(true)
    expect(abstem(marcosDaRede(s, 1000, 1000, IDS, undefined, { pontos, refs: { A: { x: 240, y: 400 }, C: { x: 260, y: 400 } } }))).toBe(true)
  })

  it('duas regiões da mesma classe do tamanho de uma cabeça: abstenção; uma região pequena solta não atrapalha', () => {
    const dois = cabecas([{ cx: 25, cy: 20, r: 6, classe: 9 }, { cx: 25, cy: 70, r: 6, classe: 9 }])
    expect(marcosDaRede(dois.s, 1000, 1000, IDS, undefined, { pontos: dois.pontos, refs: REFS }).every((x) => x.p === null)).toBe(true)
    const ruido = cabecas([{ cx: 25, cy: 40, r: 6, classe: 9 }, { cx: 25, cy: 90, r: 2, classe: 9 }])
    expect(marcosDaRede(ruido.s, 1000, 1000, IDS, undefined, { pontos: ruido.pontos, refs: REFS }).filter((x) => x.p).length).toBe(2)
  })

  it('diáfise no colo-femur: diafA/B à direita e diafCA/CB à esquerda; sem referência, abstém-se', () => {
    const s = saida(100, 100, (x, y) => (y > 40 && Math.abs(x - 25) <= 4 ? 12 : y > 40 && Math.abs(x - 75) <= 4 ? 11 : 0))
    const m = marcosDaRede(s, 1000, 1000, ['diafA', 'diafB', 'diafCA', 'diafCB'], undefined, { refs: { DA: { x: 750, y: 600 }, DC: { x: 250, y: 600 } } })
    expect(Math.abs(m.find((x) => x.id === 'diafA')!.p!.x - 755)).toBeLessThan(10)
    expect(Math.abs(m.find((x) => x.id === 'diafCA')!.p!.x - 255)).toBeLessThan(10)
    const sem = marcosDaRede(s, 1000, 1000, ['diafA', 'diafB', 'diafCA', 'diafCB'])
    expect(sem.every((x) => x.p === null)).toBe(true)
  })
})
