/**
 * Implantes convencionais (AO clássico, aço ou titânio, sem bloqueio): placas DCP, LC-DCP, 1/3 de cano, semitubular e
 * de reconstrução; parafusos cortical, esponjoso, maleolar e canulados. Dados puros, com a fonte de CADA campo.
 *
 * Regras (pedido do Tales, 16/12/2026: "placas que não existem" nunca mais):
 * - todo número tem fonte (livro ou catálogo com página) ou é uma conta declarada a partir de números com fonte;
 * - o que nenhuma fonte consultada publica fica `null` com estado 'nao-publicado' (a tela mostra "não publicado");
 * - fonte secundária (Wheeless, não é fabricante) entra com o selo "conferir";
 * - quando duas fontes divergem, as duas ficam registradas em `nota` e o valor usado é dito.
 *
 * Páginas: "PDF p." conta a capa como 1; a página impressa vem entre parênteses quando difere.
 */

export type TipoFonte = 'livro' | 'fabricante' | 'secundaria'
export interface Fonte { id: string; titulo: string; tipo: TipoFonte; url?: string }

export const FONTES = {
  ao: { id: 'ao', tipo: 'livro', titulo: 'AO Principles of Fracture Management, 3ª ed. (Buckley, Moran, Apivatthakakul)' },
  st: { id: 'st', tipo: 'livro', titulo: 'Skeletal Trauma, 5ª ed. (Browner)' },
  tabelaSynthes: { id: 'tabelaSynthes', tipo: 'fabricante', titulo: 'Synthes, Screws, Drill Bits and Taps (GP0644-C, 2002)',
    url: 'https://cdn.shopify.com/s/files/1/0272/5095/0247/files/Synthes_screw_reference_chart.pdf' },
  pequenos: { id: 'pequenos', tipo: 'fabricante', titulo: 'Synthes, Small Fragment LCP, técnica cirúrgica (2002)',
    url: 'https://rch.org.au/uploadedFiles/Main/Content/ortho/LCP_Small_Fragment.pdf' },
  grandes: { id: 'grandes', tipo: 'fabricante', titulo: 'Synthes, Large Fragment LCP, técnica cirúrgica (2003)',
    url: 'https://rch.org.au/uploadedFiles/Main/Content/ortho/LCP_Large_Fragment.pdf' },
  canulados: { id: 'canulados', tipo: 'fabricante', titulo: 'Synthes, Cannulated Screws 3.0 a 7.3, técnica 036.000.094 (2006)',
    url: 'https://rch.org.au/uploadedFiles/Main/Content/ortho/Cannulated_Screws_3_0-4_0-4_5-6_5-7_3mm_Flyer.pdf' },
  synthesVet: { id: 'synthesVet', tipo: 'fabricante', titulo: 'DePuy Synthes Vet, Sistema para pequeños fragmentos 2.7 y 3.5 (0X6.000.995)',
    url: 'https://sectorteruel.salud.aragon.es/documentos/quiroenf/TRAUMATOLOGIA/TECNICAS%20QUIRURGICAS/SYNTHES%20TQ/PLACAS/PEQUENOS%20FRAGMENTOS/pequenos%20fragmentos.pdf' },
  wDcp35: { id: 'wDcp35', tipo: 'secundaria', titulo: 'Wheeless, Dynamic Compression Plates 3.5 mm', url: 'https://www.wheelessonline.com/bones/humerus/dynamic-compression-plates-dcp-3-5-mm/' },
  wLcdcp45: { id: 'wLcdcp45', tipo: 'secundaria', titulo: 'Wheeless, LC-DCP 4.5 mm in pure titanium', url: 'https://www.wheelessonline.com/orthopaedics/lc-dcp-4-5-mm-in-pure-titanium/' },
  wTubo: { id: 'wTubo', tipo: 'secundaria', titulo: 'Wheeless, One-third tubular plates', url: 'https://www.wheelessonline.com/orthopaedics/one-third-tubular-plates/' },
  wSemi: { id: 'wSemi', tipo: 'secundaria', titulo: 'Wheeless, Semitubular plates', url: 'https://www.wheelessonline.com/bones/semitubular-plates/' },
  wRecon35: { id: 'wRecon35', tipo: 'secundaria', titulo: 'Wheeless, Reconstruction plates 3.5 mm', url: 'https://www.wheelessonline.com/bones/humerus/reconstruction-plates-3-5-mm/' },
  wRecon45: { id: 'wRecon45', tipo: 'secundaria', titulo: 'Wheeless, Reconstruction plates 4.5 mm', url: 'https://www.wheelessonline.com/bones/reconstruction-plates-4-5-mm/' },
  wCortex35: { id: 'wCortex35', tipo: 'secundaria', titulo: 'Wheeless, Cortex screw 3.5 mm', url: 'https://www.wheelessonline.com/bones/cortex-screw-3-5-mm/' },
} as const satisfies Record<string, Fonte>
export type IdFonte = keyof typeof FONTES

export interface Ref { fonte: IdFonte; pagina: string }
/** fonte: o número está escrito na fonte; conta: calculado de números com fonte (a conta vai em `nota`); nao-publicado: nenhuma fonte consultada dá. */
export type Estado = 'fonte' | 'conta' | 'nao-publicado'
export interface Campo<T> { valor: T | null; estado: Estado; refs: Ref[]; nota?: string }

const F = <T,>(valor: T, ...refs: Ref[]): Campo<T> => ({ valor, estado: 'fonte', refs })
const Fn = <T,>(valor: T, nota: string, ...refs: Ref[]): Campo<T> => ({ valor, estado: 'fonte', refs, nota })
const C = <T,>(valor: T, nota: string, ...refs: Ref[]): Campo<T> => ({ valor, estado: 'conta', refs, nota })
const NP = <T,>(nota?: string): Campo<T> => ({ valor: null, estado: 'nao-publicado', refs: [], nota })
const r = (fonte: IdFonte, pagina: string): Ref => ({ fonte, pagina })

/** Um campo pede "conferir" quando não tem número, quando é conta ou quando só uma fonte secundária o sustenta. */
export const pedeConferir = (c: Campo<unknown>) => c.estado !== 'fonte' || c.refs.every((x) => FONTES[x.fonte].tipo === 'secundaria')

/* ================================================================== onde se aplica */

export type Funcao = 'compressão' | 'neutralização' | 'ponte' | 'antideslizante' | 'suporte' | 'banda de tensão' | 'tração (lag)' | 'posição' | 'parafuso de placa'
export type Osso = 'antebraço' | 'úmero' | 'fêmur' | 'tíbia' | 'fíbula e maléolo lateral' | 'maléolo medial' | 'clavícula' | 'escápula' | 'olécrano' | 'pelve e acetábulo' | 'úmero distal' | 'colo do fêmur' | 'planalto tibial' | 'tornozelo (sindesmose)'
export const OSSOS: readonly Osso[] = ['antebraço', 'úmero', 'fêmur', 'tíbia', 'fíbula e maléolo lateral', 'maléolo medial', 'tornozelo (sindesmose)', 'clavícula', 'escápula', 'olécrano', 'úmero distal', 'pelve e acetábulo', 'colo do fêmur', 'planalto tibial']

export interface Uso { osso: Osso; situacao: string; funcao: Funcao[]; corticais?: string; ref: Ref }
export interface Contra { texto: string; ref: Ref }

/* ================================================================== parafusos */

export type IdParafuso = 'cortical27' | 'cortical35' | 'esponjoso40' | 'cortical45' | 'maleolar45' | 'esponjoso65' | 'canulado40' | 'canulado45' | 'canulado65' | 'canulado70' | 'canulado73'

export interface ParafusoConv {
  id: IdParafuso
  nome: string
  formal: string
  grupo: 'pequenos fragmentos' | 'grandes fragmentos' | 'canulado'
  roscaMm: Campo<number>
  almaMm: Campo<number>
  cabecaMm: Campo<number>
  brocaRoscaMm: Campo<number>
  brocaDeslizamentoMm: Campo<number>
  machoMm: Campo<number>
  passoMm: Campo<number>
  fioGuiaMm?: Campo<number>
  roscaParcialMm?: Campo<number[]>
  /** comprimentos (mm) do conjunto do fabricante, crescentes */
  comprimentosMm: Campo<number[]>
  chave: Campo<string>
  arruelaMm?: Campo<number>
  usos: Uso[]
  quandoNao: Contra[]
}

const faixa = (de: number, ate: number, passo: number) => Array.from({ length: Math.round((ate - de) / passo) + 1 }, (_, i) => de + i * passo)
const TABELA = r('tabelaSynthes', 'PDF p. 2')
const PEQ_PARAF = r('pequenos', 'PDF p. 21')
const GRA_PARAF = r('grandes', 'PDF p. 22')
const CAN_P5 = r('canulados', 'PDF p. 5')
const CAN_P9 = r('canulados', 'PDF p. 9')

export const PARAFUSOS: readonly ParafusoConv[] = [
  {
    id: 'cortical27', nome: 'Cortical 2,7', formal: 'parafuso cortical de 2,7 mm', grupo: 'pequenos fragmentos',
    roscaMm: F(2.7, TABELA), almaMm: NP(), cabecaMm: NP(), brocaRoscaMm: F(2.0, TABELA), brocaDeslizamentoMm: F(2.7, TABELA), machoMm: F(2.7, TABELA), passoMm: NP(),
    comprimentosMm: Fn([...faixa(10, 38, 2), ...faixa(40, 55, 5)], 'faixas do conjunto: 10 a 38 de 2 em 2 mm; 40 a 55 de 5 em 5 mm', PEQ_PARAF),
    chave: F('hexagonal 2,5 mm (ou T8)', TABELA),
    usos: [
      { osso: 'fíbula e maléolo lateral', situacao: 'Fragmento pequeno do maléolo lateral: dois corticais 2,7 como tração', funcao: ['tração (lag)'], ref: r('ao', 'PDF p. 971 (impressa 951)') },
      { osso: 'escápula', situacao: 'Acrômio, espinha ou coracoide: miniplacas e parafusos 2,7', funcao: ['parafuso de placa'], ref: r('ao', 'PDF p. 586 (impressa 566)') },
    ],
    quandoNao: [{ texto: 'Em cortical dura de adulto jovem, use o macho: a cabeça dos menores (2,7 e 3,5) pode quebrar com torque alto.', ref: r('ao', 'PDF p. 198 (impressa 178)') }],
  },
  {
    id: 'cortical35', nome: 'Cortical 3,5', formal: 'parafuso cortical de 3,5 mm', grupo: 'pequenos fragmentos',
    roscaMm: F(3.5, TABELA), almaMm: F(2.4, r('wCortex35', 'página única')), cabecaMm: NP(), brocaRoscaMm: F(2.5, TABELA), brocaDeslizamentoMm: F(3.5, TABELA), machoMm: F(3.5, TABELA), passoMm: NP(),
    comprimentosMm: Fn([...faixa(10, 38, 2), ...faixa(40, 60, 5)], 'faixas do conjunto: 10 a 38 de 2 em 2 mm; 40 a 60 de 5 em 5 mm', PEQ_PARAF),
    chave: F('hexagonal 2,5 mm', TABELA),
    usos: [
      { osso: 'antebraço', situacao: 'Parafuso de placa na LC-DCP do antebraço', funcao: ['parafuso de placa'], ref: r('ao', 'PDF p. 199 (impressa 179)') },
      { osso: 'fíbula e maléolo lateral', situacao: 'Traço oblíquo curto da fíbula: tração e depois placa de proteção', funcao: ['tração (lag)'], ref: r('ao', 'PDF p. 972 (impressa 952)') },
      { osso: 'tornozelo (sindesmose)', situacao: 'Parafuso de posição da sindesmose, 3,5 ou 4,5, com macho na fíbula e na tíbia', funcao: ['posição'], ref: r('ao', 'PDF p. 975 (impressa 955)') },
      { osso: 'planalto tibial', situacao: 'Parafusos de tração 3,5 ou 4,5 em jangada sob o osso subcondral', funcao: ['tração (lag)', 'suporte'], ref: r('ao', 'PDF p. 902 (impressa 882)') },
    ],
    quandoNao: [{ texto: 'Em cortical dura de adulto jovem, use o macho: a cabeça dos menores (2,7 e 3,5) pode quebrar com torque alto.', ref: r('ao', 'PDF p. 198 (impressa 178)') }],
  },
  {
    id: 'esponjoso40', nome: 'Esponjoso 4,0', formal: 'parafuso de osso esponjoso de 4,0 mm (rosca parcial ou total)', grupo: 'pequenos fragmentos',
    roscaMm: F(4.0, TABELA), almaMm: NP(), cabecaMm: NP(), brocaRoscaMm: F(2.5, TABELA), brocaDeslizamentoMm: NP('a tabela traz "---": a haste lisa da rosca parcial faz o deslizamento'), machoMm: F(4.0, TABELA), passoMm: NP(),
    roscaParcialMm: NP('o comprimento da rosca parcial não é cotado nas fontes consultadas'),
    comprimentosMm: Fn([...faixa(10, 28, 2), ...faixa(30, 60, 5)], 'rosca total: 10 a 28 de 2 em 2 e 30 a 60 de 5 em 5 mm; rosca parcial: 10 a 28 e 30 a 50', PEQ_PARAF),
    chave: F('hexagonal 2,5 mm', TABELA),
    usos: [
      { osso: 'maléolo medial', situacao: 'Dois esponjosos 4,0 de tração, paralelos, com a rosca no osso denso da metáfise (cerca de 40 mm)', funcao: ['tração (lag)'], ref: r('st', 'PDF p. 2486 (impressa 2237)') },
      { osso: 'fíbula e maléolo lateral', situacao: 'Maléolo lateral: esponjoso 4,0 de rosca parcial como tração', funcao: ['tração (lag)'], ref: r('ao', 'PDF p. 971 (impressa 951)') },
      { osso: 'tíbia', situacao: 'Fragmento de Volkmann grande, de frente para trás ou de trás para frente', funcao: ['tração (lag)'], ref: r('ao', 'PDF p. 972 (impressa 952)') },
      { osso: 'escápula', situacao: 'Colo da escápula com desvio: esponjosos 4,0 de rosca parcial', funcao: ['tração (lag)'], ref: r('ao', 'PDF p. 586 (impressa 566)') },
    ],
    quandoNao: [
      { texto: 'Se a rosca cruza o traço, a compressão se perde: a rosca toda fica no fragmento oposto.', ref: r('st', 'PDF p. 301 (impressa 253)') },
      { texto: 'Volkmann pequeno demais para a rosca: use cortical 3,5 com orifício de deslizamento.', ref: r('ao', 'PDF p. 972 (impressa 952)') },
    ],
  },
  {
    id: 'cortical45', nome: 'Cortical 4,5', formal: 'parafuso cortical de 4,5 mm', grupo: 'grandes fragmentos',
    roscaMm: F(4.5, r('ao', 'PDF p. 194 (impressa 174)'), TABELA), almaMm: F(3.0, r('ao', 'PDF p. 194 (impressa 174)')), cabecaMm: NP(),
    brocaRoscaMm: F(3.2, TABELA), brocaDeslizamentoMm: F(4.5, TABELA), machoMm: F(4.5, TABELA), passoMm: F(1.75, r('ao', 'PDF p. 194 (impressa 174)')),
    comprimentosMm: Fn(faixa(14, 70, 2), 'conjunto: 14 a 70 de 2 em 2 mm', GRA_PARAF),
    chave: F('hexagonal 3,5 mm', TABELA),
    usos: [
      { osso: 'úmero', situacao: 'Parafuso de placa da LC-DCP 4,5', funcao: ['parafuso de placa'], ref: r('ao', 'PDF p. 208 (impressa 188)') },
      { osso: 'tíbia', situacao: 'Parafuso de tração com orifício de deslizamento a 90° do traço', funcao: ['tração (lag)'], ref: r('ao', 'PDF p. 200 (impressa 180)') },
      { osso: 'tornozelo (sindesmose)', situacao: 'Parafuso de posição da sindesmose, 3,5 ou 4,5', funcao: ['posição'], ref: r('ao', 'PDF p. 975 (impressa 955)') },
    ],
    quandoNao: [{ texto: 'Um parafuso de tração sozinho não segura a rotação: use dois, bem afastados.', ref: r('ao', 'PDF p. 197 (impressa 177)') }],
  },
  {
    id: 'maleolar45', nome: 'Maleolar 4,5', formal: 'parafuso maleolar de 4,5 mm', grupo: 'grandes fragmentos',
    roscaMm: F(4.5, TABELA), almaMm: NP(), cabecaMm: NP(), brocaRoscaMm: F(3.2, TABELA), brocaDeslizamentoMm: F(4.5, TABELA), machoMm: F(4.5, TABELA), passoMm: NP(),
    comprimentosMm: Fn(faixa(25, 70, 5), 'conjunto: 25 a 70 de 5 em 5 mm', GRA_PARAF),
    chave: F('hexagonal 3,5 mm', TABELA),
    usos: [{ osso: 'maléolo medial', situacao: 'Desenhado para a fratura do maléolo medial', funcao: ['tração (lag)'], ref: r('st', 'PDF p. 305 (impressa 257)') }],
    quandoNao: [],
  },
  {
    id: 'esponjoso65', nome: 'Esponjoso 6,5', formal: 'parafuso de osso esponjoso de 6,5 mm (rosca de 16 mm, 32 mm ou total)', grupo: 'grandes fragmentos',
    roscaMm: F(6.5, TABELA), almaMm: NP(), cabecaMm: NP(), brocaRoscaMm: F(3.2, TABELA),
    brocaDeslizamentoMm: Fn(4.5, 'só em osso duro (a tabela diz "in hard bone")', TABELA), machoMm: Fn(6.5, 'em osso duro', TABELA, r('st', 'PDF p. 308 (impressa 260)')), passoMm: NP(),
    roscaParcialMm: Fn([16, 32], 'há também a rosca total; a tabela de 2002 mostra ainda a de 24 mm', TABELA, GRA_PARAF),
    comprimentosMm: Fn(faixa(25, 110, 5), 'rosca de 16: 30 a 110; rosca de 32: 45 a 110; rosca total: 25 a 60; sempre de 5 em 5 mm', GRA_PARAF),
    chave: F('hexagonal 3,5 mm', TABELA), arruelaMm: F(13, GRA_PARAF),
    usos: [
      { osso: 'planalto tibial', situacao: 'Fratura articular parcial: rosca parcial 6,5 com arruela, a rosca toda no fragmento oposto', funcao: ['tração (lag)'], ref: r('ao', 'PDF p. 201 (impressa 181)') },
      { osso: 'fêmur', situacao: 'Nos furos das pontas da LC-DCP 4,5, em osso esponjoso', funcao: ['parafuso de placa'], ref: r('ao', 'PDF p. 208 (impressa 188)') },
    ],
    quandoNao: [
      { texto: 'Se a rosca cruza o traço, a compressão se perde.', ref: r('st', 'PDF p. 301 (impressa 253)') },
      { texto: 'Cortical fina: use arruela, senão a cabeça afunda.', ref: r('ao', 'PDF p. 201 (impressa 181)') },
    ],
  },
  ...([
    ['canulado40', '4,0', 4.0, 2.6, 1.25, 2.7, 4.0, NP<number>('a tabela traz "---"'), faixa(10, 72, 2), 'hexagonal 2,5 mm', 7.0],
    ['canulado45', '4,5', 4.5, 3.1, 1.6, 3.2, 4.5, Fn(4.5, 'em osso duro', TABELA), faixa(20, 80, 2), 'hexagonal 3,5 mm', 10.0],
    ['canulado65', '6,5', 6.5, 4.8, 2.8, 5.0, 7.3, Fn(7.3, 'em osso duro', TABELA), faixa(20, 150, 5), 'hexagonal 4,0 mm', 13.0],
    ['canulado70', '7,0', 7.0, 4.5, 2.0, 4.5, 7.0, NP<number>('a tabela traz "---"'), faixa(20, 130, 5), 'hexagonal 3,5 mm', 13.0],
    ['canulado73', '7,3', 7.3, 4.8, 2.8, 5.0, 7.3, Fn(7.3, 'em osso duro', TABELA), faixa(20, 150, 5), 'hexagonal 4,0 mm', 13.0],
  ] as const).map(([id, rot, rosca, haste, fio, broca, macho, desl, compr, chave, arruela]): ParafusoConv => ({
    id, nome: 'Canulado ' + rot, formal: `parafuso canulado de ${rot} mm`, grupo: 'canulado',
    roscaMm: F(rosca, CAN_P5, TABELA),
    almaMm: Fn(haste, 'diâmetro da haste (shaft diameter) do catálogo', CAN_P5), cabecaMm: NP(),
    brocaRoscaMm: Fn(broca, 'broca canulada', CAN_P9, TABELA), brocaDeslizamentoMm: desl,
    machoMm: Fn(macho, macho !== rosca ? `a tabela indica o macho de ${String(macho).replace('.', ',')} para este parafuso` : 'em osso duro', TABELA), passoMm: NP(),
    fioGuiaMm: F(fio, CAN_P5, TABELA),
    roscaParcialMm: ['canulado65', 'canulado70', 'canulado73'].includes(id) ? Fn([16, 32], 'e rosca total', TABELA) : NP('o catálogo diz só "rosca curta, longa ou total", sem milímetros'),
    comprimentosMm: Fn([...compr], `faixa de ${compr[0]} a ${compr[compr.length - 1]} mm do catálogo; o passo entre tamanhos não é cotado no folheto (o desenho usa a família comercial do app)`, CAN_P5),
    chave: F(chave, CAN_P5, TABELA), arruelaMm: F(arruela, CAN_P5),
    usos: id === 'canulado70' || id === 'canulado73'
      ? [{ osso: 'colo do fêmur', situacao: 'Dois, de preferência três, canulados 7,0 ou 7,3 paralelos, com bom osso', funcao: ['tração (lag)'], ref: r('ao', 'PDF p. 802 (impressa 782)') }]
      : id === 'canulado40' ? [{ osso: 'maléolo medial', situacao: 'Os canulados fazem o mesmo papel dos esponjosos de tração no maléolo medial', funcao: ['tração (lag)'], ref: r('st', 'PDF p. 2486 (impressa 2237)') }]
      : [],
    quandoNao: id === 'canulado70' || id === 'canulado73' ? [{ texto: 'Osso osteoporótico: os canulados exigem colo bem reduzido, sem varo, e parafusos na periferia.', ref: r('ao', 'PDF p. 802 (impressa 782)') }] : [],
  })),
]

/* ================================================================== placas */

export type IdPlaca = 'dcp35' | 'lcdcp35' | 'dcp45estreita' | 'dcp45larga' | 'lcdcp45estreita' | 'lcdcp45larga' | 'tercoTubo35' | 'semitubular45' | 'recon35reta' | 'recon35curva' | 'recon45'
export type FormaPlaca = 'dcp' | 'lcdcp' | 'tubo' | 'reconstrucao'

export interface PlacaConv {
  id: IdPlaca
  nome: string
  formal: string
  forma: FormaPlaca
  curva?: boolean
  /** furos em zigue-zague (placa larga) */
  zigueZague?: boolean
  espessuraMm: Campo<number>
  larguraMm: Campo<number>
  espacamentoMm: Campo<number>
  /** a distância maior entre os dois furos do meio (DCP 3,5) */
  espacoCentralMm?: Campo<number>
  /** comprimento do furo oval (DCP e LC-DCP) */
  furoMm?: Campo<number>
  furos: Campo<[number, number]>
  /** comprimento (mm) por número de furos; null = não publicado para esse número */
  comprimento: (furos: number) => Campo<number>
  parafusos: { id: IdParafuso; onde: string; ref: Ref }[]
  usos: Uso[]
  quandoNao: Contra[]
}

const W_DCP = r('wDcp35', 'página única'), W_45 = r('wLcdcp45', 'página única'), W_TUBO = r('wTubo', 'página única')
const W_SEMI = r('wSemi', 'página única'), W_R35 = r('wRecon35', 'página única'), W_R45 = r('wRecon45', 'página única')
const VET_LISTA = r('synthesVet', 'PDF p. 26')
const AO_LCDCP = r('ao', 'PDF p. 207 (impressa 187)'), AO_PARAF_PLACA = r('ao', 'PDF p. 208 (impressa 188)')
const AO_TUBO = r('ao', 'PDF p. 210 (impressa 190)'), AO_RECON = r('ao', 'PDF p. 212 (impressa 192)'), AO_FUNCOES = r('ao', 'PDF p. 206 (impressa 186)')

/** LC-DCP 3,5: a lista do fabricante (2 a 22 furos). */
const LCDCP35: Record<number, number> = { 2: 28, 3: 41, 4: 54, 5: 67, 6: 80, 7: 93, 8: 106, 9: 119, 10: 132, 11: 145, 12: 158, 14: 184, 15: 197, 16: 210, 18: 236, 20: 262, 22: 288 }

const dentro = (n: number, [a, b]: [number, number]) => Number.isInteger(n) && n >= a && n <= b

/** Conta declarada: comprimento = (n − 1) × espaçamento + 2 × ponta, com a ponta tirada dos extremos publicados. */
function porConta(n: number, lim: [number, number], esp: number, ponta: number, nota: string, ...refs: Ref[]): Campo<number> {
  if (!dentro(n, lim)) return NP(`fora da faixa publicada (${lim[0]} a ${lim[1]} furos)`)
  return C(Math.round(((n - 1) * esp + 2 * ponta) * 10) / 10, nota, ...refs)
}

const usosDcp35: Uso[] = [
  { osso: 'antebraço', situacao: 'Diáfise do rádio e da ulna: seis corticais (três bicorticais) em cada fragmento principal; 7 ou 8 furos na fratura simples', funcao: ['compressão', 'neutralização'], corticais: '6 por fragmento principal', ref: r('ao', 'PDF p. 681 (impressa 661)') },
  { osso: 'antebraço', situacao: 'Traço oblíquo simples do rádio, protegendo o parafuso de tração', funcao: ['neutralização'], ref: AO_FUNCOES },
  { osso: 'antebraço', situacao: 'Ulna multifragmentária, sem abrir o foco', funcao: ['ponte'], corticais: '≥ 4 por fragmento principal', ref: r('ao', 'PDF p. 308 (impressa 288)') },
  { osso: 'clavícula', situacao: 'Diáfise: DCP ou reconstrução 3,5 eram as placas mais usadas; superior ou anterior', funcao: ['compressão', 'neutralização'], ref: r('ao', 'PDF p. 596 (impressa 576)') },
  { osso: 'escápula', situacao: 'Glenoide e escápula, com a reconstrução 3,5', funcao: ['suporte'], ref: r('ao', 'PDF p. 590 (impressa 570)') },
]

export const PLACAS: readonly PlacaConv[] = [
  {
    id: 'dcp35', nome: 'DCP 3,5', formal: 'placa de compressão dinâmica (DCP) 3,5', forma: 'dcp',
    espessuraMm: F(3.0, W_DCP), larguraMm: F(10, W_DCP), espacamentoMm: Fn(12, 'a fonte diz "12 mm e 16 mm": 16 mm entre os dois furos do meio', W_DCP),
    espacoCentralMm: Fn(16, 'entre os dois furos do meio (só com número par de furos; com ímpar, o desenho usa 12 mm)', W_DCP),
    furos: F([2, 12], W_DCP), furoMm: F(6.5, W_DCP),
    comprimento: (n) => {
      if (n === 2) return F(25, W_DCP)
      if (n === 12) return F(145, W_DCP)
      if (!dentro(n, [2, 12])) return NP('fora da faixa publicada (2 a 12 furos)')
      if (n % 2) return NP('a fonte só dá 25 e 145 mm; com número ímpar o vão do meio não é cotado')
      return C((n - 2) * 12 + 16 + 9, '(n − 2) × 12 + 16 + 2 × 4,5 mm; a ponta de 4,5 mm sai dos extremos publicados (2 furos = 25 mm, 12 furos = 145 mm)', W_DCP)
    },
    parafusos: [
      { id: 'cortical35', onde: 'todos os furos', ref: AO_PARAF_PLACA },
      { id: 'esponjoso40', onde: 'furos das pontas, se preciso', ref: W_DCP },
    ],
    usos: usosDcp35,
    quandoNao: [{ texto: 'Na DCP, a placa dobra só na altura dos furos (rigidez desigual); a LC-DCP veio para corrigir isso.', ref: AO_LCDCP }],
  },
  {
    id: 'lcdcp35', nome: 'LC-DCP 3,5', formal: 'placa de compressão dinâmica de contato limitado (LC-DCP) 3,5', forma: 'lcdcp',
    espessuraMm: Fn(4.0, 'valor da LC-DCP 3,5 em titânio; a DCP 3,5 da mesma fonte tem 3,0 mm', W_DCP), larguraMm: F(11, W_DCP),
    espacamentoMm: Fn(13, 'confere com o passo de 13 mm da lista do fabricante', W_DCP, VET_LISTA),
    furoMm: F(7, W_DCP),
    furos: Fn([2, 22], 'Wheeless: 4 a 12 furos, 51 a 155 mm (3 mm a menos que o fabricante); o app usa a lista do fabricante', VET_LISTA),
    comprimento: (n) => LCDCP35[n] != null ? Fn(LCDCP35[n], 'lista do fabricante (catálogo veterinário da DePuy Synthes, mesma placa 3,5)', VET_LISTA) : NP('esse número de furos não aparece na lista'),
    parafusos: [
      { id: 'cortical35', onde: 'todos os furos', ref: AO_PARAF_PLACA },
      { id: 'esponjoso40', onde: 'na metáfise', ref: W_DCP },
    ],
    usos: [{ osso: 'fíbula e maléolo lateral', situacao: 'O tamanho 3,5 é o do antebraço e da fíbula', funcao: ['compressão', 'neutralização', 'ponte'], ref: AO_LCDCP },
      { osso: 'fíbula e maléolo lateral', situacao: 'Fíbula multifragmentária: placa em ponte, sem abrir o foco', funcao: ['ponte'], ref: r('ao', 'PDF p. 974 (impressa 954)') },
      ...usosDcp35],
    quandoNao: [{ texto: 'Em fêmur, tíbia e úmero o tamanho é o 4,5.', ref: AO_LCDCP }],
  },
  ...(['estreita', 'larga'] as const).flatMap((t): PlacaConv[] => {
    const larga = t === 'larga'
    const usos45: Uso[] = larga
      ? [{ osso: 'fêmur', situacao: 'A larga 4,5 é a do fêmur', funcao: ['compressão', 'neutralização', 'ponte'], ref: AO_LCDCP },
        { osso: 'fêmur', situacao: 'Diáfise (placa aberta, raramente indicada no agudo): placa larga 4,5 longa', funcao: ['compressão', 'ponte'], corticais: '≥ 8 de cada lado (AO, sobre a LCP larga 4,5)', ref: r('ao', 'PDF p. 814 (impressa 794)') }]
      : [{ osso: 'úmero', situacao: 'A estreita 4,5 é a do úmero e da tíbia', funcao: ['compressão', 'neutralização', 'ponte'], ref: AO_LCDCP },
        { osso: 'úmero', situacao: 'Diáfise: seis a oito corticais (três a quatro furos) acima e abaixo do traço', funcao: ['compressão', 'neutralização'], corticais: '6 a 8 por fragmento', ref: r('ao', 'PDF p. 639 (impressa 619)') },
        { osso: 'úmero', situacao: 'Transverso simples do úmero: placa de compressão', funcao: ['compressão'], ref: AO_FUNCOES },
        { osso: 'tíbia', situacao: 'Diáfise com placa: LC-DCP 4,5 estreita ou LCP 4,5/5,0', funcao: ['compressão', 'ponte'], ref: r('ao', 'PDF p. 928 (impressa 908)') }]
    const contra: Contra[] = [{ texto: 'No antebraço e na fíbula o tamanho é o 3,5.', ref: AO_LCDCP }]
    return [
      {
        id: larga ? 'dcp45larga' : 'dcp45estreita', nome: `DCP 4,5 ${t}`, formal: `placa de compressão dinâmica (DCP) 4,5 ${t}`, forma: 'dcp', zigueZague: larga,
        espessuraMm: NP(), larguraMm: NP(), espacamentoMm: NP(), furos: NP(), comprimento: () => NP(),
        parafusos: [{ id: 'cortical45', onde: 'todos os furos', ref: AO_PARAF_PLACA }],
        usos: larga ? [] : usos45.filter((u) => u.ref === AO_FUNCOES),
        quandoNao: [{ texto: 'Na DCP, a placa dobra só na altura dos furos; a LC-DCP tem rigidez uniforme.', ref: AO_LCDCP }, ...contra],
      },
      {
        id: larga ? 'lcdcp45larga' : 'lcdcp45estreita', nome: `LC-DCP 4,5 ${t}`, formal: `placa de compressão dinâmica de contato limitado (LC-DCP) 4,5 ${t}`, forma: 'lcdcp', zigueZague: larga,
        espessuraMm: Fn(larga ? 6 : 4.6, 'valor da versão em titânio', W_45), larguraMm: F(larga ? 17.5 : 13.5, W_45),
        espacamentoMm: Fn(18, 'confere com os 18 mm por furo da LCP 4,5 do fabricante', W_45, r('grandes', 'PDF p. 21')),
        furos: F(larga ? [6, 18] : [2, 16], W_45), furoMm: F(8.5, W_45),
        comprimento: () => NP('nenhuma fonte consultada dá o comprimento da LC-DCP 4,5; a LCP 4,5 do fabricante mede 18 × furos + 8 mm'),
        parafusos: [
          { id: 'cortical45', onde: 'todos os furos', ref: AO_PARAF_PLACA },
          { id: 'esponjoso65', onde: 'em osso esponjoso (pontas)', ref: AO_PARAF_PLACA },
        ],
        usos: usos45, quandoNao: contra,
      },
    ]
  }),
  {
    id: 'tercoTubo35', nome: '1/3 de cano 3,5', formal: 'placa terço de tubo (one-third tubular) 3,5', forma: 'tubo',
    espessuraMm: F(1.0, AO_TUBO, W_TUBO), larguraMm: F(9, W_TUBO),
    espacamentoMm: C(12, 'a fonte dá 2 furos = 25 mm e 12 furos = 145 mm: (145 − 25) ÷ 10 = 12 mm; a 1/3 de cano bloqueada do fabricante também tem 12 mm por furo', W_TUBO, r('pequenos', 'PDF p. 20')),
    furos: F([2, 12], W_TUBO),
    comprimento: (n) => porConta(n, [2, 12], 12, 6.5, '(n − 1) × 12 + 2 × 6,5 mm, dos extremos publicados (25 e 145 mm)', W_TUBO),
    parafusos: [
      { id: 'cortical35', onde: 'todos os furos', ref: r('ao', 'PDF p. 972 (impressa 952)') },
      { id: 'cortical27', onde: 'todos os furos (fonte: a versão bloqueada do fabricante)', ref: r('pequenos', 'PDF p. 8') },
    ],
    usos: [
      { osso: 'fíbula e maléolo lateral', situacao: 'Protege o parafuso de tração no maléolo lateral (tipo B)', funcao: ['neutralização'], ref: r('ao', 'PDF p. 972 (impressa 952)') },
      { osso: 'fíbula e maléolo lateral', situacao: 'Posterolateral, no ápice do traço oblíquo, quase sem moldar', funcao: ['antideslizante'], ref: r('ao', 'PDF p. 211 (impressa 191)') },
      { osso: 'maléolo medial', situacao: 'Traço vertical: placa de 3 furos em suporte', funcao: ['suporte'], ref: r('ao', 'PDF p. 970 (impressa 950)') },
      { osso: 'antebraço', situacao: 'Ulna distal: pouco partes moles por cima', funcao: ['neutralização'], ref: AO_TUBO },
      { osso: 'escápula', situacao: 'Corpo da escápula: 1/3 de cano ou reconstrução 3,5', funcao: ['suporte'], ref: r('ao', 'PDF p. 586 (impressa 566)') },
      { osso: 'olécrano', situacao: 'Fratura complexa, quando a banda de tensão não basta', funcao: ['banda de tensão', 'neutralização'], ref: r('ao', 'PDF p. 667 (impressa 647)') },
    ],
    quandoNao: [
      { texto: 'Não é forte para ponte em fratura multifragmentária no mesmo lugar.', ref: AO_FUNCOES },
      { texto: 'Com 1 mm de espessura, dá pouca estabilidade.', ref: AO_TUBO },
    ],
  },
  {
    id: 'semitubular45', nome: 'Semitubular 4,5', formal: 'placa semitubular 4,5', forma: 'tubo',
    espessuraMm: F(1.0, W_SEMI), larguraMm: F(11, W_SEMI), espacamentoMm: Fn(16, 'a fonte diz "16 e 26 mm"; o desenho usa 16 mm', W_SEMI), furos: F([2, 12], W_SEMI),
    comprimento: () => NP(),
    parafusos: [{ id: 'cortical45', onde: 'todos os furos (broca de 3,2)', ref: W_SEMI }],
    usos: [],
    quandoNao: [{ texto: 'A 1/3 de cano só existe em 3,5; a semitubular é a do sistema 4,5. Pouca rigidez (1 mm).', ref: AO_TUBO }],
  },
  {
    id: 'recon35reta', nome: 'Reconstrução 3,5 reta', formal: 'placa de reconstrução 3,5, reta', forma: 'reconstrucao',
    espessuraMm: F(2.8, W_R35), larguraMm: F(10, W_R35), espacamentoMm: F(12, W_R35), furos: F([5, 22], W_R35),
    comprimento: (n) => porConta(n, [5, 22], 12, 5, '(n − 1) × 12 + 2 × 5 mm; confere com os dois extremos publicados (5 furos = 58 mm, 22 furos = 262 mm)', W_R35),
    parafusos: [
      { id: 'cortical35', onde: 'todos os furos', ref: W_R35 },
      { id: 'esponjoso40', onde: 'sobre osso esponjoso', ref: W_R35 },
    ],
    usos: [
      { osso: 'clavícula', situacao: 'Diáfise: placa superior de 7 furos com parafuso de tração; molda bem à forma da clavícula', funcao: ['neutralização'], ref: r('ao', 'PDF p. 596 (impressa 576)') },
      { osso: 'pelve e acetábulo', situacao: 'Osso de forma tridimensional: os recortes deixam moldar em todos os planos', funcao: ['suporte', 'neutralização'], ref: AO_RECON },
      { osso: 'úmero distal', situacao: 'Colunas do úmero distal', funcao: ['suporte', 'neutralização'], ref: AO_RECON },
      { osso: 'tíbia', situacao: 'Tíbia distal', funcao: ['suporte'], ref: AO_RECON },
      { osso: 'escápula', situacao: 'Corpo e bordas da escápula', funcao: ['suporte'], ref: r('ao', 'PDF p. 586 (impressa 566)') },
    ],
    quandoNao: [
      { texto: 'É menos forte que a LC-DCP, e dobras fortes a enfraquecem mais.', ref: AO_RECON },
      { texto: 'Na clavícula, pode deformar e levar a consolidação viciosa ou falha.', ref: r('ao', 'PDF p. 596 (impressa 576)') },
      { texto: 'Evite dobrar mais de 15° num mesmo ponto.', ref: W_R35 },
    ],
  },
  {
    id: 'recon35curva', nome: 'Reconstrução 3,5 curva', formal: 'placa de reconstrução 3,5, curva (pré-moldada)', forma: 'reconstrucao', curva: true,
    espessuraMm: F(2.8, W_R35), larguraMm: F(10, W_R35), espacamentoMm: F(12, W_R35), furos: NP('a versão bloqueada (LCP) curva do fabricante vai de 4 a 18 furos, de 2 em 2'),
    comprimento: () => NP('o raio e os comprimentos da curva convencional não são publicados nas fontes consultadas'),
    parafusos: [{ id: 'cortical35', onde: 'todos os furos', ref: W_R35 }],
    usos: [{ osso: 'pelve e acetábulo', situacao: 'Borda do acetábulo e pelve: a placa já curva poupa dobras', funcao: ['suporte', 'neutralização'], ref: AO_RECON }],
    quandoNao: [{ texto: 'Se precisa de curvatura forte, prefira a pré-moldada em vez de dobrar muito a reta.', ref: W_R35 }],
  },
  {
    id: 'recon45', nome: 'Reconstrução 4,5', formal: 'placa de reconstrução 4,5', forma: 'reconstrucao',
    espessuraMm: Fn(2.8, 'a mesma espessura da 3,5 na fonte: conferir', W_R45), larguraMm: F(12, W_R45), espacamentoMm: F(16, W_R45), furos: F([3, 16], W_R45),
    comprimento: () => NP(),
    parafusos: [
      { id: 'cortical45', onde: 'todos os furos', ref: W_R45 },
      { id: 'esponjoso65', onde: 'em osso esponjoso', ref: W_R45 },
    ],
    usos: [{ osso: 'pelve e acetábulo', situacao: 'Há reconstrução para parafusos 3,5 e 4,5; mesmo uso em ossos de forma complexa', funcao: ['suporte', 'neutralização'], ref: AO_RECON }],
    quandoNao: [{ texto: 'É menos forte que a LC-DCP.', ref: AO_RECON }],
  },
]

export const placaConv = (id: IdPlaca) => PLACAS.find((p) => p.id === id)!
export const parafusoConv = (id: IdParafuso) => PARAFUSOS.find((p) => p.id === id)!

/** Os centros dos furos (mm, a partir da ponta), pela forma e pelo espaçamento com fonte; null se faltar medida. */
export function centrosFuros(p: PlacaConv, n: number, comprimentoMm?: number): number[] | null {
  const esp = p.espacamentoMm.valor
  if (esp == null || n < 1) return null
  const passos = Array.from({ length: n - 1 }, (_, i) => (p.espacoCentralMm?.valor && n % 2 === 0 && i === n / 2 - 1 ? p.espacoCentralMm.valor : esp))
  const vao = passos.reduce((s, x) => s + x, 0)
  const L = comprimentoMm ?? p.comprimento(n).valor ?? vao + esp
  const x0 = (L - vao) / 2
  const out = [x0]
  for (const s of passos) out.push(out[out.length - 1] + s)
  return out.map((x) => Math.round(x * 100) / 100)
}

/** Furos disponíveis da placa (faixa com fonte; com lista do fabricante, só os da lista). */
export function furosDisponiveis(p: PlacaConv): number[] {
  const f = p.furos.valor
  if (!f) return []
  const todos = Array.from({ length: f[1] - f[0] + 1 }, (_, i) => f[0] + i)
  const comMedida = todos.filter((n) => p.comprimento(n).valor != null)
  return comMedida.length ? comMedida : todos
}

/** Texto de uma referência para a tela: "AO Principles…, PDF p. 210 (impressa 190)". */
export const textoRef = (x: Ref) => `${FONTES[x.fonte].titulo}, ${x.pagina}`
/** Link (com a página, quando a fonte é um PDF público). */
export function linkRef(x: Ref): string | undefined {
  const f: Fonte = FONTES[x.fonte]
  if (!f.url) return undefined
  const m = /PDF p\. (\d+)/.exec(x.pagina)
  return f.url.endsWith('.pdf') && m ? `${f.url}#page=${m[1]}` : f.url
}

/** Mapa osso → implantes convencionais com indicação com fonte. */
export function mapaPorOsso(): Record<Osso, { placas: { p: PlacaConv; u: Uso }[]; parafusos: { p: ParafusoConv; u: Uso }[] }> {
  const m = Object.fromEntries(OSSOS.map((o) => [o, { placas: [], parafusos: [] }])) as unknown as ReturnType<typeof mapaPorOsso>
  for (const p of PLACAS) for (const u of p.usos) m[u.osso].placas.push({ p, u })
  for (const p of PARAFUSOS) for (const u of p.usos) m[u.osso].parafusos.push({ p, u })
  return m
}
