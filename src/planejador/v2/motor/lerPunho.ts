import type { MarcoMedido } from '../../nucleo/motor/punho'
import type { PedidoPunho } from './punho.worker'
import { esperarMotor, marcosValidos, respostaInvalida } from './esperaMotor'

/** Um worker por vista. Null ou lista vazia significam abstenção do modelo, nunca falha de transporte. */
export function lerPunho(imagem: ImageData, vista: PedidoPunho['vista'], sinal?: AbortSignal): Promise<MarcoMedido[] | null> {
  let worker: Worker | undefined
  return esperarMotor<MarcoMedido[] | null>(sinal, (ok, erro) => {
    worker = new Worker(new URL('./punho.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<MarcoMedido[] | null>) => {
      if (data === null || marcosValidos(data, imagem.width, imagem.height, true)) ok(data)
      else erro(respostaInvalida())
    }
    worker.onmessageerror = () => erro(respostaInvalida())
    worker.onerror = () => erro(new Error('Não consegui analisar o punho nesta vista. Tente novamente ou marque manualmente.'))
    worker.postMessage({ imagem, vista } satisfies PedidoPunho)
  }, () => {
    if (!worker) return
    worker.onmessage = worker.onerror = worker.onmessageerror = null
    worker.terminate()
  })
}
