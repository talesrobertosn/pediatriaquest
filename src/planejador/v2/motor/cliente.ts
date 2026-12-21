/**
 * Lado da tela do "Medir sozinho": monta a imagem-alvo (a vista do caso ou a radiografia do usuário, reduzida) e
 * conversa com o WebWorker, criado só no primeiro uso.
 */
import type { ResultadoAtlas } from '../../nucleo/motor/atlas'
import type { SugestaoFerramenta } from '../../nucleo/motor/classificar'
import type { ResultadoMotor } from '../../nucleo/motor/contrato'
import type { AtlasDescritor } from './atlasCasos'
import { esperarMotor, marcosValidos, objeto, probabilidade, respostaInvalida } from './esperaMotor'
import type { PedidoMotor } from './motor.worker'

let trabalhador: Worker | null = null
let proximo = 1
const pendentes = new Map<number, { ok: (v: unknown) => void; erro: (e: Error) => void }>()

function worker(): Worker {
  if (trabalhador) return trabalhador
  const atual = new Worker(new URL('./motor.worker.ts', import.meta.url), { type: 'module' })
  trabalhador = atual
  trabalhador.onmessage = ({ data }: MessageEvent<unknown>) => {
    if (trabalhador !== atual) return
    if (!objeto(data) || typeof data.id !== 'number' || !Number.isSafeInteger(data.id) || data.id <= 0 || data.id >= proximo) {
      falhar(respostaInvalida().message)
      return
    }
    const p = pendentes.get(data.id)
    if (!p) return // pedido já cancelado ou resposta duplicada
    if (data.ok === true) p.ok(data.resultado)
    else if (data.ok === false) p.erro(new Error(typeof data.erro === 'string' && data.erro || 'Não consegui analisar esta vista.'))
    else p.erro(respostaInvalida())
  }
  const falhar = (mensagem: string) => {
    if (trabalhador !== atual) return // um evento tardio do worker encerrado não afeta o substituto
    for (const p of pendentes.values()) p.erro(new Error(mensagem))
    pendentes.clear(); trabalhador?.terminate(); trabalhador = null
  }
  trabalhador.onerror = () => falhar('Não consegui analisar esta vista. Tente novamente ou marque manualmente.')
  trabalhador.onmessageerror = () => falhar('Não foi possível ler a resposta do motor. Tente novamente.')
  return trabalhador
}

type SemId<T> = T extends unknown ? Omit<T, 'id'> : never
function respostaValida(q: SemId<PedidoMotor>, r: unknown) {
  if (q.tipo === 'sugerir') return Array.isArray(r) && r.every(item => objeto(item) &&
    typeof item.ferramenta === 'string' && typeof item.atlas === 'string' && Number.isFinite(item.escore) && probabilidade(item.confianca))
  if (!objeto(r) || !marcosValidos(r.marcos, q.alvo.w, q.alvo.h) || typeof r.ms !== 'number' || !Number.isFinite(r.ms) || r.ms < 0) return false
  if (r.avisos !== undefined && !(Array.isArray(r.avisos) && r.avisos.every(a => typeof a === 'string'))) return false
  if (q.tipo === 'halux') return true
  if (!Array.isArray(r.porAtlas) || !objeto(r.diag)) return false
  // Sem candidatos, apenas uma abstenção integral admite o sentinela de máximo vazio.
  return Number.isFinite(r.escoreGlobal) || (r.escoreGlobal === -Infinity && !r.porAtlas.length &&
    Array.isArray(r.marcos) && r.marcos.every(m => m.p === null))
}

function pedir<T>(q: SemId<PedidoMotor>, transferir: Transferable[], sinal?: AbortSignal): Promise<T> {
  const id = proximo++
  let atual: Worker | undefined
  return esperarMotor<T>(sinal, (ok, erro) => {
    atual = worker()
    pendentes.set(id, { ok: r => respostaValida(q, r) ? ok(r as T) : erro(respostaInvalida()), erro })
    atual.postMessage({ ...q, id }, transferir)
  }, interrompido => {
    pendentes.delete(id)
    // Um cancelamento individual não deve derrubar outros leitores do mesmo worker.
    if (interrompido && atual && atual === trabalhador && !pendentes.size) {
      trabalhador = null
      atual.terminate()
    }
  })
}

export interface Alvo { data: ImageData; /** px da imagem-alvo por px da tela (coordenadas do caso) */ k: number; x0: number }

function carregar(url: string, sinal?: AbortSignal) {
  let i: HTMLImageElement | undefined
  return esperarMotor<HTMLImageElement>(sinal, (ok, erro) => {
    const imagem = new Image()
    i = imagem
    imagem.onload = () => ok(imagem)
    imagem.onerror = () => erro(new Error('Não consegui ler a imagem.'))
    imagem.src = url
  }, interrompido => {
    if (!i) return
    i.onload = i.onerror = null
    if (interrompido) i.removeAttribute('src')
  })
}

/** Recorte em coordenadas do caso. x0 e k convertem os pontos de volta uma única vez. */
export async function alvoDaVista(imagens: { url: string; x: number; w: number; h: number }[], x0: number, w: number, h: number, sinal?: AbortSignal): Promise<Alvo> {
  if (![x0, w, h].every(Number.isFinite) || w <= 0 || h <= 0) throw new Error('Dimensões inválidas para a vista.')
  const k = Math.min(1, 1024 / Math.max(w, h)), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k))
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const g = cv.getContext('2d')
  if (!g) throw new Error('Não consegui preparar a imagem.')
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H)
  let desenhou = false
  for (const im of imagens) {
    const inicio = Math.max(x0, im.x), largura = Math.min(x0 + w, im.x + im.w) - inicio
    const altura = Math.min(h, im.h)
    if (!(largura > 0 && altura > 0)) continue
    const el = await carregar(im.url, sinal)
    const sx = el.naturalWidth / im.w, sy = el.naturalHeight / im.h
    g.drawImage(el, (inicio - im.x) * sx, 0, largura * sx, altura * sy,
      (inicio - x0) * k, 0, largura * k, altura * k)
    desenhou = true
  }
  if (!desenhou) throw new Error('Não encontrei imagem para esta vista.')
  return { data: g.getImageData(0, 0, W, H), k, x0 }
}

export function medir(alvo: Alvo, atlas: AtlasDescritor[], espelho: 'livre' | 'nao' | 'sim', sinal?: AbortSignal): Promise<ResultadoAtlas> {
  const d = alvo.data
  const copia = new Uint8ClampedArray(d.data)
  return pedir<ResultadoAtlas>({ tipo: 'medir', alvo: { w: d.width, h: d.height, data: copia }, atlas, espelho }, [copia.buffer], sinal)
}

export function sugerir(alvo: Alvo, atlas: AtlasDescritor[], sinal?: AbortSignal): Promise<SugestaoFerramenta[]> {
  const d = alvo.data
  const copia = new Uint8ClampedArray(d.data)
  return pedir<SugestaoFerramenta[]>({ tipo: 'sugerir', alvo: { w: d.width, h: d.height, data: copia }, atlas }, [copia.buffer], sinal)
}

/** Pé AP: o motor do hálux (eixos pelas corticais), sem casos modelo. */
export function medirHalux(alvo: Alvo, sinal?: AbortSignal): Promise<ResultadoMotor> {
  const d = alvo.data
  const copia = new Uint8ClampedArray(d.data)
  return pedir<ResultadoMotor>({ tipo: 'halux', alvo: { w: d.width, h: d.height, data: copia } }, [copia.buffer], sinal)
}
