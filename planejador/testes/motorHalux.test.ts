/**
 * Motor do hálux (nucleo/motor/halux.ts): eixos do 1º e do 2º metatarso e da falange proximal pelas corticais, sem
 * casos modelo. Confere nos dois casos de pé AP do app (pe-ap.jpg e o antepé com hálux valgo) e numa imagem espelhada
 * (pé esquerdo): os eixos sugeridos com confiança precisam dar o IMA e o HVA conferidos por zoom
 * (docs/planejador/referencias/pe.json).
 */
import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { deRGBA, type Cinza } from '../../src/planejador/nucleo/motor/cinza'
import { detectarHalux } from '../../src/planejador/nucleo/motor/halux'
import { LIMIAR_MEDIA } from '../../src/planejador/nucleo/motor/contrato'

const req = createRequire(resolve(__dirname, '../../package.json'))
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const cv: any = req('@napi-rs/canvas')
const RAIZ = resolve(__dirname, '../..')

async function abrir(arq: string, espelhar = false): Promise<Cinza> {
  const im = await cv.loadImage(resolve(RAIZ, 'planejador/public/casos', arq))
  const c = cv.createCanvas(im.width, im.height), g = c.getContext('2d')
  if (espelhar) { g.translate(im.width, 0); g.scale(-1, 1) }
  g.drawImage(im, 0, 0)
  return deRGBA(g.getImageData(0, 0, im.width, im.height).data, im.width, im.height)
}
type P = { x: number; y: number }
const ang = (a: P, b: P) => (Math.atan2(b.x - a.x, -(b.y - a.y)) * 180) / Math.PI
function angulos(im: Cinza) {
  const r = detectarHalux(im)
  const m = Object.fromEntries(r.marcos.filter((q) => q.p && q.confianca >= LIMIAR_MEDIA).map((q) => [q.id, q.p!]))
  const lado = m.m1A && m.m2A && m.m1A.x + m.m1B.x > m.m2A.x + m.m2B.x ? -1 : 1
  return {
    m, r,
    ima: m.m1A && m.m2A ? lado * (ang(m.m2A, m.m2B) - ang(m.m1A, m.m1B)) : null,
    hva: m.m1A && m.f1A ? lado * (ang(m.f1A, m.f1B) - ang(m.m1A, m.m1B)) : null,
  }
}

describe('motor do hálux', () => {
  it('pé AP do app: IMA e HVA pelas corticais', async () => {
    const a = angulos(await abrir('pe-ap.jpg'))
    expect(a.ima).not.toBeNull()
    expect(a.hva).not.toBeNull()
    expect(Math.abs(a.ima! - 7.1)).toBeLessThan(3)
    expect(Math.abs(a.hva! - 2.4)).toBeLessThan(4)
  }, 30_000)

  it('pé espelhado (hálux à direita da imagem): acha o lado e dá os mesmos ângulos', async () => {
    const a = angulos(await abrir('pe-ap.jpg', true))
    expect(a.ima).not.toBeNull()
    expect(Math.abs(a.ima! - 7.1)).toBeLessThan(3)
  }, 30_000)

  it('antepé com hálux valgo (caso do app): o IMA de um metatarso largo e aberto', async () => {
    const a = angulos(await abrir('pe-halux-valgo-ap.jpg'))
    expect(a.ima).not.toBeNull()
    expect(Math.abs(a.ima! - 15.3)).toBeLessThan(3)
    // a falange curta e sobreposta: o motor não sugere (abstém) em vez de errar
    expect(a.m.f1A).toBeUndefined()
  }, 30_000)

  it('imagem sem pé (ruído plano): não sugere ponto', () => {
    const w = 300, h = 400, d = new Float32Array(w * h)
    for (let i = 0; i < d.length; i++) d[i] = 0.5 + 0.02 * Math.sin(i * 12.9898)
    const r = detectarHalux({ w, h, d })
    expect(r.marcos.filter((q) => q.p && q.confianca >= LIMIAR_MEDIA)).toHaveLength(0)
  })
})
