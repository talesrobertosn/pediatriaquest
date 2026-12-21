import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { deRGBA } from '../../src/planejador/nucleo/motor/cinza'
import { LIMIAR_MEDIA } from '../../src/planejador/nucleo/motor/contrato'
import { desempacotar, fundirPunho, medirPunho, validarPunho } from '../../src/planejador/nucleo/motor/punho'
import { PUNHO_PA, PUNHO_PERFIL } from '../../src/planejador/nucleo/motor/punhoModelos'
import { idsPorVistaPunho, medirVistasPunho, type VistaPunho } from '../../src/planejador/nucleo/motor/vistasPunho'
import { CONFIGS_FRATURA } from '../../src/planejador/v2/fraturas/Fratura'
import { descritoresDeConfigs } from '../../src/planejador/v2/motor/atlasCasos'
import { alvoDaVista } from '../../src/planejador/v2/motor/cliente'

const ponto = (id: string, x = 10, y = 15, confianca = 0.7) => ({ id, p: { x, y }, confianca })
const leitura = async ({ vista }: VistaPunho) => ({
  k: vista === 'PA' ? 0.5 : 0.25, ms: 2,
  marcos: [ponto(vista === 'PA' ? 'estiloide' : 'bordaVolar')], avisos: ['Confira a marcação.'],
})

describe('Rádio distal com PA e perfil', () => {
  it('o denominador de cada vista coincide com o atlas real, sem degrau, régua nem placa', () => {
    const atlas = descritoresDeConfigs(CONFIGS_FRATURA)
    for (const [f, vista] of [['radio-distal#1', 'PA'], ['radio-distal#2', 'perfil']] as const) {
      const ids = atlas.filter(a => a.ferramenta === f).flatMap(a => Object.keys(a.marcos))
      expect(new Set(ids)).toEqual(new Set(idsPorVistaPunho[vista]))
      expect(idsPorVistaPunho[vista]).toHaveLength(vista === 'PA' ? 5 : 8)
    }
  })

  it('não perde a coluna ímpar e desfaz as duas reduções antes de somar a origem', async () => {
    const ler = vi.fn(leitura)
    const r = await medirVistasPunho('ap-perfil', 1201, 960, ler)
    expect(ler.mock.calls.map(([v]) => v)).toEqual([
      { vista: 'PA', f: 'radio-distal#1', x0: 0, w: 601, h: 960 },
      { vista: 'perfil', f: 'radio-distal#2', x0: 601, w: 600, h: 960 },
    ])
    expect(r.marcos.map(m => m.p)).toEqual([{ x: 20, y: 30 }, { x: 641, y: 60 }])
    expect(r.vistas.flatMap(v => v.marcos)).toEqual(r.marcos)
    expect(r.ms).toBe(4)
    expect(r.avisos).toEqual(['Confira a marcação.'])
  })

  it('perfil à esquerda e divisor ajustado preservam a ordem clínica, sem espelhar os pontos', async () => {
    const ler = vi.fn(leitura)
    const r = await medirVistasPunho('ap-perfil', 1000, 900, ler, 377.3, true)
    expect(ler.mock.calls.map(([v]) => [v.vista, v.x0, v.w])).toEqual([['PA', 377, 623], ['perfil', 0, 377]])
    expect(r.marcos.map(m => m.p?.x)).toEqual([397, 40])
  })

  it.each(['ap', 'perfil'] as const)('uma vista %s usa a largura toda, mesmo se havia ajuste anterior', async incidencia => {
    const ler = vi.fn(leitura)
    const r = await medirVistasPunho(incidencia, 921, 900, ler, 321, true)
    expect(ler).toHaveBeenCalledTimes(1)
    expect(ler.mock.calls[0][0]).toMatchObject({ x0: 0, w: 921, h: 900 })
    expect(r.marcos.map(m => m.p?.x)).toEqual([incidencia === 'ap' ? 20 : 40])
  })

  it.each(['PA', 'perfil'])('a falha do worker na vista %s preserva a outra vista', async falha => {
    const r = await medirVistasPunho('ap-perfil', 1200, 800, async v => {
      if (v.vista === falha) throw new Error('worker indisponível')
      return leitura(v)
    })
    expect(r.vistas.filter(v => v.falhou).map(v => v.vista)).toEqual([falha])
    expect(r.avisos.join(' ')).toMatch(falha === 'PA' ? /PA: não consegui/ : /Perfil: não consegui/)
    expect(r.marcos.map(m => m.p?.x)).toEqual([falha === 'PA' ? 640 : 20])
  })

  it('a troca de arquivo interrompe a sequência sem chamar o segundo motor', async () => {
    const abortado = new DOMException('Imagem substituída', 'AbortError')
    const ler = vi.fn(async () => { throw abortado })
    await expect(medirVistasPunho('ap-perfil', 600, 800, ler)).rejects.toBe(abortado)
    expect(ler).toHaveBeenCalledTimes(1)
  })

  it('recusa pontos cruzados, fora do recorte ou inválidos e retém a melhor duplicata sem alterar a entrada', async () => {
    const a = ponto('eixoA', 11, 12, 0.55)
    const r = await medirVistasPunho('ap-perfil', 1000, 800, async v => ({ k: 0.5, ms: 1, marcos: v.vista === 'PA'
      ? [ponto('estiloide', 250), ponto('cantoUlnar', 1, 400), ponto('bordaVolar'), a, ponto('eixoA', 22),
          ponto('eixoA', 12, -1, 0.9), ponto('eixoB', NaN), ponto('cabecaUlna', 5, 4, Infinity), ponto('degA')]
      : [ponto('eixoA'), ponto('bordaVolar', 2, 5, LIMIAR_MEDIA - 0.01)] }))
    expect(r.vistas.map(v => v.falhou)).toEqual([false, true])
    expect(r.vistas[0].marcos.filter(m => m.p)).toEqual([ponto('eixoA', 44, 30)])
    expect(r.vistas[1].marcos.map(m => m.id)).toEqual(['bordaVolar'])
    expect(a.p).toEqual({ x: 11, y: 12 })
  })

  it('não envia corte vazio ao worker e não mistura escalas inválidas', async () => {
    const ler = vi.fn(leitura)
    await expect(medirVistasPunho('ap-perfil', 600, 800, ler, 600)).rejects.toThrow(/divisão/)
    expect(ler).not.toHaveBeenCalled()
    const r = await medirVistasPunho('ap-perfil', 600, 800, async v => ({ ...await leitura(v), k: v.vista === 'PA' ? 0 : 1 }))
    expect(r.vistas.map(v => v.falhou)).toEqual([true, false])
  })

  it('o recorte do app e o motor de punho recebem os mesmos pixels no arquivo composto e em cada vista isolada', { timeout: 120_000 }, async () => {
    const cv = createRequire(resolve(__dirname, '../../package.json'))('@napi-rs/canvas')
    const pa = await cv.loadImage(resolve(__dirname, '../public/casos/punho-ap.jpg'))
    const pf = await cv.loadImage(resolve(__dirname, '../public/casos/punho-perfil.jpg'))
    const h = Math.max(pa.height, pf.height)
    // A montagem e as vistas separadas existem somente em memória. Sem nova imagem no git.
    function montar(incluirPA: boolean, incluirPerfil: boolean) {
      const w = (incluirPA ? pa.width : 0) + (incluirPerfil ? pf.width : 0)
      const tela = cv.createCanvas(w, h)
      const g = tela.getContext('2d')
      g.fillStyle = '#000'
      g.fillRect(0, 0, w, h)
      if (incluirPA) g.drawImage(pa, 0, 0)
      if (incluirPerfil) g.drawImage(pf, incluirPA ? pa.width : 0, 0)
      return { url: tela.toDataURL('image/png'), x: 0, w, h }
    }
    vi.stubGlobal('document', { createElement: () => cv.createCanvas(1, 1) })
    vi.stubGlobal('Image', cv.Image)
    try {
      const dupla = montar(true, true)
      const originais = { PA: montar(true, false), perfil: montar(false, true) }
      const pixels = new Map<string, Buffer>()
      async function executar(incidencia: 'ap' | 'perfil' | 'ap-perfil') {
        const im = incidencia === 'ap-perfil' ? dupla : incidencia === 'ap' ? originais.PA : originais.perfil
        return medirVistasPunho(incidencia, im.w, h, async ({ x0, w, vista }) => {
          const { data, k } = await alvoDaVista([im], x0, w, h)
          pixels.set(incidencia + vista, Buffer.from(data.data))
          const { md, lr, limiares } = desempacotar(vista === 'PA' ? PUNHO_PA : PUNHO_PERFIL)
          const r = medirPunho(deRGBA(data.data, data.width, data.height), md, lr, limiares)
          const pontos = validarPunho(r?.marcos ?? [], vista, data.width, data.height)
          return { k, ms: 0, marcos: fundirPunho(pontos, pontos) }
        }, pa.width)
      }
      const a = await executar('ap'), b = await executar('perfil'), ab = await executar('ap-perfil')
      expect(pixels.size).toBe(4)
      expect(pixels.get('apPA')!.equals(pixels.get('ap-perfilPA')!)).toBe(true)
      expect(pixels.get('perfilperfil')!.equals(pixels.get('ap-perfilperfil')!)).toBe(true)
      expect(b.marcos.some(m => m.id === 'bordaVolar' && m.p && m.confianca >= LIMIAR_MEDIA)).toBe(true)
      expect(ab.marcos).toEqual([...a.marcos, ...b.marcos.map(m => ({ ...m, p: m.p && { x: m.p.x + pa.width, y: m.p.y } }))])
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
