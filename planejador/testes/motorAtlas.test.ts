import { describe, expect, it } from 'vitest'
import { equalizar, mascaraUtil, novaCinza, preparar, reduzir, type Cinza } from '../../src/planejador/nucleo/motor/cinza'
import { afimDe, aplicar, inversa } from '../../src/planejador/nucleo/motor/registro'
import { ajusteSemelhanca, detectarPorAtlas, gruposDeMarcos, LIMITES_MOTOR, prepararAtlas, residuosForma, roiDosMarcos } from '../../src/planejador/nucleo/motor/atlas'
import { LIMIAR_ALTA, nivelMotor } from '../../src/planejador/nucleo/motor/contrato'
import { sugerirFerramenta } from '../../src/planejador/nucleo/motor/classificar'
import { descritoresDeConfigs, ferramentasDaChave, marcosDoMotor } from '../../src/planejador/v2/motor/atlasCasos'
import { CONFIGS_FRATURA } from '../../src/planejador/v2/fraturas/Fratura'

/** "Osso" sintético: elipses e uma barra, com textura determinística, desenhado sob uma semelhança. */
function fantoma(w: number, h: number, s: number, ang: number, tx: number, ty: number, espelho = false): { im: Cinza; mapa: (x: number, y: number) => { x: number; y: number } } {
  const im = novaCinza(w, h), c = Math.cos(ang), si = Math.sin(ang), f = espelho ? -1 : 1
  // do alvo para o "mundo" (inversa da semelhança)
  const mundo = (x: number, y: number) => { const dx = (x - tx) / s, dy = (y - ty) / s; return { x: f * (c * dx + si * dy), y: -si * dx + c * dy } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = mundo(x, y)
    let v = 0.15 + 0.03 * Math.sin(p.x * 0.3) * Math.cos(p.y * 0.2)
    if (((p.x + 40) / 30) ** 2 + ((p.y + 30) / 22) ** 2 < 1) v += 0.5
    if (((p.x - 35) / 18) ** 2 + ((p.y - 10) / 40) ** 2 < 1) v += 0.35
    if (Math.abs(p.y - 45) < 6 && p.x > -60 && p.x < 20) v += 0.4
    if (((p.x - 5) / 9) ** 2 + ((p.y + 50) / 9) ** 2 < 1) v += 0.3
    im.d[y * w + x] = Math.min(1, v)
  }
  const mapa = (x: number, y: number) => ({ x: tx + s * (c * f * x - si * y), y: ty + s * (si * f * x + c * y) })
  return { im, mapa }
}
const MUNDO = { a: { x: -40, y: -30 }, b: { x: 35, y: 10 }, c: { x: -20, y: 45 }, d: { x: 5, y: -50 }, e: { x: 53, y: 10 } }

describe('motor por atlas: pré-processo', () => {
  it('reduz pela média e mascara as bordas pretas', () => {
    const im = novaCinza(100, 60)
    for (let y = 10; y < 50; y++) for (let x = 20; x < 80; x++) im.d[y * 100 + x] = 0.3 + 0.4 * ((x + y) % 7) / 7
    const m = mascaraUtil(im)
    expect(m[0]).toBe(0)
    expect(m[30 * 100 + 50]).toBe(1)
    const r = reduzir(im, 50)
    expect(r.w).toBe(50); expect(r.h).toBe(30)
    const eq = equalizar(im, m)
    expect(Math.max(...eq.d)).toBeLessThanOrEqual(1)
    expect(preparar(im).niveis).toHaveLength(4)
  })
})

describe('motor por atlas: geometria', () => {
  it('afim e inversa', () => {
    const A = afimDe({ cx: 100, cy: 50, ls: Math.log(1.3), th: 0.2, asp: 0.05, sh: 0.02, flip: true }, { x: 10, y: 20 })
    const p = { x: 33, y: -7 }, q = aplicar(inversa(A), aplicar(A, p))
    expect(q.x).toBeCloseTo(p.x, 6); expect(q.y).toBeCloseTo(p.y, 6)
    expect(aplicar(A, { x: 10, y: 20 }).x).toBeCloseTo(100, 6)
  })
  it('ajuste de semelhança recupera rotação, escala e espelho', () => {
    const src = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 5 }, { x: 7, y: 9 }]
    const T = (p: { x: number; y: number }) => ({ x: 50 - 2 * p.x, y: 20 + 2 * p.y })
    const dst = src.map(T)
    const f = ajusteSemelhanca(src, dst, [1, 1, 1, 1], true)
    for (const p of src) { expect(f(p).x).toBeCloseTo(T(p).x, 6); expect(f(p).y).toBeCloseTo(T(p).y, 6) }
  })
  it('resíduo de forma acusa o marco fora do lugar', () => {
    const forma = { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, c: { x: 0, y: 100 }, d: { x: 100, y: 100 } }
    const prop = { a: { x: 10, y: 10 }, b: { x: 110, y: 10 }, c: { x: 10, y: 110 }, d: { x: 160, y: 140 } }
    const r = residuosForma(prop, { a: 1, b: 1, c: 1, d: 0.2 }, forma, false)
    expect(r.d).toBeGreaterThan(30)
    expect(r.a).toBeLessThan(r.d)
  })
  it('agrupa marcos próximos (um grupo por quadril)', () => {
    const m = { a: { x: 10, y: 10 }, b: { x: 20, y: 15 }, c: { x: 300, y: 10 }, d: { x: 310, y: 20 } }
    const g = gruposDeMarcos(m, roiDosMarcos(m, 320, 100))
    expect(g).toHaveLength(2)
    expect(g.map((x) => x.ids.sort().join())).toEqual(expect.arrayContaining(['a,b', 'c,d']))
  })
})

describe('motor por atlas: detecção em imagens sintéticas', () => {
  const atlas = fantoma(220, 200, 1.2, 0, 110, 100)
  const marcosAtlas = Object.fromEntries(Object.entries(MUNDO).map(([k, p]) => [k, atlas.mapa(p.x, p.y)]))
  const pa = prepararAtlas('a1', 'teste', atlas.im, marcosAtlas)
  it('acha os marcos numa imagem girada, escalada e deslocada', () => {
    const alvo = fantoma(260, 230, 1.45, 0.17, 140, 120)
    const r = detectarPorAtlas(preparar(alvo.im), [pa], { espelho: 'livre' })
    for (const [k, p] of Object.entries(MUNDO)) {
      const g = alvo.mapa(p.x, p.y), m = r.marcos.find((x) => x.id === k)!
      expect(m.p).not.toBeNull()
      expect(Math.hypot(m.p!.x - g.x, m.p!.y - g.y)).toBeLessThan(8)
    }
  })
  it('acha o lado espelhado', () => {
    const alvo = fantoma(240, 220, 1.2, -0.1, 120, 110, true)
    const r = detectarPorAtlas(preparar(alvo.im), [pa], { espelho: 'livre' })
    const g = alvo.mapa(MUNDO.a.x, MUNDO.a.y), m = r.marcos.find((x) => x.id === 'a')!
    expect(Math.hypot(m.p!.x - g.x, m.p!.y - g.y)).toBeLessThan(10)
    expect(r.avisos?.join(' ')).toMatch(/espelhada/)
  })
  it('com um atlas só (e com a alta desligada) nenhum marco sai como alta', () => {
    const alvo = fantoma(260, 230, 1.45, 0.17, 140, 120)
    const r = detectarPorAtlas(preparar(alvo.im), [pa, { ...pa, id: 'a2' }, { ...pa, id: 'a3' }], { espelho: 'nao' })
    for (const m of r.marcos) expect(m.confianca).toBeLessThan(LIMIAR_ALTA)
    expect(LIMITES_MOTOR.altaLiberada).toBe(false)
  })
  it('imagem sem relação: nada é colocado', () => {
    const ruido = novaCinza(200, 200)
    let x = 7
    for (let i = 0; i < ruido.d.length; i++) { x = (x * 1103515245 + 12345) % 2147483648; ruido.d[i] = (x % 1000) / 1000 }
    const r = detectarPorAtlas(preparar(ruido), [pa], { espelho: 'livre' })
    expect(r.marcos.filter((m) => m.p && m.confianca >= 0.45)).toHaveLength(0)
  })
  it('sugere a ferramenta do atlas mais parecido', () => {
    const outro = fantoma(220, 200, 1, 0, 110, 100)
    const listra = novaCinza(220, 200)
    for (let i = 0; i < listra.d.length; i++) listra.d[i] = ((i % 220) / 22) % 2 < 1 ? 0.2 : 0.8
    const at2 = prepararAtlas('b1', 'listras', listra, { a: { x: 20, y: 20 }, b: { x: 200, y: 180 }, c: { x: 100, y: 100 } })
    const s = sugerirFerramenta(preparar(outro.im), [pa, at2])
    expect(s[0].ferramenta).toBe('teste')
  })
  it('níveis de confiança fixos', () => {
    expect(nivelMotor(0.8)).toBe('alta'); expect(nivelMotor(0.5)).toBe('moderada'); expect(nivelMotor(0.2)).toBe('baixa')
  })
})

describe('atlas dos casos do app', () => {
  const d = descritoresDeConfigs(CONFIGS_FRATURA)
  it.each(['tornozelo', 'transtrocanterica', 'transtrocanterica:esquerda'])('mantém os atlas de %s disponíveis para AP/PA', (chave) => {
    const atlas = d.filter((x) => x.chave === chave)
    expect(atlas.length).toBeGreaterThan(0)
    expect(atlas.every((x) => x.incidencia === 'ap')).toBe(true)
  })
  it('só deixa sem incidência única os atlas com vistas combinadas na mesma imagem', () => {
    expect(d.filter((x) => !x.extra && !x.incidencia).map((x) => x.id).sort()).toEqual(['cotovelo', 'cotovelo:monteggia', 'metacarpo'])
  })
  it.each([['pe:perfil', 'perfil'], ['escafoide', 'ap'], ['umero-proximal:placa-pos', 'obliqua'], ['pe-trauma:quinto', 'obliqua']])('preserva a incidência de %s', (chave, vista) => {
    expect(d.find((x) => x.chave === chave)?.incidencia).toBe(vista)
  })
  it('cada caso com imagem vira atlas, sem calibração, traço nem implante', () => {
    expect(d.length).toBeGreaterThan(20)
    for (const x of d) for (const k of Object.keys(x.marcos)) expect(k).not.toMatch(/^(calA|calB|traco)/)
    expect(marcosDoMotor(CONFIGS_FRATURA.transtrocanterica)).not.toContain('ponta')
  })
  it('a transtrocantérica tem pelo menos 3 atlas e é bilateral', () => {
    const tt = d.filter((x) => x.ferramenta === 'transtrocanterica')
    expect(tt.length).toBeGreaterThanOrEqual(3)
    expect(tt.every((x) => x.simetrico)).toBe(true)
    expect(ferramentasDaChave(d, 'transtrocanterica')).toEqual(['transtrocanterica'])
  })
  it('pé em perfil, plano e cavo são a mesma ferramenta; rádio distal tem uma por vista', () => {
    expect(new Set(d.filter((x) => ['pe:perfil', 'pe:plano', 'pe:cavo'].includes(x.chave)).map((x) => x.ferramenta)).size).toBe(1)
    expect(ferramentasDaChave(d, 'radio-distal').length).toBe(2)
  })
})
