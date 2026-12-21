import { REFERENCIAS_BLOUNT } from '../../nucleo/blount'
import { avaliarCriterios, type ConjuntoCriterios } from './criterios'

const zona = REFERENCIAS_BLOUNT.drennanZona

export const DRENNAN: ConjuntoCriterios = {
  id: 'blount-drennan', nome: 'Drennan em varo',
  fonte: { titulo: 'Feldman e Schoenecker, JBJS Am, 1993', pagina: '1602' },
  aplicacao: 'AP em pé, patela para a frente. O ângulo isolado não define o diagnóstico.',
  criterios: [
    { id: 'incerteza', rotulo: 'Acima da faixa inferior', medida: 'drennan', operador: '>',
      limite: zona.fisiologico, unidade: '°', limiteTexto: 'acima de 9°', fonte: { pagina: '1602' } },
    { id: 'elevado', rotulo: 'Faixa superior', medida: 'drennan', operador: '>=',
      limite: zona.blount, unidade: '°', limiteTexto: '16° ou mais', fonte: { pagina: '1602' } },
  ],
}

export function nivelDrennan(drennan: number) {
  if (!Number.isFinite(drennan) || drennan < 0) return undefined
  const [inferior, superior] = avaliarCriterios(DRENNAN, { drennan }).linhas
  return superior.fora ? 'alterado' : inferior.fora ? 'limitrofe' : 'normal'
}
