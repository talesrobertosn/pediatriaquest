/**
 * Caso REAL de Schatzker II (AP pré e pós-operatório do mesmo joelho). Coordenadas em px da imagem JPEG
 * convertida (900 × 1226 e 900 × 1228). A fíbula fica à DIREITA da imagem, então o lado lateral é o direito.
 * Na AP padrão (lado direito do paciente à esquerda de quem olha), isso indica joelho ESQUERDO; o artigo
 * não diz o lado, por isso o rótulo é "inferido pela fíbula".
 * Os marcos são leituras aproximadas feitas a olho na figura; os pontos de medida são arrastáveis na tela.
 */
import { dist, vec, type Vec } from '../nucleo/geometria'

export const CREDITO_SCHATZKER_REAL = 'Radiografia: Kitchen DS, Richards J, Smitham PJ, Atkins GJ, Solomon LB. J Clin Med 2022;11(1):138 (figura 1), CC BY 4.0, recortada'
export const URL_ARTIGO_SCHATZKER = 'https://www.mdpi.com/2077-0383/11/1/138'
export const URL_LICENCA_CC_BY = 'https://creativecommons.org/licenses/by/4.0/'

export const IMG_PRE = { arquivo: 'casos/joelho-schatzker2-ap-pre.jpg', largura: 900, altura: 1226 }
/**
 * O pós vem de outra radiografia (outra ampliação e um leve giro): a cortina do Conferir o alinha ao pré por dois
 * pares postos olhando as duas imagens (centro das espinhas tibiais e a cortical medial da diáfise). Só a tela.
 */
export const IMG_POS = { arquivo: 'casos/joelho-schatzker2-ap-pos.jpg', largura: 900, altura: 1228,
  alinhar: { nomes: ['centro das espinhas tibiais', 'cortical medial da tíbia'] as [string, string], pre: [vec(410, 595), vec(270, 1000)] as [Vec, Vec], pos: [vec(430, 560), vec(245, 1017)] as [Vec, Vec] } }

/** Beirada medial e lateral do planalto tibial, e côndilos femorais (referência do alargamento). */
export const PLANALTO_MED = vec(160, 652), PLANALTO_LAT = vec(712, 684)
export const CONDILO_MED = vec(125, 335), CONDILO_LAT = vec(695, 350)
/** Nível do planalto lateral íntegro e ponto mais afundado da superfície articular (padrão, arrastáveis). */
export const PONTO_NIVEL = vec(650, 649), PONTO_AFUNDADO = vec(650, 676)
export const LINHA_ARTICULAR_REF = { a: vec(560, 641), b: vec(712, 655) }
/** Traço de cisalhamento lateral: da superfície articular à cortical lateral. */
export const TRACO_CISALHAMENTO: Vec[] = [vec(615, 662), vec(640, 705), vec(655, 745)]
/** Área de afundamento (segmento articular impactado). */
export const AREA_AFUNDAMENTO: Vec[] = [vec(565, 646), vec(615, 656), vec(652, 668), vec(642, 694), vec(592, 692), vec(560, 668)]
/** Corticais lidas na imagem (lateral à direita). */
export const CORTICAL_LATERAL: Vec[] = [vec(705, 700), vec(660, 790), vec(615, 840), vec(588, 884), vec(558, 926), vec(520, 990), vec(498, 1058), vec(486, 1118), vec(480, 1226)]
export const CORTICAL_MEDIAL: Vec[] = [vec(172, 700), vec(205, 800), vec(240, 900), vec(260, 1000), vec(272, 1100), vec(280, 1226)]
/** Contorno da tíbia proximal usado para medir os parafusos. */
export const OSSO_REAL: Vec[] = [
  PLANALTO_MED, vec(350, 632), vec(400, 602), vec(480, 612), vec(560, 641), vec(615, 658), PLANALTO_LAT,
  ...CORTICAL_LATERAL.slice(0), vec(280, 1226), ...[...CORTICAL_MEDIAL].reverse().slice(1),
]
/** x da cortical lateral na altura y (interpolação linear da polilinha). */
export function corticalLateralX(y: number): number {
  const c = CORTICAL_LATERAL
  if (y <= c[0].y) return c[0].x
  for (let i = 1; i < c.length; i++) {
    if (y <= c[i].y) { const t = (y - c[i - 1].y) / (c[i].y - c[i - 1].y); return c[i - 1].x + t * (c[i].x - c[i - 1].x) }
  }
  return c[c.length - 1].x
}

/** mm por pixel pela largura do planalto (marcos medial e lateral) e a largura anatômica assumida. */
export const escalaPlanalto = (med: Vec, lat: Vec, larguraMm: number) => larguraMm / dist(med, lat)
/** Afundamento articular em mm: distância entre o nível íntegro e a superfície afundada. */
export const afundamentoMm = (nivel: Vec, afundado: Vec, mmPx: number) => dist(nivel, afundado) * mmPx
/** Alargamento do planalto: largura do planalto menos a dos côndilos femorais, em mm (limiar de atenção: 5 mm). */
export const alargamentoMm = (med: Vec, lat: Vec, femMed: Vec, femLat: Vec, mmPx: number) => (dist(med, lat) - dist(femMed, femLat)) * mmPx

/** Lado inferido pela posição da fíbula na AP padrão (o artigo não informa). */
export const LATERALIDADE_REAL = 'Esquerdo' as const

/** Descrição de um caso real do módulo de placa (o módulo é o mesmo para os dois casos). */
export interface CasoRealPlaca {
  id: 'real' | 'afundamento'
  /** identificador do caso no plano salvo (JSON) e prefixo das chaves da sessão */
  chavePlano: string
  sessao: string
  /** nome curto do caso, para o seletor, a faixa, o PNG e o relatório */
  nome: string
  img: { arquivo: string; largura: number; altura: number }
  /** pós-operatório real do mesmo joelho, quando a fonte publica */
  imgPos?: { arquivo: string; largura: number; altura: number; alinhar?: { nomes: [string, string]; pre: [Vec, Vec]; pos: [Vec, Vec] } }
  lateralidade: 'Esquerdo' | 'Direito'
  ladoInferido: boolean
  ladoNota: string
  marcos: { pl: Vec; pm: Vec; nivel: Vec; af: Vec; fl: Vec; fm: Vec }
  linhaArticular: { a: Vec; b: Vec }
  areaAfundamento: Vec[]
  traco?: Vec[]
  corticalLateral: Vec[]
  corticalMedial: Vec[]
  osso: Vec[]
  /** janela do desenho (px da imagem): x, y e largura; a altura vai até a borda de baixo */
  janela: { x: number; y: number; largura: number }
  rotulos: { linha: Vec; traco?: Vec; afundamento: Vec }
  descricao: string
  credito: { curto: string; exportacao: string; url: string; licenca: string; licencaUrl: string; autoria: string; obra: string }
}

export const CASO_KITCHEN: CasoRealPlaca = {
  id: 'real', chavePlano: 'schatzker-real', sessao: 'placa:real', nome: 'Schatzker II',
  img: IMG_PRE, imgPos: IMG_POS,
  lateralidade: LATERALIDADE_REAL, ladoInferido: true, ladoNota: 'inferido pela fíbula',
  marcos: { pl: PLANALTO_LAT, pm: PLANALTO_MED, nivel: PONTO_NIVEL, af: PONTO_AFUNDADO, fl: CONDILO_LAT, fm: CONDILO_MED },
  linhaArticular: LINHA_ARTICULAR_REF, areaAfundamento: AREA_AFUNDAMENTO, traco: TRACO_CISALHAMENTO,
  corticalLateral: CORTICAL_LATERAL, corticalMedial: CORTICAL_MEDIAL, osso: OSSO_REAL,
  janela: { x: 60, y: 300, largura: 800 },
  rotulos: { linha: vec(560, 630), traco: vec(662, 760), afundamento: vec(560, 712) },
  descricao: 'Radiografia real em AP de um joelho com fratura de Schatzker II (cisalhamento lateral com afundamento), sem identificação. A fratura já está na imagem. A fíbula fica à direita da imagem, então o lado lateral é o da direita; na AP padrão isso indica joelho esquerdo (o artigo não informa o lado). As marcações (traço, área afundada, corticais) são leituras aproximadas.',
  credito: {
    curto: 'RX: Kitchen et al. 2022, CC BY 4.0', exportacao: CREDITO_SCHATZKER_REAL, url: URL_ARTIGO_SCHATZKER,
    licenca: 'CC BY 4.0', licencaUrl: URL_LICENCA_CC_BY,
    autoria: 'Kitchen DS, Richards J, Smitham PJ, Atkins GJ, Solomon LB', obra: 'J Clin Med 2022;11(1):138 (figura 1), recortada',
  },
}
