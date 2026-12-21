import type { ConjuntoCriterios } from './criterios'

/** Referências separadas por padrão. Não avaliar com os ângulos, altura ou largura da tela. */
export const CRITERIOS_CALCANEO: ConjuntoCriterios = {
  id: 'calcaneo-extra-articular',
  nome: 'Rockwood e Green, 10ª ed.',
  fonte: { titulo: 'Rockwood e Green, 10ª ed., cap. 67, arquivo', pagina: '3425–3427' },
  aplicacao: 'O perfil e a axial não medem estes dois critérios. Verifique o traço, a articulação envolvida e as partes moles. Não há indicação de tratamento pelos ângulos isolados.',
  criterios: [
    { id: 'tuberosidade', rotulo: 'Desvio da tuberosidade extra-articular', medida: '2.8-desvio-tuberosidade', operador: '>=', limite: 1, unidade: 'cm', limiteTexto: 'abaixo de 1 cm entre os padrões descritos para tratamento conservador', fonte: { pagina: '3425' } },
    { id: 'processo-anterior', rotulo: 'Fração da articulação calcaneocubóidea no fragmento anterior', medida: '2.7-fracao-cc', operador: '>', limite: 25, unidade: '%', limiteTexto: 'acima de 25% entre os padrões de discussão cirúrgica. O valor exato de 25% fica em aberto', fonte: { pagina: '3425 e 3427' } },
  ],
}
