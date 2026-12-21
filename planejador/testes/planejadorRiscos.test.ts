import { describe, expect, it, vi } from 'vitest'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { descritoresDeConfigs } from '../../src/planejador/v2/motor/atlasCasos'
import { vistaDaRede } from '../../src/planejador/v2/motor/incidencias'
import { lerRede } from '../../src/planejador/v2/motor/useRede'
import { assinaturaPlano, previaVale, seguirPrevia } from '../../src/planejador/v2/previaPlano'

const desc = descritoresDeConfigs(CFG)
const imagens = [{ url: 'x.png', x: 0, w: 100, h: 80 }]
const deps = () => ({
  alvoDaVista: vi.fn(async () => ({ data: {} as ImageData, k: 0.5 })),
  detectar: vi.fn(async () => ({ ms: 1, marcos: [{ id: 'diafA', p: { x: 10, y: 20 }, confianca: 0.9 }] })),
})
const recorteDe = (v: ReturnType<typeof vistaDaRede>) => ('recorte' in v ? v.recorte : undefined)

describe('rede no aparelho: só na vista AP', () => {
  it.each(['axial', 'ap-axial', 'nao-sei', 'perfil'] as const)('radiografia própria em %s: desligada, com motivo, e a rede não é chamada', async (inc) => {
    const v = vistaDaRede(true, inc, 'colo-femur', desc, 1000, 800)
    expect('motivo' in v && v.motivo).toMatch(/AP/)
    const d = deps()
    expect(await lerRede(d, imagens, recorteDe(v), ['diafA', 'diafB'])).toBeNull()
    expect(d.alvoDaVista).not.toHaveBeenCalled()
    expect(d.detectar).not.toHaveBeenCalled()
  })
  it('radiografia própria em AP isolada: lê a imagem inteira', async () => {
    const v = vistaDaRede(true, 'ap', 'colo-femur', desc, 1000, 800)
    expect(recorteDe(v)).toEqual({ x0: 0, w: 1000, h: 800 })
    const d = deps()
    const r = await lerRede(d, imagens, recorteDe(v), ['diafA'])
    expect(d.detectar).toHaveBeenCalledTimes(1)
    expect(r!.marcos[0].p).toEqual({ x: 20, y: 40 })
  })
  it('caso de exemplo composto (colo do fêmur): só o recorte AP, com o deslocamento somado', async () => {
    const v = vistaDaRede(false, 'nao-sei', 'colo-femur', desc, CFG['colo-femur'].largura, CFG['colo-femur'].altura)
    const ap = desc.filter((d) => d.chave === 'colo-femur' && !d.extra && d.incidencia === 'ap')
    expect(ap).toHaveLength(1)
    expect(recorteDe(v)).toEqual({ x0: ap[0].x0, w: ap[0].w, h: ap[0].h })
    const d = deps()
    const r = await lerRede(d, imagens, recorteDe(v), ['diafA'])
    expect(d.alvoDaVista).toHaveBeenCalledWith(imagens, ap[0].x0, ap[0].w, ap[0].h)
    expect(r!.marcos[0].p!.x).toBe(20 + ap[0].x0)
  })
  it('caso sem vista AP declarada: desligada', () => {
    expect('motivo' in vistaDaRede(false, 'nao-sei', 'chave-que-nao-existe', desc, 10, 10)).toBe(true)
  })
})

describe('prévia do Planejar sozinho vence quando os dados mudam', () => {
  const base = { p: { a: { x: 1, y: 2 }, b: { x: 3, y: 4 } }, mmPx: 0.2, medido: true, opcoes: { ang: 130 }, extra: [{}, false] }
  const s0 = assinaturaPlano(base)
  it.each([
    ['ponto movido', { ...base, p: { ...base.p, a: { x: 1.5, y: 2 } } }],
    ['mm/px', { ...base, mmPx: 0.21 }],
    ['medido', { ...base, medido: false }],
    ['opção', { ...base, opcoes: { ang: 135 } }],
  ])('%s muda a assinatura', (_n, d) => {
    expect(assinaturaPlano(d)).not.toBe(s0)
    expect(previaVale(s0, assinaturaPlano(d))).toBe(false)
  })
  it('a ordem das chaves não muda a assinatura', () => {
    expect(assinaturaPlano({ ...base, p: { b: base.p.b, a: base.p.a } })).toBe(s0)
  })
  it('editar, desfazer e refazer não ressuscitam a prévia vencida', () => {
    const s1 = assinaturaPlano({ ...base, p: { ...base.p, a: { x: 9, y: 9 } } })
    let guardada: string | null = s0
    expect(previaVale(guardada, s0)).toBe(true)
    for (const atual of [s1, s0, s1, s0]) { guardada = seguirPrevia(guardada, atual); expect(previaVale(guardada, atual)).toBe(false) }
    expect(guardada).toBeNull()
  })
})
