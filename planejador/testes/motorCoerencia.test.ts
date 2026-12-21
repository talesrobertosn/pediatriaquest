import { describe, expect, it, vi } from 'vitest'
import { preparar, novaCinza, type Preparada } from '../../src/planejador/nucleo/motor/cinza'
const evidencias = vi.hoisted(() => ({ deslocamentos: new WeakMap<object, number>() }))
vi.mock('../../src/planejador/nucleo/motor/registro', async (original) => {
  const real = await original<typeof import('../../src/planejador/nucleo/motor/registro')>()
  const A = { a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0 }
  const reg = () => ({ A, escore: 0.8, p: { cx: 0, cy: 0, ls: 0, th: 0, asp: 0, sh: 0, flip: false } })
  return { ...real, registrar: reg, registrarRegiao: reg,
    // Dois detectores locais podem confirmar bordas diferentes. O pico real permanece naquele lugar
    // mesmo que a agregação procure uma janela centrada na média entre eles.
    casarLocal: (atlas: Preparada, _alvo: Preparada, _A: unknown, q: { x: number; y: number }) => ({
      p: { x: q.x + (evidencias.deslocamentos.get(atlas) ?? 0), y: q.y }, pico: 0.95, distintivo: 0.2, borda: false, deslocamento: 0,
    }),
  }
})
import { detectarPorAtlas, prepararAtlas } from '../../src/planejador/nucleo/motor/atlas'

function atlas(delta: number, id: string) {
  const a = prepararAtlas(id, 'teste', novaCinza(160, 160), { ponta: { x: 50, y: 50 }, centro: { x: 100, y: 100 } })
  evidencias.deslocamentos.set(a.prep, delta)
  return a
}
describe('confirmação pertence à coordenada devolvida', () => {
  it('não aceita o meio entre duas bordas confirmadas mas discordantes', () => {
    const r = detectarPorAtlas(preparar(novaCinza(160, 160)), [atlas(-4, 'esquerda'), atlas(4, 'direita')])
    expect(r.marcos.map(m => m.p)).toEqual([{ x: 50, y: 50 }, { x: 100, y: 100 }])
    expect(r.marcos.every(m => m.confianca < 0.45)).toBe(true)
    expect(Object.values(r.diag).every(d => d.pico === 0)).toBe(true)
    expect(r.avisos.join(' ')).toMatch(/não se confirmou/)
  })
  it('mantém os pontos quando as janelas confirmam a própria coordenada final', () => {
    const r = detectarPorAtlas(preparar(novaCinza(160, 160)), [atlas(0, 'a'), atlas(0, 'b')])
    expect(r.marcos.every(m => m.confianca >= 0.45)).toBe(true)
    expect(Object.values(r.diag).every(d => d.pico === 0.95)).toBe(true)
  })
})
