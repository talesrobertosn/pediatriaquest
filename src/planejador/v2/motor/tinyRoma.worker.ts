import type * as Runtime from 'onnxruntime-web'
import { A, L, cobertura, transferir } from '../../nucleo/motor/tinyRoma'
import { INICIAL_PERFIL, L_PERFIL, A_PERFIL } from '../../modulos/casoJoelhoPerfil'

export interface PedidoRoma { base: string; referencia: Float32Array; imagem: Float32Array; w: number; h: number }

self.onmessage = async ({ data }: MessageEvent<PedidoRoma>) => {
  try {
    const { base, referencia, imagem, w, h } = data
    const ort: typeof Runtime = await import(/* @vite-ignore */ `${base}ort/ort.wasm.min.mjs`)
    ort.env.wasm.wasmPaths = `${base}ort/`
    ort.env.wasm.numThreads = 1
    const sessao = await ort.InferenceSession.create(`${base}tiny-roma-v1.onnx`, { executionProviders: ['wasm'] })
    const tensor = (x: Float32Array) => new ort.Tensor('float32', x, [1, 1, A, L])
    const executar = async (origem: Runtime.Tensor, destino: Runtime.Tensor) => {
      const { campo } = await sessao.run({ origem, destino })
      if (!(campo.data instanceof Float32Array) || campo.dims.join() !== [1, A, L, 3].join()) throw Error('Saída inesperada')
      return campo.data
    }
    const a = tensor(referencia)
    const comparar = async (b: Runtime.Tensor) => {
      const ida = await executar(a, b), volta = await executar(b, a)
      return { ida, volta, fracao: cobertura(ida, volta) }
    }
    const normal = await comparar(tensor(imagem))
    for (let i = 0; i < imagem.length; i += L) imagem.subarray(i, i + L).reverse()
    const invertido = await comparar(tensor(imagem))
    const espelho = invertido.fracao > normal.fracao
    const melhor = espelho ? invertido : normal
    const marcos = Object.fromEntries(Object.entries(INICIAL_PERFIL).map(([id, p]) =>
      [id, { x: p.x / L_PERFIL, y: p.y / A_PERFIL }]))
    // Se as duas orientações parecem igualmente plausíveis, não escolher um lado.
    self.postMessage(Math.min(normal.fracao, invertido.fracao) >= melhor.fracao * 0.8
      ? [] : transferir(melhor.ida, melhor.volta, marcos, w, h, espelho))
  } catch {
    self.postMessage(null)
  }
}
