import type * as Runtime from 'onnxruntime-web'
import { A, L, centrosAP, mascaraAP, type Filme } from '../../nucleo/motor/joelhoAP'

export interface PedidoJoelho { base: string; imagem: Float32Array; w: number; h: number; filme: Filme; espelho: boolean }

self.onmessage = async ({ data }: MessageEvent<PedidoJoelho>) => {
  try {
    const { base, imagem, w, h, filme, espelho } = data
    const ort: typeof Runtime = await import(/* @vite-ignore */ `${base}ort/ort.wasm.min.mjs`)
    ort.env.wasm.wasmPaths = `${base}ort/`
    ort.env.wasm.numThreads = 1
    const sessao = await ort.InferenceSession.create(`${base}joelho.onnx`, { executionProviders: ['wasm'] })
    const { mapas } = await sessao.run({ imagem: new ort.Tensor('float32', imagem, [1, 1, A, L]) })
    if (!(mapas.data instanceof Float32Array) || mapas.dims.join() !== [1, 3, A, L].join()) throw Error('Saída inesperada')
    self.postMessage(centrosAP(mascaraAP(mapas.data), filme, w, h, espelho))
  } catch {
    self.postMessage(null)
  }
}
