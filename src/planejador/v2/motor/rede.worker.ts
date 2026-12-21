/// <reference lib="webworker" />
/**
 * WebWorker do provedor "Rede no aparelho": roda um modelo ONNX com o onnxruntime-web (WASM, uma thread), sem
 * mandar a imagem a lugar nenhum. O onnxruntime-web e o modelo NÃO estão no repositório: no site saem de
 * `/planejamento-cirurgico/modelos/` (o workflow de publicação põe o modelo, conferido pelo SHA-256; o build copia o
 * onnxruntime-web); em desenvolvimento, o servidor os serve de uma pasta local (vite.planejador.config.ts, plugin
 * redeLocal; só com VITE_REDE_LOCAL=1). Instruções em docs/planejador/IA-AVALIACAO.md.
 */
import { preprocessar } from '../../nucleo/motor/rede'

export interface PedidoRede { id: number; base: string; /** arquivo do modelo dentro de `base` */ modelo: string; rgba: Uint8ClampedArray; w: number; h: number; lado: number }
export interface RespostaRede { id: number; ok: boolean; logits?: Float32Array; dims?: number[]; ms?: number; erro?: string; /** mapas de calor da rede nova, quando o modelo tem a saída `pontos` */ pontos?: Float32Array; dimsPontos?: number[] }

interface Tensor { data: Float32Array; dims: readonly number[] }
interface Ort {
  env: { wasm: { wasmPaths: string; numThreads: number } }
  Tensor: new (tipo: 'float32', dados: Float32Array, dims: number[]) => Tensor
  InferenceSession: { create(url: string, op: { executionProviders: string[] }): Promise<{ inputNames: string[]; run(f: Record<string, Tensor>): Promise<Record<string, Tensor>> }> }
}

let sessao: Promise<{ ort: Ort; s: Awaited<ReturnType<Ort['InferenceSession']['create']>> }> | null = null

function abrir(base: string, modelo: string) {
  if (!sessao) {
    sessao = (async () => {
      const ort = (await import(/* @vite-ignore */ `${base}ort/ort.wasm.min.mjs`)) as Ort
      ort.env.wasm.wasmPaths = `${base}ort/`
      ort.env.wasm.numThreads = 1
      const s = await ort.InferenceSession.create(`${base}${modelo}`, { executionProviders: ['wasm'] })
      return { ort, s }
    })().catch((e) => { sessao = null; throw e })
  }
  return sessao
}

self.onmessage = async (ev: MessageEvent<PedidoRede>) => {
  const q = ev.data
  try {
    const t = performance.now()
    const { ort, s } = await abrir(q.base, q.modelo)
    const x = new ort.Tensor('float32', preprocessar(q.rgba, q.w, q.h, q.lado), [1, 3, q.lado, q.lado])
    const r = await s.run({ [s.inputNames[0]]: x })
    const saida = r.logits ?? Object.values(r)[0]
    const logits = new Float32Array(saida.data)
    const resp: RespostaRede = { id: q.id, ok: true, logits, dims: [...saida.dims], ms: performance.now() - t }
    const transf: Transferable[] = [logits.buffer]
    if (r.pontos) { resp.pontos = new Float32Array(r.pontos.data); resp.dimsPontos = [...r.pontos.dims]; transf.push(resp.pontos.buffer) }
    responder(resp, transf)
  } catch (e) {
    responder({ id: q?.id ?? -1, ok: false, erro: (e as Error)?.message ?? String(e) })
  }
}

/** Envia a resposta sem deixar exceção solta (ex.: falha ao clonar); se nem o erro sai, desiste em silêncio. */
function responder(r: RespostaRede, transferir: Transferable[] = []) {
  try { (self as unknown as Worker).postMessage(r, transferir) }
  catch (e) {
    try { (self as unknown as Worker).postMessage({ id: r.id, ok: false, erro: (e as Error)?.message ?? 'falha ao responder' } satisfies RespostaRede) } catch { /* nada a fazer */ }
  }
}

// pedido que não decodificou: não se sabe o id; o cliente encerra as pendências (id -1 = falha geral)
self.onmessageerror = () => responder({ id: -1, ok: false, erro: 'Não foi possível ler o pedido enviado à rede.' })
