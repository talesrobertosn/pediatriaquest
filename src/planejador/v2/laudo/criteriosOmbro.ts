import { avaliarCriterios, type ConjuntoCriterios } from './criterios'
import { REFERENCIAS_OMBRO as R } from '../../nucleo/ombro'

export const REFERENCIAS_AP_OMBRO: ConjuntoCriterios = {
  id: 'ombro-grashey', nome: 'Moor e Campbell',
  fonte: { titulo: 'Moor et al. 2013 e Campbell, 15ª ed.', pagina: 'Moor p. 935, Campbell pp. 2155 e 2456', url: 'https://pubmed.ncbi.nlm.nih.gov/23814246/' },
  aplicacao: 'Associações em AP verdadeira, sem diagnóstico, grau de Hamada ou indicação de cirurgia pela medida isolada.',
  criterios: [
    { id: 'menor', rotulo: 'Ângulo crítico baixo', medida: 'csa', operador: '<', limite: 30, unidade: '°', limiteTexto: '< 30°', fonte: { pagina: 'Moor p. 935' } },
    { id: 'maior', rotulo: 'Ângulo crítico alto', medida: 'csa', operador: '>', limite: R.anguloCriticoOmbroGraus.valor, unidade: '°', limiteTexto: '> 35°', fonte: { pagina: 'Moor p. 935' } },
    { id: 'estreito', rotulo: 'Intervalo acromioumeral reduzido', medida: 'iau', operador: '<', limite: R.iauSugereRoturaMm.valor, unidade: 'mm', limiteTexto: '< 7 mm', fonte: { pagina: 'Campbell p. 2155' } },
  ],
}

export const avaliarOmbro = (csa: number, iau: number, calibrada: boolean) =>
  avaliarCriterios(REFERENCIAS_AP_OMBRO, { csa, iau: calibrada ? iau : undefined }).linhas
