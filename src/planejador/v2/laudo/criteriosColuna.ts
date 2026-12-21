import { REFERENCIAS_COLUNA } from '../../nucleo/coluna'
import { avaliarCriterios, type ConjuntoCriterios } from './criterios'

export const COBB_CORONAL: ConjuntoCriterios = {
  id: 'coluna-cobb-coronal', nome: 'Cobb na coluna em pé',
  fonte: { titulo: 'Tachdjian, 6ª ed., capítulo 9', pagina: '132 e 144' },
  aplicacao: 'Na PA ou AP em pé, confira a rotação vertebral. O valor isolado não determina indicação de colete ou cirurgia.',
  criterios: [{ id: 'cobb', rotulo: 'Curva coronal', medida: 'cobb', operador: '>',
    limite: REFERENCIAS_COLUNA.escolioseCobbMinimoGraus.valor, unidade: '°',
    limiteTexto: 'acima de 10° na convenção do livro', fonte: { pagina: '132, conferir' } }],
}

export function alertaCobb(cobb: number) {
  return avaliarCriterios(COBB_CORONAL, { cobb }).linhas[0].fora === true
}
