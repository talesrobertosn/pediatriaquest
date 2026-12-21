/**
 * Fraturas dos metacarpos e das falanges do adulto: funções puras de medida (sem interface), definidas só
 * pelos pontos marcados.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN quando não calibrado: o campo
 * em mm sai NaN e o em px continua valendo). Ângulos em graus. O eixo do osso é orientado de `prox` para
 * `dist`. Entrada degenerada devolve NaN, nunca lança. A rotação NÃO é medida na radiografia: só o checklist
 * clínico é contado.
 *
 * Especificação: coordenacao/ESPECIFICACOES/metacarpos-falanges.md, seção 5 (arquivo previsto lá como mao.ts).
 * Reaproveitadas (importe dos módulos de origem, sem duplicar): `anguloEntreEixoELinha` (supracondiliana.ts);
 * `degrauEGap`, `compararContralateral` e `corticaisProximais` (radioDistal.ts); `distanciaAReta`
 * (olecrano.ts); `fracaoSuperficie` (calcaneo.ts). Nenhum valor clínico é limite de decisão: ver
 * REFERENCIAS_MAO_FRATURAS e `referenciaAngulacao`.
 */
import { anguloEntreRetas, dist, norma, sub, type Vec } from './geometria'
import { distanciaAReta } from './olecrano'
import type { PxMm } from './radioDistal'

export type { Eixo, PxMm } from './radioDistal'

/** Dedo da mão: 1 = polegar a 5 = mínimo. */
export type Dedo = 1 | 2 | 3 | 4 | 5

/** Uma faixa citada por uma fonte; `min` e `max` ausentes quando a fonte só descreve em texto. */
export interface FaixaFonte {
  fonte: string
  texto: string
  min?: number
  max?: number
}

/**
 * Valores de referência citados na especificação. NÃO são limites de decisão: o app só os mostra ao lado da
 * medida, com a fonte e o selo "conferir". `valor: null` = sem valor único (fontes divergem) ou sem fonte
 * confirmada; nos casos de divergência, `faixas` lista cada fonte.
 */
export const REFERENCIAS_MAO_FRATURAS = {
  encurtamentoDiafiseMm: {
    valor: null,
    faixa: null,
    faixas: [
      { fonte: 'GR7 p. 236 e 237 (sem pseudogarra)', min: 2, max: 5 },
      { fonte: 'RW45', min: 5, max: 6 },
    ],
    fonte: 'GR7 e RW45 divergem',
    revisado: false,
  },
  encurtamentoMetodoCabecasVizinhasMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (reta das cabeças vizinhas no PA)', revisado: false },
  rotacaoToleradaGraus: { valor: null, faixa: null, fonte: 'GR7: rotação não se tolera e não remodela; RW45: acima de 10 ou cruzamento é contraindicação relativa ao tratamento sem cirurgia', revisado: false },
  rotacaoCincoGrausUmCentimetroEMeio: { valor: null, faixa: null, fonte: 'sem fonte confirmada (a regra de 5 graus = 1,5 cm na ponta não está no GR7)', revisado: false },
  falangeProximalApiceVolarPerdaMovimentoGraus: { valor: 25, faixa: null, fonte: 'GR7 p. 265 (25 ou mais de ápice volar na base, não corrigidos, levam à perda de movimento)', revisado: false },
  falangeProximalConsolidacaoViciosaPseudogarraGraus: { valor: null, faixa: [25, 30], fonte: 'GR7 p. 266 (consolidação viciosa acima de 25 a 30 dá pseudogarra)', revisado: false },
  falangeProximalAngulacaoProvasGraus: { valor: null, faixa: null, fonte: 'sem fonte confirmada ("10 coronal e 20 a 25 sagital" que circulam nas provas não estão no GR7)', revisado: false },
  vaheyDeficitExtensorGrausPorMm: { valor: 12, faixa: null, fonte: 'Vahey et al., 1998, p. 673 (cadáver), ápice volar de 16, 27 e 46 deu déficit de 10, 24 e 66 graus', revisado: false },
  osteotomiaEncurtamentoInaceitavelMm: { valor: 3, faixa: null, fonte: 'GR7 p. 267 (acima de 3 mm inaceitável na osteotomia)', revisado: false },
  bennettFragmentoPercentual: { valor: null, faixa: [15, 20], fonte: 'GR7 p. 272 (fragmento menor que 15 a 20% da superfície: redução fechada e pinos)', revisado: false },
  bennettDegrauArticularMm: { valor: 2, faixa: null, fonte: 'GR7 p. 274 (degrau articular maior que 2 mm é ponto crítico para operar)', revisado: false },
  epibasalAngulacaoGraus: { valor: 30, faixa: null, fonte: 'GR7 p. 272 (até 30)', revisado: false },
  polegarAngulacaoFrontalGraus: { valor: null, faixa: [15, 20], fonte: 'GR7 p. 270 (menos de 15 a 20 no plano frontal)', revisado: false },
  polegarAngulacaoLateralGraus: { valor: null, faixa: [20, 30], fonte: 'GR7 p. 270 (menos de 20 a 30 no plano lateral)', revisado: false },
  tracoMinimoDiametrosOsso: { valor: null, faixa: [2, 3], fonte: 'GR7 p. 240 e 242 (no mínimo 2 vezes o diâmetro do osso; o autor prefere 3)', revisado: false },
  furoBordaDiametrosParafuso: { valor: 2, faixa: null, fonte: 'GR7 p. 240 e 242 (pelo menos 2 diâmetros do parafuso da borda)', revisado: false },
  fioAnguloMaximoComEixoGraus: { valor: 30, faixa: null, fonte: 'GR7, falange transversa (página não anotada no resumo: conferir)', revisado: false },
  placaCorticaisMinimoPorLado: { valor: 4, faixa: null, fonte: 'GR7, método do autor (página não anotada no resumo: conferir)', revisado: false },
  imobilizacaoMaximaSemanas: { valor: 4, faixa: null, fonte: 'GR7 p. 249 (acima de 4 semanas piora o movimento)', revisado: false },
} as const

const NAO_NUM = Number.NaN

/** Ângulo agudo (0 a 90) entre as retas dos dois fragmentos (prox A-B e dist A-B). NaN se alguma reta é nula. */
export function anguloEntreFragmentos(proxA: Vec, proxB: Vec, distA: Vec, distB: Vec): number {
  const p = sub(proxB, proxA)
  const d = sub(distB, distA)
  if (!(norma(p) > 0) || !(norma(d) > 0)) return NAO_NUM
  return anguloEntreRetas(p, d)
}

/** Comprimento do osso, da base à cabeça (px e mm). */
export function comprimentoOsso(base: Vec, cabeca: Vec, mmPx: number): PxMm {
  const px = dist(base, cabeca)
  return { px, mm: px * mmPx }
}

/** Déficit extensor da IFP estimado por VAHEY 1998 (cadáver): 12 graus por mm de encurtamento (negativo conta como 0). NaN propaga. */
export function deficitExtensorVahey(encurtamentoMm: number): number {
  return 12 * Math.max(0, encurtamentoMm)
}

/** Comprimento do traço sobre a largura do osso (adimensional). NaN se a largura é nula. */
export function razaoTracoDiametro(tracoA: Vec, tracoB: Vec, larguraA: Vec, larguraB: Vec): number {
  const l = dist(larguraA, larguraB)
  if (!(l > 0) || !Number.isFinite(l)) return NAO_NUM
  return dist(tracoA, tracoB) / l
}

/** Distância do furo à borda (reta a-b) em diâmetros do parafuso. NaN sem calibração, com borda nula ou diâmetro não positivo. */
export function distanciaBordaEmDiametros(furo: Vec, bordaA: Vec, bordaB: Vec, diametroParafusoMm: number, mmPx: number): number {
  if (!(diametroParafusoMm > 0)) return NAO_NUM
  return distanciaAReta(furo, bordaA, bordaB, mmPx).mm / diametroParafusoMm
}

const SEM_NUMERO_COLO = 'sem número para o colo'

function f(fonte: string, texto: string, min?: number, max?: number): FaixaFonte {
  const r: FaixaFonte = { fonte, texto }
  if (min !== undefined) r.min = min
  if (max !== undefined) r.max = max
  return r
}

/**
 * Faixas citadas pelas fontes para a angulação sagital do colo ou da diáfise do metacarpo de cada dedo. É
 * tabela de dados com a fonte (GR7 p. 233, 235, 236, 237, 241; RW45), nunca "aceitável" ou "não aceitável".
 * Para o polegar (1), as faixas de GR7 p. 270 e 272 valem para o osso todo (a spec não separa colo e diáfise).
 */
export function referenciaAngulacao(dedo: Dedo, local: 'colo' | 'diafise'): { faixas: FaixaFonte[] } {
  if (dedo === 1) {
    return {
      faixas: [
        f('GR7 p. 270', 'polegar aceita menos de 15 a 20 graus no plano frontal', 15, 20),
        f('GR7 p. 270', 'polegar aceita menos de 20 a 30 graus no plano lateral', 20, 30),
        f('GR7 p. 272', 'epibasal até 30 graus', undefined, 30),
      ],
    }
  }
  if (local === 'colo') {
    if (dedo === 2 || dedo === 3) {
      return { faixas: [f('GR7 p. 233 e 235', 'até 10 a 15 graus', 10, 15), f('RW45', SEM_NUMERO_COLO)] }
    }
    if (dedo === 4) {
      return { faixas: [f('GR7 p. 235', '30 a 40 graus', 30, 40), f('RW45', SEM_NUMERO_COLO)] }
    }
    return {
      faixas: [
        f('GR7 p. 235', '50 a 60 graus (método do autor)', 50, 60),
        f('GR7 p. 235', 'até 40 graus em quem usa muito a preensão', undefined, 40),
        f('GR7 p. 237', 'ponto crítico: operar acima de 60 graus no perfil, mal rotação ou pseudogarra', 60, undefined),
        f('RW45', 'até 50 graus; operam acima de 50', undefined, 50),
      ],
    }
  }
  if (dedo === 2 || dedo === 3) {
    return {
      faixas: [
        f('GR7 p. 236', 'redução necessária para qualquer angulação'),
        f('GR7 p. 241', 'redução aberta se o residual passa de 10 graus', 10, undefined),
        f('RW45', 'tolerância sagital de 10 graus', undefined, 10),
      ],
    }
  }
  if (dedo === 4) {
    return {
      faixas: [
        f('GR7 p. 236', 'redução necessária acima de 20 graus', 20, undefined),
        f('GR7 p. 241', 'redução aberta de 20 a 30 graus', 20, 30),
        f('RW45', 'tolerância sagital de cerca de 25 graus', 25, 25),
      ],
    }
  }
  return {
    faixas: [
      f('GR7 p. 236', 'redução necessária acima de 30 graus', 30, undefined),
      f('GR7 p. 241', 'redução aberta de 30 a 40 graus', 30, 40),
      f('RW45', 'tolerância sagital até 45 graus', undefined, 45),
    ],
  }
}

/** Conta os itens clínicos de rotação marcados (true = sim, null = não sei). A rotação nunca é medida na radiografia. */
export function contarRotacaoClinica(c: {
  sobreposicao: boolean | null
  planoUnhas: boolean | null
  naoApontaEscafoide: boolean | null
}): { sim: number; desconhecidos: number } {
  const itens = [c.sobreposicao, c.planoUnhas, c.naoApontaEscafoide]
  return { sim: itens.filter((x) => x === true).length, desconhecidos: itens.filter((x) => x === null).length }
}
