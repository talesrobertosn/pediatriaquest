import { afterEach, describe, expect, it, vi } from 'vitest'

/** Worker falso: registra pedidos e deixa o teste responder, falhar na criação ou no envio. */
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
  responder(extra: Record<string, unknown> = {}) {
    this.onmessage?.({ data: { id: this.mensagens.at(-1)!.id, ok: true, logits: new Float32Array(1), dims: [1, 1, 1, 1], ...extra } })
  }
}
const img = () => ({ width: 1, height: 1, data: new Uint8ClampedArray(4) }) as ImageData
async function cliente() {
  vi.resetModules(); Trabalhador.instancias = []; Trabalhador.falharCriacao = false
  vi.stubGlobal('Worker', Trabalhador)
  return import('../../src/planejador/v2/motor/rede')
}
afterEach(() => vi.unstubAllGlobals())

describe('cliente da rede no aparelho: recuperação de falhas', () => {
  it('falha síncrona ao criar o Worker vira promessa rejeitada e a próxima tentativa funciona', async () => {
    const c = await cliente(); Trabalhador.falharCriacao = true
    await expect(c.pedirRede(img())).rejects.toThrow('Worker indisponível')
    Trabalhador.falharCriacao = false
    const p = c.pedirRede(img()); Trabalhador.instancias[0].responder()
    await expect(p).resolves.toMatchObject({ ok: true })
  })

  it('falha síncrona no postMessage rejeita só aquele pedido', async () => {
    const c = await cliente(), primeiro = c.pedirRede(img())
    const w = Trabalhador.instancias[0]; w.falharEnvio = true
    await expect(c.pedirRede(img())).rejects.toThrow('Falha ao transferir imagem')
    w.falharEnvio = false; w.responder({ ms: 7 })
    await expect(primeiro).resolves.toMatchObject({ ms: 7 })
  })

  it('onmessageerror encerra as pendências; evento tardio do worker encerrado é ignorado', async () => {
    const c = await cliente(), a = c.pedirRede(img()), b = c.pedirRede(img())
    const pa = expect(a).rejects.toThrow('resposta da rede'), pb = expect(b).rejects.toThrow('resposta da rede')
    const velho = Trabalhador.instancias[0]; velho.onmessageerror?.()
    await Promise.all([pa, pb]); expect(velho.terminate).toHaveBeenCalledOnce()
    const nova = c.pedirRede(img()); expect(Trabalhador.instancias).toHaveLength(2)
    const novo = Trabalhador.instancias[1]
    // eventos atrasados do worker antigo: erro, falha de leitura e até uma resposta com o id do pedido novo
    velho.onerror?.({ message: 'erro atrasado' }); velho.onmessageerror?.()
    velho.onmessage?.({ data: { id: novo.mensagens[0].id, ok: false, erro: 'resposta velha' } })
    expect(novo.terminate).not.toHaveBeenCalled()
    novo.responder(); await expect(nova).resolves.toMatchObject({ ok: true })
  })

  it('falha geral avisada pelo worker (pedido que não decodificou) encerra as pendências', async () => {
    const c = await cliente(), a = c.pedirRede(img())
    const pa = expect(a).rejects.toThrow('pedido enviado')
    Trabalhador.instancias[0].onmessage?.({ data: { id: c.ID_FALHA_GERAL, ok: false, erro: 'Não foi possível ler o pedido enviado à rede.' } })
    await pa
  })
})
