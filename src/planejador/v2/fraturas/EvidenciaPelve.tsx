import type { ConjuntoCriterios } from '../laudo/criterios'
import { REFERENCIAS_ACETABULO_PELVE } from '../../nucleo/acetabuloPelve'

// A AP do módulo não mede degrau na cúpula. Não alimentar este critério com
// distância gota–ilioisquiática, arco medial, diástase ou milímetros de exemplo.
export const CRITERIO_CUPULA: ConjuntoCriterios = {
  id: 'desvio-cupula', nome: 'Desvio da cúpula de carga',
  fonte: { titulo: 'Rockwood e Green, 10ª ed., cap. 51', pagina: 'PDF p. 2480' },
  aplicacao: 'Desvio na superfície de carga do acetábulo, com escala confirmada.',
  criterios: [{
    id: 'desvio', rotulo: 'Desvio da cúpula', medida: 'desvio-cupula', operador: '>',
    limite: REFERENCIAS_ACETABULO_PELVE.desvioCupulaMm.valor, unidade: 'mm',
    limiteTexto: 'acima de 2 mm', fonte: { pagina: 'PDF p. 2480' },
  }],
}

export function EvidenciaPelve({ anel = false }: { anel?: boolean }) {
  const { fonte, criterios } = CRITERIO_CUPULA
  return <details className="v-mais">
    <summary>{anel ? 'Anel pélvico' : 'Acetábulo e anel'} · limites da AP · conferir</summary>
    <div>
      {!anel && <>
        <p>A AP mede só o arco medial. Para o anterior, confira a oblíqua obturatória. Para o posterior, a alar. Não use os arcos em fratura das duas colunas ou da parede posterior.</p>
        <p>O livro descreve cirurgia para desvio {criterios[0].limiteTexto} na cúpula de carga. Esta tela não mede esse desvio. Confira congruência, traço e estabilidade. {fonte.titulo}, {fonte.pagina}.</p>
        <p>Em radiografias pré-operatórias, a diferença mediana entre observadores foi de 4 mm para o afastamento e 2 mm para o degrau. Essas diferenças não se aplicam ao ângulo.</p>
        <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7899427/" target="_blank" rel="noreferrer">Meesters et al., 2020, tabela 1</a>
      </>}
      <p>Confira o anel posterior. A incidência de entrada mostra rotação e translação. A de saída ajuda a conferir o desnível vertical. A AP isolada não confirma estabilidade.</p>
      <p>Os 25 mm da classificação clássica não distinguem sozinhos os tipos I e II de compressão anteroposterior. Em 20 espécimes, a abertura na falha do ligamento sacroilíaco anterior variou de 10 a 45 mm.</p>
      <a href="https://pubmed.ncbi.nlm.nih.gov/20871248/" target="_blank" rel="noreferrer">Doro et al., 2010, p. 610</a>
      <p>A concordância entre leitores para Young e Burgess foi κ de 0,637. Na repetição pelo mesmo leitor, κ de 0,776.</p>
      <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11543942/" target="_blank" rel="noreferrer">Zhang et al., 2024, tabelas 4 e 5</a>
    </div>
  </details>
}
