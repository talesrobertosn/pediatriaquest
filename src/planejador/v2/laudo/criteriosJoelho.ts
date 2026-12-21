import { LIMITES_RKA, type PlanoATJ } from '../../nucleo/atj'
import { avaliarCriterios, type ConjuntoCriterios } from './criterios'

/** Referências anatômicas separadas dos limites dos protocolos de planejamento. */
export const EIXO_JOELHO = {
  fonte: { titulo: 'Feucht et al. (2021)', pagina: '3299–3309, análise da deformidade e tabela 2', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8458209/' },
  faixa: [85, 90],
  acordo: { titulo: 'Wynell-Mayow et al. (2025)', pagina: 'tabelas I–II e figura 7', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12602010/' },
  // Limites de concordância de 95% entre leitores. Não são correções nem faixas anatômicas.
  medidas: [
    { nome: 'HKA', minimo: -0.37, maximo: 0.18 },
    { nome: 'mLDFA', minimo: -0.53, maximo: 0.55 },
    { nome: 'mMPTA', minimo: -0.69, maximo: 1.36 },
    { nome: 'aHKA', minimo: -0.83, maximo: 1.47 },
    { nome: 'JLO', minimo: -0.82, maximo: 1.51 },
  ],
} as const

export const CRITERIOS_HTO: ConjuntoCriterios = {
  id: 'hto-feucht', nome: 'Feucht et al. (2021)',
  fonte: { ...EIXO_JOELHO.fonte, pagina: '3299–3309, tabelas 4 e 5' },
  aplicacao: 'Na simulação em membros com varo, os autores compararam o limite anatômico de 90° com o de 95° para a tíbia. A obliquidade isolada não define a indicação de cirurgia.',
  criterios: [{ id: 'mpta-hto', rotulo: 'mMPTA simulado', medida: 'mpta', operador: '>', limite: 95, unidade: '°', limiteTexto: 'até 95° no cenário de hipercorreção', fonte: { pagina: 'tabela 5' } }],
}

export const CRITERIOS_RKA: ConjuntoCriterios = {
  id: 'atj-rka-vendittoli', nome: 'Vendittoli et al. (2021)',
  fonte: { titulo: 'Vendittoli et al. (2021)', pagina: 'figura 6', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8329359/' },
  aplicacao: 'Limites do alinhamento cinemático restrito da ATJ. A simulação coronal supõe interlinhas paralelas e não avalia a tensão ligamentar.',
  criterios: [
    { id: 'femur', rotulo: 'Desvio femoral de 90°', medida: 'femur', operador: '>', limite: LIMITES_RKA.osso, unidade: '°', limiteTexto: 'até 5°', fonte: { pagina: 'figura 6' } },
    { id: 'tibia', rotulo: 'Desvio tibial de 90°', medida: 'tibia', operador: '>', limite: LIMITES_RKA.osso, unidade: '°', limiteTexto: 'até 5°', fonte: { pagina: 'figura 6' } },
    { id: 'membro', rotulo: 'Desvio previsto de 180°', medida: 'membro', operador: '>', limite: LIMITES_RKA.membro, unidade: '°', limiteTexto: 'até 3°', fonte: { pagina: 'figura 6' } },
  ],
}

/** Remove apenas o resíduo numérico de rotações nos limites exatos de 3° e 5°. */
export function compararRKA(plano: PlanoATJ) {
  if (plano.filosofiaAplicada !== 'cinematico-restrito') return null
  const absoluto = (v: number) => Number(Math.abs(v).toFixed(10))
  return avaliarCriterios(CRITERIOS_RKA, {
    femur: absoluto(plano.femur.anguloComponente - 90),
    tibia: absoluto(plano.tibia.anguloComponente - 90),
    membro: absoluto(plano.desvioHkaPrevisto),
  })
}
