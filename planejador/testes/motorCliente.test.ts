import { afterEach, describe, expect, it, vi } from 'vitest'

class Trabalhador {
  static instancias: Trabalhador[] = []
  static falharCriacao = false
  falharEnvio = false
  mensagens: { id: number }[] = []
  onmessage?: (e: { data: unknown }) => void
  onerror?: (e: { message: string }) => void
  onmessageerror?: () => void
  terminate = vi.fn()
  constructor() {
    if (Trabalhador.falharCriacao) throw new Error('Worker indisponível')
    Trabalhador.instancias.push(this)
  }
  postMessage(q: { id: number }) {
    if (this.falharEnvio) throw new Error('Falha ao transferir imagem')
    this.mensagens.push(q)
  }
  responder(resultado: unknown) { this.onmessage?.({ data: { id: this.mensagens.at(-1)!.id, ok: true, resultado } }) }
}
const sugestao = (atlas: string) => ({ atlas, ferramenta: 'teste', escore: 1, confianca: 1 })
const alvo = () => ({ data: { width: 1, height: 1, data: new Uint8ClampedArray(4) } as ImageData, k: 1, x0: 0 })
async function cliente() {
  vi.resetModules(); Trabalhador.instancias = []; Trabalhador.falharCriacao = false
  vi.stubGlobal('Worker', Trabalhador)
  return import('../../src/planejador/v2/motor/cliente')
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('cliente do motor e recuperação de falhas', () => {
  it('rejeita falha de criação e permite tentar novamente', async () => {
    const c = await cliente(); Trabalhador.falharCriacao = true
    await expect(c.sugerir(alvo(), [])).rejects.toThrow('Worker indisponível')
    Trabalhador.falharCriacao = false
    const p = c.sugerir(alvo(), []); Trabalhador.instancias[0].responder([])
    await expect(p).resolves.toEqual([])
  })
  it('um envio inválido não impede as demais respostas', async () => {
    const c = await cliente(), primeiro = c.sugerir(alvo(), [])
    const w = Trabalhador.instancias[0]; w.falharEnvio = true
    await expect(c.sugerir(alvo(), [])).rejects.toThrow('Falha ao transferir imagem')
    w.falharEnvio = false; w.responder([sugestao('primeiro')])
    await expect(primeiro).resolves.toEqual([sugestao('primeiro')])
    const terceiro = c.sugerir(alvo(), []); w.responder([sugestao('terceiro')])
    await expect(terceiro).resolves.toEqual([sugestao('terceiro')])
  })
  it('falha de decodificação encerra pendências e recria worker na próxima tentativa', async () => {
    const c = await cliente(), a = c.sugerir(alvo(), []), b = c.sugerir(alvo(), [])
    const pa = expect(a).rejects.toThrow('resposta do motor'), pb = expect(b).rejects.toThrow('resposta do motor')
    const w = Trabalhador.instancias[0]; w.onmessageerror?.()
    await Promise.all([pa, pb]); expect(w.terminate).toHaveBeenCalledOnce()
    const nova = c.sugerir(alvo(), []); expect(Trabalhador.instancias).toHaveLength(2)
    w.onerror?.({ message: 'erro atrasado do worker antigo' })
    expect(Trabalhador.instancias[1].terminate).not.toHaveBeenCalled()
    Trabalhador.instancias[1].responder([]); await expect(nova).resolves.toEqual([])
  })
})

describe('atlas de uma imagem composta', () => {
  const resultado = { ms: 1, marcos: [{ id: 'eixoA', p: { x: 0, y: 0 }, confianca: 1 }], porAtlas: [], diag: {}, escoreGlobal: 1 }
  it('encerra uma PA sem resposta e aceita a vista seguinte sem reaproveitar o worker travado', async () => {
    vi.useFakeTimers()
    const c = await cliente()
    const pa = expect(c.medir(alvo(), [], 'livre')).rejects.toThrow('demorou demais')
    const antigo = Trabalhador.instancias[0]
    vi.advanceTimersByTime(30_000)
    await pa
    expect(antigo.terminate).toHaveBeenCalledOnce()
    const perfil = c.medir(alvo(), [], 'livre')
    antigo.onmessage?.({ data: null })
    Trabalhador.instancias[1].responder(resultado)
    await expect(perfil).resolves.toEqual(resultado)
    expect(vi.getTimerCount()).toBe(0)
  })
  it('cancelar uma leitura mantém outras pendentes e ignora a resposta tardia', async () => {
    const c = await cliente(), a = new AbortController()
    const pa = expect(c.medir(alvo(), [], 'livre', a.signal)).rejects.toMatchObject({ name: 'AbortError' })
    const perfil = c.medir(alvo(), [], 'livre')
    const w = Trabalhador.instancias[0]
    a.abort()
    await pa
    w.onmessage?.({ data: { id: w.mensagens[0].id, ok: true, resultado: {} } })
    expect(w.terminate).not.toHaveBeenCalled()
    w.responder(resultado)
    await expect(perfil).resolves.toEqual(resultado)
  })
  it('não aceita mensagem sem identificação nem fica esperando indefinidamente', async () => {
    const c = await cliente()
    const p = c.medir(alvo(), [], 'livre')
    Trabalhador.instancias[0].onmessage?.({ data: null })
    await expect(p).rejects.toThrow('Resposta inválida')
    expect(Trabalhador.instancias[0].terminate).toHaveBeenCalledOnce()
  })
  it('aceita o máximo de conjunto vazio apenas se não houver candidato nem ponto sugerido', async () => {
    const c = await cliente()
    for (const escoreGlobal of [-1, -Infinity]) {
      const vazio = { ...resultado, escoreGlobal, marcos: [{ id: 'eixoA', p: null, confianca: 0 }] }
      const p = c.medir(alvo(), [], 'livre')
      Trabalhador.instancias[0].responder(vazio)
      await expect(p).resolves.toEqual(vazio)
    }
  })
  it.each([null, {}, { ...resultado, escoreGlobal: -Infinity }, { ...resultado, ms: NaN }, { ...resultado, avisos: 1 }, { ...resultado, marcos: [null] },
    { ...resultado, marcos: [...resultado.marcos, ...resultado.marcos] },
    { ...resultado, marcos: [{ id: 'a', p: { x: NaN, y: 0 }, confianca: 1 }] },
  ])('rejeita o resultado inválido %j sem bloquear o perfil', async r => {
    const c = await cliente()
    const pa = c.medir(alvo(), [], 'livre')
    Trabalhador.instancias[0].responder(r)
    await expect(pa).rejects.toThrow('Resposta inválida')
    const perfil = c.medir(alvo(), [], 'livre')
    Trabalhador.instancias[0].responder(resultado)
    await expect(perfil).resolves.toEqual(resultado)
  })
})

describe('aquisição da vista com o tamanho original e o exibido diferentes', () => {
  function tela(travar = false) {
    const drawImage = vi.fn()
    const g = { drawImage, fillRect: vi.fn(), getImageData: (_x: number, _y: number, width: number, height: number) => ({ width, height }) }
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => g }) })
    const remover = vi.fn()
    vi.stubGlobal('Image', class {
      naturalWidth = 8192
      naturalHeight = 3072
      onload?: () => void
      removeAttribute = remover
      set src(_url: string) { if (!travar) this.onload?.() }
    })
    return { drawImage, remover }
  }
  const imagens = [{ url: 'composta', x: 0, w: 4096, h: 1536 }]
  it('PA e perfil usam a metade correta da imagem natural, com uma única escala e sem esticar', async () => {
    const c = await cliente(), { drawImage } = tela()
    for (const x0 of [0, 2048]) {
      const vista = await c.alvoDaVista(imagens, x0, 2048, 1536)
      expect(vista).toEqual({ data: { width: 1024, height: 768 }, k: 0.5, x0 })
      expect(drawImage).toHaveBeenLastCalledWith(expect.anything(), 2 * x0, 0, 4096, 3072, 0, 0, 1024, 768)
      expect(512 / vista.k + vista.x0).toBe(x0 + 1024)
    }
    expect(drawImage).toHaveBeenCalledTimes(2)
  })
  it('vista isolada e arquivo posicionado à direita usam toda a fonte', async () => {
    const c = await cliente(), { drawImage } = tela()
    for (const x of [0, 800]) {
      const vista = await c.alvoDaVista([{ ...imagens[0], x, w: 800, h: 300 }], x, 800, 300)
      expect(vista.k).toBe(1)
      expect(drawImage).toHaveBeenLastCalledWith(expect.anything(), 0, 0, 8192, 3072, 0, 0, 800, 300)
    }
  })
  it('cancela carregamento parado e recusa recortes vazios', async () => {
    vi.useFakeTimers()
    const c = await cliente(), { remover } = tela(true), a = new AbortController()
    const p = c.alvoDaVista(imagens, 0, 800, 300, a.signal)
    a.abort()
    await expect(p).rejects.toMatchObject({ name: 'AbortError' })
    expect(remover).toHaveBeenCalledWith('src')
    await expect(c.alvoDaVista(imagens, 4100, 2, 3)).rejects.toThrow('imagem')
    const lento = expect(c.alvoDaVista(imagens, 0, 800, 300)).rejects.toThrow('demorou')
    vi.advanceTimersByTime(30_000)
    await lento
    expect(vi.getTimerCount()).toBe(0)
  })
})
