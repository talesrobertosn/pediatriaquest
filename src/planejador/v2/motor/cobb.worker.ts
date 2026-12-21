import type * as Runtime from 'onnxruntime-web'
import { lerCobb, prepararAPCobb, TAM_COBB } from '../../nucleo/motor/cobbHrnet'

export interface PedidoCobb { base: string; url: string }

async function preparar(url: string) {
  if (!url.startsWith('blob:')) throw Error('A imagem precisa ser local.')
  const imagem = await createImageBitmap(await (await fetch(url)).blob())
  const { width: w, height: h } = imagem
  const tela = new OffscreenCanvas(w, h)
  const ctx = tela.getContext('2d')!
  ctx.drawImage(imagem, 0, 0)
  imagem.close()
  const { data } = ctx.getImageData(0, 0, w, h)
  const cinza = new Uint8Array(w * h)
  for (let i = 0, j = 0; i < cinza.length; i++, j += 4) {
    cinza[i] = Math.round(0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2])
  }
  return prepararAPCobb(cinza, w, h)
}

self.onmessage = async ({ data: { base, url } }: MessageEvent<PedidoCobb>) => {
  try {
    const imagem = await preparar(url)
    if (!imagem) { self.postMessage(null); return }
    const ort: typeof Runtime = await import(/* @vite-ignore */ `${base}ort/ort.wasm.min.mjs`)
    ort.env.wasm.wasmPaths = `${base}ort/`
    ort.env.wasm.numThreads = 1
    const sessao = await ort.InferenceSession.create(`${base}cobb-hrnet-v1.int8.onnx`, { executionProviders: ['wasm'] })
    const { angulos } = await sessao.run({ imagem: new ort.Tensor('float32', imagem, [1, 3, TAM_COBB, TAM_COBB]) })
    self.postMessage(angulos.dims.join() === '1,3' && angulos.data instanceof Float32Array ? lerCobb(angulos.data) : null)
  } catch { self.postMessage(null) }
}
