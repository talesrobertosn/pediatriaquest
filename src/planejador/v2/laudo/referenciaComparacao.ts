import { SEM_REFERENCIA, textoReferencia } from './referencias'

interface Comparacao { rot: string; plano: string; pos: string }

// Só as grandezas equivalentes recebem o id do laudo. Uma projeção AP isolada
// não é a TAD total e os offsets absolutos não são diferenças entre lados.
const atq: Record<string, string> = {
  'Inclinação da cúpula': 'inclinacao-cupula',
  'Discrepância (trocânter menor)': 'discrepancia',
}
const tt: Record<string, string> = {
  'Ângulo cervicodiafisário': '2.4-ccd',
  'TAD (AP + perfil)': '2.1-tad',
  'TAD simulada': 'tad-estimada',
  'Parafuso cefálico': '2.9-comprimento-parafuso',
  'Haste (Ø × comprimento)': '2.10-haste',
}

function comReferencia<T extends Comparacao>(chave: string, ids: Record<string, string>, linha: T) {
  const referencia = textoReferencia(chave, { id: ids[linha.rot], rot: linha.rot })
  return { ...linha, referencia }
}

export function comReferenciaATQ<T extends Comparacao>(linha: T, ambosTrocanterMenor = false) {
  if (linha.rot === 'Discrepância') {
    return { ...linha, referencia: ambosTrocanterMenor
      ? textoReferencia('atq', { id: 'discrepancia', rot: linha.rot })
      : SEM_REFERENCIA }
  }
  return comReferencia('atq', atq, linha)
}
export const comReferenciaTT = <T extends Comparacao>(linha: T) => comReferencia('transtrocanterica', tt, linha)

/** Um bloco por par para o PDF não separar a medida de sua fonte na troca de coluna. */
export function exportarComparacao(linhas: (Comparacao & { referencia: string; conferir?: boolean })[]) {
  return linhas.map(l => `Planejado × realizado · ${l.rot}: ${l.plano} → ${l.pos}${l.conferir ? ' (conferir)' : ''} · ${l.referencia}`)
}
