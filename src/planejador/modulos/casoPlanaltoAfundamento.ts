/**
 * Caso REAL 2: fratura do planalto tibial lateral com afundamento, joelho ESQUERDO em AP (marcador "L" na
 * própria imagem; a fíbula à direita da imagem confirma: o lado lateral é o da direita).
 * Fonte: Wikimedia Commons, "Lateral Tibial Plateau fracture XRay with Depression 2.jpg", de LottieLattes,
 * CC BY-SA 4.0. Imagem inteira (1643 × 1195), sem recorte; só os metadados do arquivo foram retirados.
 * A fonte não informa a classificação de Schatzker: o módulo não classifica o caso.
 * Coordenadas em px da imagem, lidas a olho com grade sobre a radiografia (leituras aproximadas); os
 * pontos de medida são arrastáveis na tela.
 */
import { vec, type Vec } from '../nucleo/geometria'
import type { CasoRealPlaca } from './casoSchatzkerReal'

export const URL_COMMONS_AFUNDAMENTO = 'https://commons.wikimedia.org/wiki/File:Lateral_Tibial_Plateau_fracture_XRay_with_Depression_2.jpg'
export const URL_LICENCA_CC_BY_SA = 'https://creativecommons.org/licenses/by-sa/4.0/'
export const CREDITO_AFUNDAMENTO = 'Radiografia: LottieLattes, "Lateral Tibial Plateau fracture XRay with Depression 2", Wikimedia Commons, CC BY-SA 4.0'

const PL = vec(1034, 692), PM = vec(432, 748)
/** Cortical lateral da tíbia (direita da imagem), do rebordo lateral até a borda de baixo. */
const CORTICAL_LATERAL: Vec[] = [
  vec(1036, 700), vec(1040, 760), vec(1032, 812), vec(1004, 866), vec(964, 932), vec(932, 984), vec(906, 1040), vec(889, 1100), vec(880, 1195),
]
const CORTICAL_MEDIAL: Vec[] = [vec(438, 790), vec(470, 860), vec(510, 920), vec(545, 975), vec(575, 1040), vec(595, 1110), vec(605, 1195)]
/** Superfície articular da tíbia, de medial para lateral (inclui as eminências e o segmento afundado). */
const SUPERFICIE: Vec[] = [
  PM, vec(500, 742), vec(580, 738), vec(630, 722), vec(668, 700), vec(700, 712), vec(760, 700), vec(800, 704),
  vec(845, 716), vec(880, 724), vec(920, 714), vec(945, 700), vec(990, 690), PL,
]

export const CASO_AFUNDAMENTO: CasoRealPlaca = {
  id: 'afundamento', chavePlano: 'planalto-lateral-afundamento', sessao: 'placa:afundamento', nome: 'fratura do planalto lateral com afundamento',
  img: { arquivo: 'casos/joelho-planalto-lateral-afundamento-ap.jpg', largura: 1643, altura: 1195 },
  lateralidade: 'Esquerdo', ladoInferido: false, ladoNota: 'marcador "L" da imagem',
  marcos: { pl: PL, pm: PM, nivel: vec(880, 703), af: vec(880, 723), fl: vec(966, 500), fm: vec(355, 480) },
  linhaArticular: { a: vec(800, 704), b: vec(1030, 690) },
  areaAfundamento: [vec(840, 708), vec(880, 714), vec(922, 706), vec(930, 722), vec(882, 734), vec(842, 726)],
  corticalLateral: CORTICAL_LATERAL, corticalMedial: CORTICAL_MEDIAL,
  osso: [...SUPERFICIE, ...CORTICAL_LATERAL, ...[...CORTICAL_MEDIAL].reverse()],
  janela: { x: 300, y: 400, largura: 860 },
  rotulos: { linha: vec(840, 688), afundamento: vec(790, 742) },
  descricao: 'Radiografia real em AP de um joelho esquerdo (marcador "L" da imagem) com fratura do planalto tibial lateral e afundamento da superfície articular, sem identificação. A fonte não informa a classificação nem o tratamento, e não há pós-operatório publicado. As marcações (área afundada, corticais) são leituras aproximadas.',
  credito: {
    curto: 'RX: LottieLattes, Wikimedia Commons, CC BY-SA 4.0', exportacao: CREDITO_AFUNDAMENTO, url: URL_COMMONS_AFUNDAMENTO,
    licenca: 'CC BY-SA 4.0', licencaUrl: URL_LICENCA_CC_BY_SA,
    autoria: 'LottieLattes', obra: '"Lateral Tibial Plateau fracture XRay with Depression 2", Wikimedia Commons, imagem inteira',
  },
}
