import type { ConjuntoCriterios } from './criterios'

/** Referências de situações distintas. Não somar sinais de rastreio ou inferir conduta pelo cartão. */
export const CRITERIOS_LISFRANC: ConjuntoCriterios = {
  id: 'lisfranc-alinhamento',
  nome: 'Rockwood e Green, 10ª ed.',
  fonte: { titulo: 'Rockwood e Green, cap. 68, arquivo', pagina: '3501–3502' },
  aplicacao: 'O desalinhamento de C2–M2 difere da abertura entre M1 e M2. O degrau da superfície articular é um terceiro dado e não é medido por estes pontos.',
  criterios: [
    { id: 'c2-m2', rotulo: 'Desalinhamento tarsometatarsal', medida: 'alinhamento-segundo', operador: '>=', limite: 1, unidade: 'mm', limiteTexto: '1 mm ou mais', fonte: { pagina: '3502' } },
    { id: 'degrau', rotulo: 'Degrau articular', medida: 'degrau-lisfranc', operador: '>', limite: 2, unidade: 'mm', limiteTexto: 'acima de 2 mm', fonte: { pagina: '3502' } },
  ],
}

export const CRITERIOS_QUINTO: ConjuntoCriterios = {
  id: 'quinto-fragmento',
  nome: 'Rockwood e Green, 10ª ed.',
  fonte: { titulo: 'Rockwood e Green, cap. 68, arquivo', pagina: '3530' },
  aplicacao: 'Confira a zona e o degrau na articulação com o cuboide. A projeção na imagem pode subestimar o desvio.',
  criterios: [
    { id: 'desvio', rotulo: 'Desvio do fragmento', medida: 'desvio-quinto', operador: '>', limite: 2, unidade: 'mm', limiteTexto: 'acima de 2 mm', fonte: { pagina: '3530' } },
  ],
}
