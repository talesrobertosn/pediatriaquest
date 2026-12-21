/**
 * "Orientação pelos critérios": caixa que compara as medidas com limites PUBLICADOS. Não indica tratamento: a decisão é caso a caso (o aviso é obrigatório e fica à vista).
 *
 * FORMATO DOS DADOS (para acrescentar um módulo basta cadastrar um ConjuntoCriterios em CRITERIOS_POR_CHAVE e
 * entregar os valores medidos na tela; nunca invente limite: sem fonte com página, o módulo fica sem caixa):
 *   ConjuntoCriterios { id, nome (curto, vai ao prontuário), fonte { titulo, pagina, url? }, aplicacao, criterios[] }
 *   CriterioTratamento { id, rotulo, medida (chave do valor), operador, limite, unidade, fonte { pagina }, opcional? }
 *   O critério está FORA quando `valor <operador> limite` é verdadeiro (ex.: tilt dorsal > 10°).
 *   `opcional`: não se mede pelos pontos (precisa de informação clínica); fica listado como "não avaliado".
 * Valores: Record<chave da medida, número | undefined>; undefined = medida não marcada (nunca vale como zero).
 * Pura e testada (planejador/testes/prontuarioCriterios.test.ts).
 */
import { CRITERIOS_DIAFISE } from './criteriosDiafise'
import { REFERENCIAS_RADIO_DISTAL } from '../../nucleo/radioDistal'
import { REFERENCIAS_FEMUR_PROXIMAL as RF } from '../../nucleo/femurProximal'

export type Operador = '>' | '>=' | '<' | '<='

export interface FonteCriterio { titulo: string; pagina: string; url?: string }
export interface CriterioTratamento {
  id: string
  rotulo: string
  /** chave do valor medido em `ValoresMedidos` */
  medida: string
  operador: Operador
  limite: number
  unidade: string
  /** como o limite aparece escrito ("> 10°") */
  limiteTexto: string
  fonte: { pagina: string }
  opcional?: boolean
}
export interface ConjuntoCriterios {
  id: string
  /** nome curto da fonte, usado na frase e no prontuário */
  nome: string
  fonte: FonteCriterio
  /** em que situação os limites valem (dito na caixa) */
  aplicacao: string
  criterios: CriterioTratamento[]
}
export type ValoresMedidos = Record<string, number | undefined>

export interface LinhaCriterio { criterio: CriterioTratamento; valor?: number; fora?: boolean; avaliado: boolean }
export interface ResultadoCriterios {
  conjunto: ConjuntoCriterios
  linhas: LinhaCriterio[]
  fora: CriterioTratamento[]
  /** medidas críticas ainda não marcadas */
  faltam: CriterioTratamento[]
  /** só os opcionais ficaram sem avaliar */
  semOpcionais: CriterioTratamento[]
  tendencia: 'dentro' | 'fora' | 'incompleta'
  frase: string
}

export const AVISO_CRITERIOS = 'Isto não tem valor de indicação. A decisão é avaliada caso a caso: idade, demanda funcional, lado dominante, qualidade óssea, lesões associadas, exame físico e preferência do paciente pesam tanto quanto a radiografia.'
export const SEM_FONTE_CRITERIOS = 'Critérios de tratamento: sem fonte cadastrada para este módulo'

const fora = (v: number, c: CriterioTratamento) => c.operador === '>' ? v > c.limite : c.operador === '>=' ? v >= c.limite : c.operador === '<' ? v < c.limite : v <= c.limite
const lista = (xs: string[]) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`
const minus = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

export function avaliarCriterios(conjunto: ConjuntoCriterios, valores: ValoresMedidos): ResultadoCriterios {
  const linhas: LinhaCriterio[] = conjunto.criterios.map((criterio) => {
    const v = valores[criterio.medida]
    const ok = typeof v === 'number' && Number.isFinite(v)
    return { criterio, valor: ok ? v : undefined, avaliado: ok, fora: ok ? fora(v, criterio) : undefined }
  })
  const foraDoLimite = linhas.filter((l) => l.fora).map((l) => l.criterio)
  const faltam = linhas.filter((l) => !l.avaliado && !l.criterio.opcional).map((l) => l.criterio)
  const semOpcionais = linhas.filter((l) => !l.avaliado && l.criterio.opcional).map((l) => l.criterio)
  let tendencia: ResultadoCriterios['tendencia'], frase: string
  if (faltam.length) {
    tendencia = 'incompleta'
    frase = `Faltam medidas para orientar: ${lista(faltam.map((c) => minus(c.rotulo)))}`
  } else if (foraDoLimite.length) {
    tendencia = 'fora'
    frase = `fora do limite (${lista(foraDoLimite.map((c) => minus(c.rotulo)))})`
  } else {
    tendencia = 'dentro'
    frase = 'os parâmetros medidos estão dentro dos limites'
  }
  return { conjunto, linhas, fora: foraDoLimite, faltam, semOpcionais, tendencia, frase }
}

/** Linha opcional do texto do prontuário; vazia quando a orientação está incompleta. */
export function linhaProntuarioCriterios(r: ResultadoCriterios | null | undefined): string {
  if (!r || r.tendencia === 'incompleta') return ''
  const pendentes = r.semOpcionais.length ? ` Sem avaliação de ${lista(r.semOpcionais.map((c) => minus(c.rotulo)))}.` : ''
  return `Pelos critérios de ${r.conjunto.nome}: ${r.frase}.${pendentes} ${r.conjunto.aplicacao} Sem indicação de tratamento automática.`
}

export function apresentarMedida(l: LinhaCriterio) {
  const volar = l.criterio.medida === 'tilt-dorsal' && l.valor !== undefined && l.valor < 0
  return volar ? { rotulo: 'Inclinação volar', valor: -l.valor! } : { rotulo: l.criterio.rotulo, valor: l.valor }
}

/** Referências descritivas. Nenhuma destas faixas ou margens entra na decisão AAOS/ASSH. */
export const REFERENCIAS_MEDIDAS_RD = {
  fonte: { titulo: 'Watson et al. (2016)', pagina: 'fig. 1 e tabelas 2–3', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4957423/' },
  medidas: {
    inclinacao: { rotulo: 'Inclinação radial', unidade: '°', intra: 0.80, inter: 0.66, margem: 6.78, referencia: REFERENCIAS_RADIO_DISTAL.inclinacaoRadialGraus },
    altura: { rotulo: 'Altura radial', unidade: 'mm', intra: 0.79, inter: 0.61, margem: 5.21, referencia: REFERENCIAS_RADIO_DISTAL.alturaRadialMm },
    variancia: { rotulo: 'Variância ulnar', unidade: 'mm', intra: 0.75, inter: 0.69, margem: 2.24, referencia: REFERENCIAS_RADIO_DISTAL.varianciaUlnarMm },
    volar: { rotulo: 'Inclinação volar', unidade: '°', intra: 0.89, inter: 0.93, margem: 7.75, referencia: REFERENCIAS_RADIO_DISTAL.tiltVolarGraus },
    degrau: { rotulo: 'Degrau', unidade: 'mm', intra: 0.54, inter: 0.31, margem: 1.06, referencia: null },
    afastamento: { rotulo: 'Afastamento', unidade: 'mm', intra: 0.56, inter: 0.30, margem: 1.94, referencia: null },
  },
} as const

/** Rádio distal: limites pós-redução de AAOS/ASSH 2020 (os mesmos de nucleo/condutaRadioDistal.ts). */
export const CRITERIOS_RADIO_DISTAL: ConjuntoCriterios = {
  id: 'radio-distal-aaos-2020',
  nome: 'AAOS/ASSH 2020',
  fonte: { titulo: 'AAOS/ASSH, Management of Distal Radius Fractures (2020)', pagina: '22–23',
    url: 'https://www.aaos.org/globalassets/quality-and-practice-resources/distal-radius/drfcpg.pdf#page=22' },
  aplicacao: 'Após redução de fratura aguda em adultos não geriátricos, em geral com menos de 65 anos nos estudos. A idade é uma aproximação da demanda funcional. Confira o deslocamento articular, pois o afastamento no RX é uma projeção.',
  criterios: [
    { id: 'tilt', rotulo: 'Inclinação dorsal', medida: 'tilt-dorsal', operador: '>', limite: 10, unidade: '°', limiteTexto: 'até 10° de inclinação dorsal', fonte: { pagina: '22–23' } },
    { id: 'degrau', rotulo: 'Degrau articular', medida: 'degrau-articular', operador: '>', limite: 2, unidade: 'mm', limiteTexto: 'até 2 mm', fonte: { pagina: '22–23' } },
    { id: 'gap', rotulo: 'Deslocamento (afastamento) articular', medida: 'gap-articular', operador: '>', limite: 2, unidade: 'mm', limiteTexto: 'até 2 mm', fonte: { pagina: '22–23' } },
    { id: 'encurtamento', rotulo: 'Encurtamento radial relativo', medida: 'encurtamento-relativo', operador: '>', limite: 3, unidade: 'mm', limiteTexto: 'até 3 mm', fonte: { pagina: '22–23' }, opcional: true },
  ],
}

export const CRITERIOS_PAREDE_TT: ConjuntoCriterios = {
  id: 'tt-parede-lateral', nome: 'AO/OTA 2018',
  fonte: { titulo: 'Ratanakornphan et al., Asian Biomed 2024. Espessura da parede lateral', pagina: '24, figura 1 e tabela 1',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10954081/' },
  aplicacao: 'AP calibrada, padrões 31A1 e 31A2. Confira o traço e a integridade da parede. A espessura isolada não define a estabilidade.',
  criterios: [{ id: 'parede', rotulo: 'Espessura da parede lateral', medida: 'parede-lateral', operador: '<=',
    limite: RF.paredeLateralHsuMm.valor, unidade: 'mm', limiteTexto: 'acima de 20,5 mm para parede competente', fonte: { pagina: '24, tabela 1' } }],
}

export const CRITERIOS_TAD_TT: ConjuntoCriterios = {
  id: 'tt-dhs-tad', nome: 'Baumgaertner et al. (1995)',
  fonte: { titulo: 'Baumgaertner et al., JBJS Am 1995. Distância ponta-ápice', pagina: '1058',
    url: 'https://pubmed.ncbi.nlm.nih.gov/7608228/' },
  aplicacao: 'DHS após a fixação, com correção de ampliação em AP e perfil. TAD maior que 25 mm se associa a maior risco de corte. Confira também a redução e a posição do parafuso.',
  criterios: [{ id: 'tad', rotulo: 'Distância ponta-ápice', medida: 'tad', operador: '>',
    limite: RF.tadClassicoMm.valor, unidade: 'mm', limiteTexto: 'até 25 mm', fonte: { pagina: '1058' } }],
}

/**
 * Transtrocantérica, caso do autor (pós-operatório): TAD de Baumgaertner. A fonte é o artigo (limiar clássico associado a
 * cut-out, o mesmo de nucleo/femurProximal.ts, `tadClassicoMm`); o texto do livro está em laudo/transtrocanterica.json
 * (Campbell 15, 60-3453). Páginas do artigo: 1058–1064. Fica com o selo "conferir" até o Tales revisar.
 */
export const CRITERIOS_TRANSTROCANTERICA_TAD: ConjuntoCriterios = {
  ...CRITERIOS_TAD_TT,
  id: 'transtrocanterica-baumgaertner-1995',
  nome: 'Baumgaertner 1995 (conferir)',
  fonte: { ...CRITERIOS_TAD_TT.fonte, pagina: '1058–1064' },
  aplicacao: 'A TAD exige o ápice anatômico no eixo do colo e ampliação corrigida nas duas vistas. Neste caso faltam o perfil e o ápice na AP.',
}

/** chave da tela (rota ou "rota:caso") → conjunto de critérios com fonte. Sem entrada: sem caixa. */
export const CRITERIOS_POR_CHAVE: Record<string, ConjuntoCriterios> = {
  ...CRITERIOS_DIAFISE,
  'radio-distal': CRITERIOS_RADIO_DISTAL,
  transtrocanterica: CRITERIOS_PAREDE_TT,
  'transtrocanterica:dhs-pos': CRITERIOS_TAD_TT,
  'transtrocanterica:esquerda-pos': CRITERIOS_TRANSTROCANTERICA_TAD,
}
export const criteriosDe = (chave: string): ConjuntoCriterios | null => CRITERIOS_POR_CHAVE[chave] ?? CRITERIOS_POR_CHAVE[chave.split(':')[0]] ?? null

/** A meta técnica dos fios usa duas alternativas. Não é um conjunto de limites de tratamento. */
export const FONTE_PENNOCK: FonteCriterio = {
  titulo: 'Pennock et al., J Pediatr Orthop 2014', pagina: '691–697', url: 'https://pubmed.ncbi.nlm.nih.gov/24590332/',
}

export function resumoPennock({ porMm, porFracao }: { porMm: boolean | null; porFracao: boolean | null }, calibrado: boolean) {
  if (porFracao) return 'Atinge a referência pela fração da largura.'
  if (calibrado && porMm) return 'Atinge a referência em milímetros.'
  if (porFracao === null) return 'Confira as bordas e os fios no foco.'
  if (!calibrado || porMm === null) return 'Abaixo de um terço. Confira o valor em mm com escala real.'
  return 'Abaixo das duas referências. Confira o foco nas duas incidências.'
}
