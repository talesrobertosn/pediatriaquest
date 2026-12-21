import type * as Runtime from 'onnxruntime-web'
import { LADO_REGIAO } from './reconhecerRegiao'

export interface PedidoRegiao { base: string; modelo: string; entrada: Float32Array }
export type RespostaRegiao = { ok: true; probs: Float32Array; regioes: Float32Array } | { ok: false; erro: string }

/** Classificador de região do corpo no aparelho (onnxruntime-web, WASM, uma thread). A imagem não sai do aparelho. */
self.onmessage = async ({ data }: MessageEvent<PedidoRegiao>) => {
  try {
    const ort: typeof Runtime = await import(/* @vite-ignore */ `${data.base}ort/ort.wasm.min.mjs`)
    ort.env.wasm.wasmPaths = `${data.base}ort/`
    ort.env.wasm.numThreads = 1
    const sessao = await ort.InferenceSession.create(`${data.base}${data.modelo}`, { executionProviders: ['wasm'] })
    const { probs, regioes } = await sessao.run({ images: new ort.Tensor('float32', data.entrada, [1, 3, LADO_REGIAO, LADO_REGIAO]) })
    self.postMessage({ ok: true, probs: new Float32Array(probs.data as Float32Array), regioes: new Float32Array(regioes.data as Float32Array) } satisfies RespostaRegiao)
  } catch (e) {
    self.postMessage({ ok: false, erro: (e as Error).message } satisfies RespostaRegiao)
  }
}
