import { REFERENCIAS_DIAFISE, desvioAngular } from '../../nucleo/diafise'
import type { Vec } from '../../nucleo/geometria'
import type { ConjuntoCriterios, ValoresMedidos } from './criterios'

/** Critérios radiográficos de séries com haste. Não equivalem a critérios para operar uma fratura aguda. */
export const CRITERIOS_DIAFISE: Record<'diafise' | 'diafise:tibia', ConjuntoCriterios> = {
  diafise: {
    id: 'diafise-femur-ricci',
    nome: 'Ricci et al. (2001)',
    fonte: { titulo: 'Ricci et al., alinhamento do fêmur após haste', pagina: '90–95', url: 'https://pubmed.ncbi.nlm.nih.gov/11232660/' },
    aplicacao: 'No pós-operatório imediato do fêmur com haste, o estudo considerou desvio acima de 5° em qualquer plano. Esta tela compara só a AP. Confira também o perfil e a rotação.',
    criterios: [{ id: 'desvio-femur', rotulo: 'Desvio angular do fêmur na AP', medida: 'desvio-ap', operador: '>', limite: REFERENCIAS_DIAFISE.desvioAngularFemurGraus.valor, unidade: '°', limiteTexto: 'até 5°', fonte: { pagina: '90' } }],
  },
  'diafise:tibia': {
    id: 'diafise-tibia-freedman',
    nome: 'Freedman e Johnson (1995)',
    fonte: { titulo: 'Freedman e Johnson, alinhamento da tíbia após haste', pagina: '25–33', url: 'https://pubmed.ncbi.nlm.nih.gov/7634677/' },
    aplicacao: 'Após haste tibial, o estudo considerou desvio a partir de 5° em qualquer plano. Esta tela compara só a AP. Confira também o perfil e a rotação.',
    criterios: [{ id: 'desvio-tibia', rotulo: 'Desvio angular da tíbia na AP', medida: 'desvio-ap', operador: '>=', limite: REFERENCIAS_DIAFISE.desvioAngularTibiaAPGraus.valor, unidade: '°', limiteTexto: 'menos de 5°', fonte: { pagina: '25' } }],
  },
}

/** O ângulo não depende de escala nem do sentido lateral. Usa somente os pontos da imagem original. */
export function valoresDiafise(p: Record<string, Vec>, postos: ReadonlySet<string>, ap: boolean): ValoresMedidos {
  if (!ap || !['proxA', 'proxB', 'distA', 'distB'].every(id => postos.has(id) && p[id])) return {}
  const { graus } = desvioAngular(p.proxA, p.proxB, p.distA, p.distB, { x: 1, y: 0 })
  return Number.isFinite(graus) ? { 'desvio-ap': graus } : {}
}

export const ISTMO_FEMORAL_TC = {
  fonte: { titulo: 'Thiesen et al. (2022)', pagina: 'tabela 2', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9192442/' },
  asiaticos: { media: 11.1, desvioPadrao: 2.1 },
  caucasianos: { media: 10.6, desvioPadrao: 2.3 },
} as const
