import { deslocamentoVertical } from '../../nucleo/acetabuloPelve'

type V = { x: number; y: number }

/**
 * Lado da IMAGEM do ponto mais cranial das gotas, pela posição real dele em relação ao meio da sínfise
 * (e não pelo nome D/E do marco: num caso com o lado afetado à direita da imagem, gotaD fica à direita).
 */
export function ladoMaisAltaNaImagem(maisCranial: 'D' | 'E' | 'iguais' | null, gotaD: V, gotaE: V, meioSinfise: V): 'esquerda da imagem' | 'direita da imagem' | 'iguais' | null {
  if (!maisCranial) return null
  if (maisCranial === 'iguais') return 'iguais'
  const p = maisCranial === 'D' ? gotaD : gotaE
  return p.x < meioSinfise.x ? 'esquerda da imagem' : 'direita da imagem'
}

export { deslocamentoVertical }
