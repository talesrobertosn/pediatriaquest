import { lerValor } from './avaliar'
import { avaliarCriterios, type ConjuntoCriterios } from './criterios'

/** Campbell descreve a faixa angular de uma técnica, sem estabelecer indicação operatória pelo RX. */
export const CRITERIOS_HALUX: ConjuntoCriterios = {
  id: 'halux-chevron-campbell',
  nome: 'Campbell (apenas faixa angular do chevron)',
  fonte: { titulo: "Campbell's Operative Orthopaedics, 15ª ed., cap. 87, Chevron osteotomy", pagina: '3727' },
  aplicacao: 'Faixa descrita para o chevron em pacientes sintomáticos, em geral antes dos 50 anos. Confira a dor, a limitação funcional, a resposta à adaptação do calçado e a congruência articular. Os ângulos isolados não indicam cirurgia.',
  criterios: [
    { id: 'chevron-hva', rotulo: 'HVA', medida: 'hva', operador: '>=', limite: 40, unidade: '°', limiteTexto: 'abaixo de 40°', fonte: { pagina: '3727' } },
    { id: 'chevron-ima', rotulo: 'IMA', medida: 'ima', operador: '>=', limite: 15, unidade: '°', limiteTexto: 'abaixo de 15°', fonte: { pagina: '3727' } },
  ],
}

export function criteriosDoHalux(medidas: { ajuda?: { id: string }; val: string }[]) {
  const valor = (id: string) => lerValor(medidas.find(m => m.ajuda?.id === id)?.val ?? '').nums[0]
  const hva = valor('hva'), ima = valor('ima')
  if (!(hva >= 15 && ima >= 0)) return null
  return avaliarCriterios(CRITERIOS_HALUX, { hva, ima })
}
