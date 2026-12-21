import { avaliarCriterios, type ConjuntoCriterios } from './criterios'

export const CRITERIOS_PLANALTO: ConjuntoCriterios = {
  id: 'planalto-lateral-honkonen-1994',
  nome: 'Honkonen (1994)',
  fonte: { titulo: 'Indications for surgical treatment of tibial condyle fractures', pagina: '199',
    url: 'https://pubmed.ncbi.nlm.nih.gov/8168301/' },
  aplicacao: 'Referência histórica para fratura do côndilo lateral. Confira estabilidade, alinhamento e TC.',
  criterios: [
    { id: 'degrau', medida: 'degrau', rotulo: 'Degrau articular', operador: '>', limite: 3,
      unidade: 'mm', limiteTexto: 'até 3 mm', fonte: { pagina: '199' } },
    // A publicação não permite equiparar esta largura ao transbordamento medido neste AP.
    { id: 'alargamento', medida: 'alargamento-condilar', rotulo: 'Alargamento condilar', operador: '>', limite: 5,
      unidade: 'mm', limiteTexto: 'até 5 mm', fonte: { pagina: '199' }, opcional: true },
  ],
}

/** Só o degrau entre os dois lábios do traço admite comparação. Não usar depressão ou fenda. */
export function compararDegrauPlanalto(mm: number | undefined, escalaMedida: boolean, lateralConfirmada: boolean) {
  if (!escalaMedida || !lateralConfirmada || mm === undefined || !Number.isFinite(mm) || mm < 0) return null
  return avaliarCriterios(CRITERIOS_PLANALTO, { degrau: mm }).linhas[0]
}

export const AVISO_AFUNDAMENTO = 'Conferir na TC. Na radiografia, a diferença entre observadores chegou a 12 mm ou mais em 10% das avaliações do afundamento (Rockwood, 10ª ed., cap. 62, Operative Treatment).'
