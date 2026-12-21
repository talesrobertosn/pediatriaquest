import type { ConjuntoCriterios } from '../laudo/criterios'
import { REFERENCIAS_COLO_FEMUR } from '../../nucleo/coloFemur'

// Referência prognóstica. Não registrar como indicação de tratamento em CRITERIOS_POR_CHAVE.
// A calibração única da AP não confirma o espaçamento de 5 mm na imagem axial.
export const RISCO_PALM: ConjuntoCriterios = {
  id: 'colo-palm',
  nome: 'Risco de reoperação após fixação',
  fonte: {
    titulo: 'Palm et al., Acta Orthopaedica, 2009',
    pagina: 'pp. 303–307, figuras 1 e 2',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2823202/',
  },
  aplicacao: 'Fratura Garden I ou II em pessoa de 60 anos ou mais, antes da fixação interna.',
  criterios: [{
    id: 'posterior', rotulo: 'Inclinação posterior no perfil cruzado', medida: 'palm-perfil',
    operador: '>=', limite: REFERENCIAS_COLO_FEMUR.tiltPosteriorPalmGraus.valor,
    unidade: '°', limiteTexto: '20° ou mais', fonte: { pagina: 'figura 2' },
  }],
}

export function EvidenciaColo() {
  const { fonte, aplicacao, criterios } = RISCO_PALM
  return <details className="v-mais">
    <summary>Colo do fêmur · evidência e limites · conferir</summary>
    <div>
      <p>{aplicacao} No estudo de Palm, houve reoperação por falha técnica em um ano em 14 de 25 casos com inclinação posterior de {criterios[0].limiteTexto} e em 12 de 88 abaixo desse valor.</p>
      <p>O estudo usou perfil cruzado com cortes a 5 mm do centro. Sem escala própria do perfil, o ângulo é uma estimativa. O app não usa esse corte para indicar tratamento ou mudar o Garden.</p>
      <a href={fonte.url} target="_blank" rel="noreferrer">{fonte.titulo}, {fonte.pagina}</a>
      <p>Em oito avaliadores, a mudança mínima detectável entre observadores foi de 14,1°. Confira o traçado com outro observador, sobretudo perto do corte.</p>
      <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5605970/" target="_blank" rel="noreferrer">Dolatowski e Hoelsbrekken, 2017, tabela 2</a>
      <p>Para fratura intracapsular desviada, o NICE recomenda artroplastia. A escolha entre total e parcial considera mobilidade prévia, condições clínicas e expectativa de autonomia. O ângulo isolado não decide.</p>
      <a href="https://www.nice.org.uk/guidance/cg124/chapter/recommendations#surgical-procedures" target="_blank" rel="noreferrer">NICE CG124, itens 1.6.2 e 1.6.3</a>
    </div>
  </details>
}
