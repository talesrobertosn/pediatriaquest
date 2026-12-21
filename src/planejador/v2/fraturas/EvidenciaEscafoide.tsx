import type { ConjuntoCriterios } from '../laudo/criterios'

// O limiar é da proposta para a cintura avaliada na TC. A tela mede a projeção na PA.
export const CINTURA_TC: ConjuntoCriterios = {
  id: 'escafoide-cintura-tc', nome: 'Fratura aguda da cintura do escafoide',
  fonte: {
    titulo: 'Clementson et al., EFORT Open Reviews, 2020', pagina: 'figura 2',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7047900/',
  },
  aplicacao: 'Desvio da cintura na tomografia reconstruída ao longo do escafoide.',
  criterios: [{
    id: 'cintura', rotulo: 'Desvio na tomografia', medida: 'desvio-cintura-tc',
    operador: '>=', limite: 1.5, unidade: 'mm', limiteTexto: '1,5 mm ou mais', fonte: { pagina: 'figura 2' },
  }],
}

export function EvidenciaEscafoide() {
  const { fonte, criterios } = CINTURA_TC
  return <>
    <p className="v-nota">Confira a série do escafoide. A PA isolada pode ocultar desvio. Em radiografias, a concordância entre leitores sobre a presença de desvio foi baixa (κ de 0,27).</p>
    <details className="v-mais">
      <summary>Cintura do escafoide · evidências · conferir</summary>
      <div>
        <p>Confira PA e perfil neutros, oblíquas e a PA em desvio ulnar com punho fechado. Se a suspeita persistir com radiografia negativa, a revisão recomenda ressonância ou, como alternativa, tomografia.</p>
        <p>Para avaliar desvio, confira a tomografia com cortes longitudinais sagitais e coronais. Na TC, κ entre leitores foi 0,43. Não aplique esse resultado ao tamanho do degrau em milímetros.</p>
        <a href="https://pubmed.ncbi.nlm.nih.gov/17142420/" target="_blank" rel="noreferrer">Lozano-Calderón et al., 2006, p. 2695</a>
        <p>Na fratura aguda da cintura, a revisão propõe fixação para desvio de {criterios[0].limiteTexto} na TC. A medida desta tela é projetada na PA.</p>
        <a href={fonte.url} target="_blank" rel="noreferrer">{fonte.titulo}, {fonte.pagina}</a>
        <p>O ensaio SWIFFT estudou pessoas a partir de 16 anos com fratura bicortical da cintura visível na radiografia e desvio de até 2 mm. A cirurgia precoce não melhorou de forma significativa o resultado funcional em 52 semanas frente ao gesso inicial com fixação se houvesse falha de consolidação.</p>
        <a href="https://pubmed.ncbi.nlm.nih.gov/32771106/" target="_blank" rel="noreferrer">Dias et al., 2020, p. 390</a>
      </div>
    </details>
  </>
}
