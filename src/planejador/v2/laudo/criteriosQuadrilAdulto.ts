import { REFERENCIAS_QUADRIL_ADULTO as R } from '../../nucleo/quadrilAdulto'
import { avaliarCriterios, type ConjuntoCriterios } from './criterios'

export const MORFOLOGIA_CAME: ConjuntoCriterios = {
  id: 'quadril-adulto-alfa', nome: 'van Klij et al. (2020)',
  fonte: { titulo: 'Revisão sistemática do ângulo alfa', pagina: '1, conclusão', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7418265/' },
  aplicacao: 'O alfa descreve a forma da junção cabeça-colo. A síndrome de impacto exige também sintomas e sinais clínicos (Warwick, 2016, p. 1169).',
  criterios: [{ id: 'alfa', rotulo: 'Ângulo alfa', medida: 'alfa', operador: '>=', limite: R.alfaGraus.minCame, unidade: '°',
    limiteTexto: '60° ou mais para morfologia tipo came', fonte: { pagina: '1' } }],
}

export function alertaCame(alfa: number) {
  return avaliarCriterios(MORFOLOGIA_CAME, { alfa }).linhas[0].fora === true
}
