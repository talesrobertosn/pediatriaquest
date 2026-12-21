import type { ConjuntoCriterios } from './criterios'

/** Estes limites exigem medidas próprias. Os quatro cartões da AP não fornecem nenhuma delas. */
export const CRITERIOS_UMERO_PROXIMAL: ConjuntoCriterios = {
  id: 'umero-proximal-cano-2024',
  nome: 'Lapner et al. (2024)',
  fonte: { titulo: 'Lapner et al. Position statement: management of proximal humerus fractures', pagina: 'E112–E117, recomendação 4',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10959448/' },
  aplicacao: 'Em maiores de 60 anos, a diretriz canadense discute cirurgia nos cenários abaixo. Recomendação condicional e evidência de certeza muito baixa. A revisão excluiu cabeça partida, fratura-luxação e fratura isolada do tubérculo maior.',
  criterios: [
    { id: 'translacao-diafise', rotulo: 'Colo cirúrgico', medida: 'translacao-diafise-pct', operador: '>', limite: 100, unidade: '%',
      limiteTexto: 'deslocamento da diáfise em relação à cabeça acima de 100%', fonte: { pagina: 'E112–E117, recomendação 4' } },
    { id: 'desvio-tuberculo', rotulo: 'Tubérculo maior', medida: 'desvio-tuberculo-mm', operador: '>', limite: 10, unidade: 'mm',
      limiteTexto: 'deslocamento do fragmento em relação ao leito acima de 10 mm', fonte: { pagina: 'E112–E117, recomendação 4' } },
  ],
}
