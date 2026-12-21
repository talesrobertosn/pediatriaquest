/**
 * Confirmação local do motor por atlas (PC, 14/12/2026): um ponto só é colocado (confiança ≥ 0,45) se a janela do
 * próprio ponto confirmar, e só se pelo menos 2 pontos da leitura confirmarem. Regressão nos casos reais do app
 * com o gabarito manual da avaliação (C:\OrtoQuestoes\avaliacao-medir-sozinho, fora do git): radiografia de outra
 * região não recebe ponto nenhum; a do punho infantil mantém os 3 pontos certos.
 */
import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { deRGBA, novaCinza, preparar } from '../../src/planejador/nucleo/motor/cinza'
import { casarLocal, type Afim } from '../../src/planejador/nucleo/motor/registro'
import { detectarPorAtlas, janelaConfirma, LIMITES_MOTOR, prepararAtlas, type AtlasPronto } from '../../src/planejador/nucleo/motor/atlas'
import { LIMIAR_MEDIA } from '../../src/planejador/nucleo/motor/contrato'
import { descritoresDeConfigs, type AtlasDescritor } from '../../src/planejador/v2/motor/atlasCasos'
import { CONFIGS_FRATURA } from '../../src/planejador/v2/fraturas/Fratura'

const req = createRequire(resolve(__dirname, '../../package.json'))
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const cv: any = req('@napi-rs/canvas')
const CASOS = resolve(__dirname, '../public/casos')

async function cinza(arquivo: string, w0?: number, h0?: number) {
  const im = await cv.loadImage(readFileSync(arquivo))
  const w = w0 ?? im.width, h = h0 ?? im.height, k = Math.min(1, 1024 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k)
  const c = cv.createCanvas(W, H), g = c.getContext('2d')
  g.drawImage(im, 0, 0, W, H)
  return { cinza: deRGBA(g.getImageData(0, 0, W, H).data, W, H), k }
}
const todos = descritoresDeConfigs(CONFIGS_FRATURA)
async function atlasDe(ferramenta: string): Promise<AtlasPronto[]> {
  return Promise.all(todos.filter((d) => d.ferramenta === ferramenta).map(async (d: AtlasDescritor) => {
    const { cinza: c, k } = await cinza(resolve(__dirname, '../public', d.url.replace(/^.*?planejamento-cirurgico\//, '').replace(/^\//, '')), d.w, d.h)
    return prepararAtlas(d.id, d.ferramenta, c, Object.fromEntries(Object.entries(d.marcos).map(([i, p]) => [i, { x: p.x * k, y: p.y * k }])))
  }))
}
/** como o app: a radiografia inteira do usuário, até 1024 px, com todos os atlas da ferramenta */
async function medir(ferramenta: string, arquivo: string) {
  const at = await atlasDe(ferramenta)
  const { cinza: c, k } = await cinza(resolve(CASOS, arquivo))
  const r = detectarPorAtlas(preparar(c), at, { espelho: 'livre' })
  return { r, k, colocados: r.marcos.filter((m) => m.p && m.confianca >= LIMIAR_MEDIA) }
}

describe('confirmação local: regras', () => {
  it('a janela confirma só com pico alto, destacado e fora da borda', () => {
    expect(janelaConfirma(0.8, 0.1, false)).toBe(true)
    expect(janelaConfirma(0.69, 0.1, false)).toBe(false)
    expect(janelaConfirma(0.8, 0.05, false)).toBe(false)
    expect(janelaConfirma(0.8, 0.1, true)).toBe(false)
    expect(janelaConfirma(1.4, 0.3, false)).toBe(false) // correlação acima de 1 é erro numérico
    expect(janelaConfirma(0.9, 0.2, false, true)).toBe(false)
    expect(LIMITES_MOTOR.tetoSemConfirmacao).toBeLessThan(LIMIAR_MEDIA)
    expect(LIMITES_MOTOR.confirmadosMinimos).toBeGreaterThanOrEqual(2)
  })
  it('a correlação local fica entre −1 e 1 mesmo com a janela cortada pela borda', () => {
    const im = novaCinza(120, 120)
    let s = 11
    for (let i = 0; i < im.d.length; i++) { s = (s * 1103515245 + 12345) % 2147483648; im.d[i] = 0.2 + 0.6 * ((s >> 8) % 1000) / 1000 }
    const p = preparar(im)
    const I: Afim = { a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0 }
    for (const q of [{ x: 2, y: 60 }, { x: 60, y: 1 }, { x: 118, y: 118 }, { x: 60, y: 60 }]) {
      const c = casarLocal(p, p, I, q, 8, 8)
      if (c) expect(c.pico).toBeLessThanOrEqual(1.000001)
    }
  })
})

describe('confirmação local: casos reais do app (regressão)', () => {
  it('radiografia de outra região não recebe ponto (rádio PA no punho era 4 errados; agora 0)', { timeout: 120_000 }, async () => {
    for (const [f, arq] of [['radio-distal#1', 'pe-ap.jpg'], ['radio-distal#1', 'tornozelo-weber-b-direito-ap.jpg'], ['radio-distal#2', 'joelho-perfil.jpg'],
      ['pe', 'tornozelo-weber-b-direito-ap.jpg'], ['tornozelo', 'punho-ap.jpg'], ['cora', 'femur-diafise-esquerdo-ap.jpg']] as const) {
      const { colocados } = await medir(f, arq)
      expect(colocados, `${f} em ${arq}`).toHaveLength(0)
    }
  })
  it('PA do punho de adulto: o atlas encaixa no 3º metacarpo e nada é colocado (antes, 4 pontos errados)', { timeout: 60_000 }, async () => {
    const { colocados, r } = await medir('radio-distal#1', 'punho-ap.jpg')
    expect(colocados).toHaveLength(0)
    expect(r.avisos?.join(' ')).toMatch(/marque/)
  })
  it('punho infantil: os pontos confirmados ficam a menos de 15% da largura do rádio do gabarito manual', { timeout: 60_000 }, async () => {
    const { colocados, k } = await medir('radio-distal#1', 'punho-crianca-7-anos.jpg')
    const gab: Record<string, [number, number]> = { estiloide: [283, 332], cantoUlnar: [166, 367], cabecaUlna: [115, 352] }
    const ref = Math.hypot(283 - 166, 332 - 367)
    expect(colocados.length).toBeGreaterThanOrEqual(2)
    for (const m of colocados) {
      const g = gab[m.id]
      expect(g, `${m.id} colocado sem gabarito`).toBeTruthy()
      expect(Math.hypot(m.p!.x / k - g[0], m.p!.y / k - g[1])).toBeLessThan(0.15 * ref)
    }
  })
})

describe('ponto sobre linha: encaixe só na perpendicular', () => {
  it('o deslocamento do casamento local fica na direção normal à linha', () => {
    const im = novaCinza(120, 120)
    // diáfise vertical (faixa clara) com textura: a janela pode deslizar ao longo dela, mas só a normal é buscada
    for (let y = 0; y < 120; y++) for (let x = 0; x < 120; x++) im.d[y * 120 + x] = (Math.abs(x - 62) < 10 ? 0.7 : 0.2) + 0.05 * Math.sin(y * 0.7)
    const p = preparar(im)
    const I: Afim = { a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0 }
    const c = casarLocal(p, p, { ...I, tx: 4 }, { x: 58, y: 60 }, 8, 8, { x: 1, y: 0 })
    expect(c).not.toBeNull()
    expect(c!.p.y).toBeCloseTo(60, 0)
  })
})
