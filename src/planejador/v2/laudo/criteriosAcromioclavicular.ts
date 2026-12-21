import { avaliarCriterios, type ConjuntoCriterios } from './criterios'
import { REFERENCIAS_AC as R } from '../../nucleo/acromioclavicular'

const [min, max] = R.distanciaCCMm.faixa
export const REFERENCIAS_CORACOCLAVICULARES: ConjuntoCriterios = {
  id: 'ac-vertical', nome: 'Rockwood e Green, cap. 32',
  fonte: { titulo: 'Rockwood and Green’s Fractures in Adults, 10ª ed.', pagina: 'cap. 32, arquivo pp. 1103–1108' },
  aplicacao: 'AP bilateral no adulto. Faixas descritivas, sem classificação ou indicação automática. O desvio posterior requer avaliação adicional.',
  criterios: [
    { id: 'curta', rotulo: 'Distância abaixo da referência', medida: 'dcc', operador: '<', limite: min, unidade: 'mm', limiteTexto: '< 11 mm', fonte: { pagina: 'p. 1104' } },
    { id: 'longa', rotulo: 'Distância acima da referência', medida: 'dcc', operador: '>', limite: max, unidade: 'mm', limiteTexto: '> 13 mm', fonte: { pagina: 'p. 1104' } },
    { id: 'aumento', rotulo: 'Aumento a partir do início da faixa do tipo III', medida: 'aumento', operador: '>=', limite: R.aumentoTipo3Pct.faixa[0], unidade: '%', limiteTexto: '≥ 25%', fonte: { pagina: 'pp. 1103 e 1105' } },
  ],
}

export const avaliarAC = (dcc: number, aumento: number, calibrada: boolean) =>
  avaliarCriterios(REFERENCIAS_CORACOCLAVICULARES, { dcc: calibrada ? dcc : undefined, aumento }).linhas
