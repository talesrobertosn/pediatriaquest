import { avaliarCriterios, type ConjuntoCriterios } from './criterios'
import { REFERENCIAS_CLAVICULA as R } from '../../nucleo/clavicula'

export const CLAVICULA: ConjuntoCriterios = {
  id: 'clavicula-diafise', nome: 'Rockwood e Green, cap. 34',
  fonte: { titulo: 'Rockwood and Green’s Fractures in Adults, 10ª ed.', pagina: 'cap. 34, arquivo pp. 1208 e 1220' },
  aplicacao: 'Diáfise no adulto. O encurtamento é um fator relativo. O desvio em larguras descreve a projeção. Nenhum deles decide a conduta isoladamente.',
  criterios: [
    { id: 'hill', rotulo: 'Sobreposição de Hill', medida: 'hill', operador: '>', limite: R.encurtamentoMaisDeMm.valor, unidade: 'mm', limiteTexto: '> 20 mm', fonte: { pagina: 'p. 1208, indicações relativas' } },
    { id: 'desvio', rotulo: 'Desvio projetado', medida: 'desvio', operador: '>', limite: R.desvioEmLargurasDiafise.valor, unidade: 'larguras', limiteTexto: '> 1 largura', fonte: { pagina: 'p. 1220, algoritmo' } },
  ],
}

export const avaliarClavicula = (hill: number, desvio: number, calibrada: boolean) =>
  avaliarCriterios(CLAVICULA, { hill: calibrada ? hill : undefined, desvio }).linhas
