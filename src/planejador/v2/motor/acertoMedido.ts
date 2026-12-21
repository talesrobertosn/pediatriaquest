/**
 * O que cada nível de semelhança do Medir sozinho ACERTOU na avaliação (docs/planejador/IA-AVALIACAO.md, seção
 * "Medir sozinho que funciona", 15/12/2026), para a tela dizer o acerto real em vez de só "alta" e "moderada".
 * Certo: erro abaixo de 5 mm (nos pontos de eixo, perpendicular à linha; nas bordas da cabeça, até o contorno) ou,
 * nas referências sem escala, até 3 vezes a incerteza declarada por quem marcou. [certos, sugeridos].
 * Os níveis são os CALIBRADOS (nucleo/motor/calibracao.ts): pelve com a rede, "alta" a partir de 0,60; hálux, a partir de 0,55.
 */
export interface AcertoNivel { alta?: [number, number]; moderada?: [number, number]; onde: string }

const PELVE_COM_REDE: AcertoNivel = { alta: [76, 79], moderada: [2, 2], onde: 'pelves AP de teste, com a rede de pelve' }
const PELVE_SEM_REDE: AcertoNivel = { moderada: [17, 19], onde: 'pelves AP de teste, sem a rede' }
const HALUX: AcertoNivel = { alta: [60, 60], onde: '10 radiografias de pé AP, pelos eixos das corticais' }
const POR_ROTA: Record<string, AcertoNivel> = {
  'radio-distal': { moderada: [216, 244], onde: '127 imagens pediátricas de punho em PA e perfil' },
  tornozelo: { moderada: [5, 5], onde: '37 referências de tornozelo em AP, com sugestões em apenas duas imagens' },
}

export function acertoMedido(chave: string, comRede: boolean, incidencia?: string): AcertoNivel | undefined {
  const rota = chave.split(/[:#]/)[0]
  if (rota === 'tornozelo' && incidencia && incidencia !== 'ap') return undefined
  if (chave === 'pe') return HALUX
  if (rota === 'transtrocanterica' || rota === 'colo-femur') return comRede ? PELVE_COM_REDE : PELVE_SEM_REDE
  if (rota === 'radio-distal' && incidencia === 'ap') return { moderada: [114, 124], onde: '65 imagens pediátricas do punho em PA' }
  if (rota === 'radio-distal' && incidencia === 'perfil') return { moderada: [102, 120], onde: '62 imagens pediátricas do punho em perfil' }
  return POR_ROTA[rota]
}

/** Uma linha para a tela: "Na avaliação (...): alta acertou 39 de 42 pontos; moderada, 36 de 40." */
export function textoAcerto(a: AcertoNivel | undefined): string | undefined {
  if (!a) return undefined
  const partes = [a.alta && `alta acertou ${a.alta[0]} de ${a.alta[1]} pontos`, a.moderada && `${a.alta ? 'moderada,' : 'moderada acertou'} ${a.moderada[0]} de ${a.moderada[1]}${a.alta ? '' : ' pontos'}`].filter(Boolean)
  return partes.length ? `Na avaliação (${a.onde}): ${partes.join('; ')}.` : undefined
}

// A verificação da interlinha só foi avaliada com o atlas AP do tornozelo.
export function abstencaoMedida(chave: string, ferramenta = chave): string | undefined {
  if (chave === 'quadril-infantil') return 'Quadril infantil: na avaliação, as sugestões acertaram 1 de 3. Por enquanto, marque você os pontos.'
  if (chave.split(/[:#]/)[0] === 'tornozelo' && ferramenta !== 'tornozelo') {
    return 'Nesta incidência do tornozelo, marque você os pontos.'
  }
}
