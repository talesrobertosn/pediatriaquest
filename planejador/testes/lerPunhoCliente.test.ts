import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { lerPunho } from '../../src/planejador/v2/motor/lerPunho'

const imagem = { width: 100, height: 80 } as ImageData
const ponto = { id: 'bordaVolar', p: { x: 20, y: 40 }, confianca: 0.7, prob: 0.8, motivo: 'teste' }
let atual: Simulado
class Simulado {
  static falhar = ''
  constructor() {
    if (Simulado.falhar === 'criar') throw new Error('falha de criação')
    atual = this
  }
  terminate = vi.fn()
  postMessage = vi.fn(() => { if (Simulado.falhar === 'enviar') throw new Error('falha de envio') })
  onmessage?: (e: { data: unknown }) => void
  onmessageerror?: () => void
  onerror?: () => void
}
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('Worker', Simulado); Simulado.falhar = '' })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

it.each(['criar', 'enviar', 'erro', 'mensagem', 'prazo', 'cancelar'])('continua no perfil após falha na PA por %s', async falha => {
  Simulado.falhar = falha
  const a = new AbortController()
  const pa = expect(lerPunho(imagem, 'PA', a.signal)).rejects.toThrow()
  if (falha === 'cancelar') a.abort()
  if (falha === 'erro') atual.onerror?.()
  if (falha === 'mensagem') atual.onmessageerror?.()
  if (falha === 'prazo') vi.advanceTimersByTime(30_000)
  await pa
  if (falha !== 'criar') expect(atual.terminate).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
  Simulado.falhar = ''
  const perfil = lerPunho(imagem, 'perfil')
  expect(atual.postMessage).toHaveBeenCalledWith({ imagem, vista: 'perfil' })
  atual.onmessage?.({ data: [ponto] })
  await expect(perfil).resolves.toEqual([ponto])
  expect(atual.terminate).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})

it('não inicia a leitura se a tela já descartou a geração', async () => {
  const a = new AbortController()
  a.abort()
  Simulado.falhar = 'criar'
  await expect(lerPunho(imagem, 'PA', a.signal)).rejects.toMatchObject({ name: 'AbortError' })
  expect(vi.getTimerCount()).toBe(0)
})

it('distingue abstenção de resposta inválida e ignora mensagens tardias', async () => {
  for (const data of [null, [], [{ ...ponto, p: null }]]) {
    const p = lerPunho(imagem, 'PA')
    const resposta = atual.onmessage!
    resposta({ data })
    resposta({ data: 'inválida' })
    await expect(p).resolves.toEqual(data)
    expect(atual.terminate).toHaveBeenCalledOnce()
  }
  for (const data of [{}, [ponto, ponto], [undefined], [{ ...ponto, p: {} }], [{ ...ponto, p: { x: 100, y: 1 } }], [{ ...ponto, prob: NaN }]]) {
    const p = lerPunho(imagem, 'perfil')
    atual.onmessage?.({ data })
    await expect(p).rejects.toThrow('Resposta inválida')
    expect(atual.terminate).toHaveBeenCalledOnce()
  }
  expect(vi.getTimerCount()).toBe(0)
})
