import { vec, type Vec } from '../nucleo/geometria'
import type { MarcosFilmeCurto } from '../nucleo/membro'

// Radiografia real com licença aberta (casos/joelho-real-ap-carga.jpg, 636×900, reduzida do original 1696×2400):
// joelho direito em AP com carga, Ptrump16, Wikimedia Commons, CC BY-SA 4.0. Marcos iniciais posicionados por
// leitura e conferidos sobre a imagem; o usuário corrige arrastando. Fíbula à esquerda da imagem → lateral à esquerda
// (o cálculo usa o vetor medial, então não depende do lado).
export const IMG_RX = { url: 'casos/joelho-real-ap-carga.jpg', largura: 636, altura: 900 }
export const CREDITO_RX = 'Radiografia real: joelho direito em AP com carga, Ptrump16, Wikimedia Commons, CC BY-SA 4.0.'
export const MARCOS_RX: Record<keyof MarcosFilmeCurto, Vec> = {
  femurDiafiseProximal: vec(372, 20), femurDiafiseDistal: vec(373, 200),
  tibiaDiafiseProximal: vec(388, 600), tibiaDiafiseDistal: vec(392, 860),
  joelhoFemur: vec(392, 405), joelhoTibia: vec(384, 424),
  condiloMedial: vec(470, 428), condiloLateral: vec(300, 418),
  planaltoMedial: vec(472, 442), planaltoLateral: vec(292, 436),
}
// Escala hipotética (a imagem não tem marcador): mantém a largura intercondilar em milímetros do caso anterior.
export const ESCALA_RX = 0.32
export const ROTULOS_RX: Partial<Record<keyof MarcosFilmeCurto, string>> = { femurDiafiseProximal: 'diáfise femoral', tibiaDiafiseDistal: 'diáfise tibial' }

