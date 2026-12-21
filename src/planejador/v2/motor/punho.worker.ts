import { deRGBA } from '../../nucleo/motor/cinza'
import { desempacotar, medirPunho, validarPunho } from '../../nucleo/motor/punho'
import { PUNHO_PA, PUNHO_PERFIL } from '../../nucleo/motor/punhoModelos'

export interface PedidoPunho { imagem: ImageData; vista: 'PA' | 'perfil' }

self.onmessage = ({ data: { imagem, vista } }: MessageEvent<PedidoPunho>) => {
  const { md, lr, limiares } = desempacotar(vista === 'PA' ? PUNHO_PA : PUNHO_PERFIL)
  const r = medirPunho(deRGBA(imagem.data, imagem.width, imagem.height), md, lr, limiares)
  self.postMessage(r ? validarPunho(r.marcos, vista, imagem.width, imagem.height) : null)
}
