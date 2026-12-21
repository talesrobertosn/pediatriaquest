import type * as Runtime from 'onnxruntime-web'
import type { Vec } from '../../nucleo/geometria'
import { ENTRADA, contornoMedSam, tensorMedSam } from '../../nucleo/motor/medsam'

export interface PedidoMedSam {
  base: string
  w: number
  h: number
  ponto: Vec
  rgba?: Uint8ClampedArray
}
export type ResultadoMedSam = { tipo: 'erro' } | { tipo: 'imagem' } | { tipo: 'fim'; caminho: string | null }

// Um worker por incidência. Reutilizar só em memória a codificação da imagem enquanto a ferramenta estiver aberta.
let codificacao: Record<string, Runtime.Tensor> | undefined
let decodificador: Runtime.InferenceSession | undefined
function responder(resposta: ResultadoMedSam) { self.postMessage(resposta) }

self.onmessage = async ({ data }: MessageEvent<PedidoMedSam>) => {
  try {
    const { base, w, h, ponto, rgba } = data
    const ort: typeof Runtime = await import(/* @vite-ignore */ `${base}ort/ort.wasm.min.mjs`)
    ort.env.wasm.wasmPaths = `${base}ort/`
    ort.env.wasm.numThreads = 1
    const carregar = async (nome: string) => {
      const arquivo = await fetch(`${base}medsam-v1/${nome}_quantized.onnx`, { cache: 'force-cache', mode: 'same-origin' })
      if (!arquivo.ok) throw Error('Modelo indisponível')
      return ort.InferenceSession.create(await arquivo.arrayBuffer(), { executionProviders: ['wasm'] })
    }
    if (rgba) {
      const modelo = await carregar('vision_encoder')
      try {
        responder({ tipo: 'imagem' })
        const pixel_values = new ort.Tensor('float32', tensorMedSam(rgba, w, h), [1, 3, ENTRADA, ENTRADA])
        codificacao = await modelo.run({ pixel_values })
      } finally { await modelo.release() }
    }
    if (!codificacao) throw Error('Imagem indisponível')
    decodificador ??= await carregar('prompt_encoder_mask_decoder')
    const input_points = new ort.Tensor('float32', new Float32Array([ponto.x, ponto.y]), [1, 1, 1, 2])
    const input_labels = new ort.Tensor('int64', new BigInt64Array([1n]), [1, 1, 1])
    const { iou_scores, pred_masks } = await decodificador.run({ ...codificacao, input_points, input_labels })
    if (!(iou_scores.data instanceof Float32Array && pred_masks.data instanceof Float32Array) ||
        pred_masks.dims.join() !== '1,1,3,256,256' || iou_scores.dims.join() !== '1,1,3') throw Error('Saída inesperada')
    responder({ tipo: 'fim', caminho: contornoMedSam(iou_scores.data, pred_masks.data, ponto, w, h) })
  } catch {
    responder({ tipo: 'erro' })
  }
}
