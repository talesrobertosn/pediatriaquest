/**
 * "Planejar sozinho" das fraturas que ainda não tinham (haste na diáfise do fêmur e da tíbia, rádio distal, tornozelo,
 * úmero proximal, olécrano, planalto tibial, clavícula e metacarpo). Funções puras, sem tela, no mesmo molde da
 * transtrocantérica (autoImplante.ts) e do lado bom (ladoBom.ts):
 *
 * - cada ferramenta tem `reduzirX` (o lado fraturado na posição REDUZIDA, a reserva quando o outro lado não aparece) e
 *   `planejarX` (o implante sobre um osso inteiro: o lado são remapeado ou o fraturado já reduzido);
 * - toda escolha sai com a regra e a fonte (livro, página e "a conferir") ou com "regra do modelo, sem fonte";
 * - os tamanhos (comprimento de cada parafuso de cortical a cortical, haste, furos da placa, fios) saem prontos para
 *   escrever no desenho e no painel.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPorPx` converte. Catálogos genéricos, sem marca.
 * Documentação: docs/planejador/PLANEJAR-SOZINHO.md.
 */
import { cruz, dist, esc, girar, graus, intersecao, medio, ponto, projetarNaReta, soma, sub, unit, type Vec } from './geometria'
import { FONTES_AUTO, type Escolha } from './autoImplante'
import { comprimentoComercial } from './comercial'

/** Fontes conferidas nos livros locais (scripts/livros.py) em 14/12/2026; Campbell com a página impressa quando o PDF a traz. */
export const FONTES_FRATURAS = {
  ladoBomFemur: 'Skeletal Trauma (Browner), fêmur, pág. PDF 1956: radiografias do fêmur do outro lado ajudam a definir comprimento, canal e curvatura (a conferir)',
  ladoBomTibia: 'Campbell 15ª ed., cap. 59, pág. PDF 3356 (p. ≈2595): radiografias da tíbia não lesada definem o diâmetro, a fresagem e o comprimento da haste (a conferir)',
  pontaFemur: 'Campbell 15ª ed., cap. 59, técnica 59.26, p. 2642 (pág. PDF 3405): a ponta distal entre o polo superior da patela e a cicatriz fisária distal, na AP (a conferir)',
  pontaTibia: 'Campbell 15ª ed., cap. 59, pág. PDF 3356: a ponta distal no centro, ou pouco lateral, da epífise distal, com o proximal sepultado (a conferir)',
  fresagem: 'Campbell 15ª ed., cap. 59, pág. PDF 3402 (fêmur: preparar o canal 1 a 1,5 mm acima do diâmetro da haste) e pág. PDF 3358 (tíbia: haste 1 a 1,5 mm menor que a última fresa) (a conferir)',
  radioVolar: 'Campbell 15ª ed., cap. 62, técnica 62.17, p. 2830 (pág. PDF 3643): parafusos distais pelo menos 2 mm mais curtos que a medida, para não furar a cortical dorsal; placa na linha d\'água ou abaixo dela (a conferir)',
  radioBorda: 'Green 7ª ed., rádio distal, pág. PDF 704 (diretrizes de Soong): a placa não acima da linha crítica volar nem a menos de 3 mm da borda articular (a conferir)',
  tornozeloSindesmose: 'Campbell 15ª ed., cap. 58, pág. PDF 3324 a 3325 (p. 2568 a 2569): parafuso de sindesmose 2 a 3 cm acima do plafond, paralelo à articulação e 30° anterior; pelas duas corticais da fíbula e uma ou duas da tíbia (a conferir)',
  seisCorticais: 'AO Principles of Fracture Management, pág. PDF 681: seis corticais (três parafusos bicorticais) em cada fragmento principal, regra da diáfise (a conferir)',
  terçoTubo: 'AO Principles of Fracture Management, pág. PDF 153 e 210: placa terço de tubo de 3,5 mm no maléolo lateral (a conferir)',
  umeroPlaca: 'Rockwood and Green 10ª ed., úmero proximal, pág. PDF 1369 (o PDF não traz o número impresso): placa com a borda superior pelo menos 5 mm abaixo do topo do tubérculo maior; parafusos de baixo apoiando o calcar; descontar 4 mm da medida até o subcondral; pelo menos mais 2 parafusos bloqueados na diáfise (a conferir)',
  olecranoBanda: 'Rockwood and Green 10ª ed., olécrano, pág. PDF 1727 a 1728: dois fios de 0,062 polegada (1,6 mm) da ponta do olécrano saindo pela cortical anteromedial distal ao traço; furo de 2,0 mm na cortical dorsal 2 cm distal ao traço; cerclagem de 18 ou 20 gauge em oito (a conferir)',
  planaltoJangada: 'Campbell 15ª ed., cap. 59, pág. PDF 3374 (p. ≈2613): fragmentos afundados elevados e fixados com parafusos subcondrais ou placa de suporte; quatro parafusos de 3,5 mm melhores que dois de 6,5 mm (a conferir)',
  clavicula: 'Rockwood and Green 10ª ed., clavícula, pág. PDF 1215 (parafusos superiores de 14 a 16 mm na mulher e 16 a 18 mm no homem) e pág. PDF 1228 (no mínimo três parafusos bicorticais em cada fragmento, como na fixação primária) (a conferir)',
  metacarpo: 'Green 7ª ed., cap. 7, p. 242 (pág. PDF 282): placa de 2,0 ou 2,4 mm com pelo menos quatro corticais proximais e quatro distais ao traço (a conferir)',
  metacarpoBouquet: 'Green 7ª ed., cap. 7, pág. PDF 272 e 275 (fig. 7.3): colo do 5º metacarpo, fios de Kirschner pré-curvados passados anterógrados da metáfise proximal ulnar, pelo canal, até o osso subcondral da cabeça (a fonte descreve três; a conferir)',
  metacarpoFio: 'Green 7ª ed., cap. 7, pág. PDF 278: fios de Kirschner de 0,035 a 0,045 polegada (0,9 a 1,1 mm) no metacarpo, citados na banda de tensão (a conferir)',
} as const

export const SEM_FONTE = 'regra do modelo, sem fonte'

const f0 = (v: number) => (Number.isFinite(v) ? String(Math.round(v)) : '—')
const f1 = (v: number) => (Number.isFinite(v) ? (Math.round(v * 10) / 10).toString().replace('.', ',') : '—')
export { f0 as fmt0, f1 as fmt1 }

/**
 * Parafuso de cortical a cortical: a largura medida + o que passa da cortical oposta, arredondado PARA CIMA ao
 * comprimento comercial (2 em 2 mm até 60, 5 em 5 depois; comercial.ts, AB-07).
 */
export function parafusoBicortical(larguraMm: number, alemMm = 2, catalogo?: readonly number[]): number {
  if (!Number.isFinite(larguraMm) || larguraMm <= 0) return Number.NaN
  return comprimentoComercial(larguraMm + alemMm, catalogo ?? 'usual', 'cima')
}
/** Parafuso que NÃO pode passar (subcondral, dorsal): a medida − o desconto, arredondado PARA BAIXO ao comercial. */
export function parafusoCurto(medidaMm: number, descontoMm: number, catalogo?: readonly number[]): number {
  if (!Number.isFinite(medidaMm)) return Number.NaN
  return comprimentoComercial(medidaMm - descontoMm, catalogo ?? 'usual', 'baixo')
}
/** O maior valor do catálogo que não passa de `max` (ou o menor do catálogo, se nenhum cabe). */
export function maiorAte(max: number, catalogo: readonly number[]): number {
  const ok = [...catalogo].sort((a, b) => a - b).filter((v) => v <= max + 1e-9)
  return ok.length ? ok[ok.length - 1] : Math.min(...catalogo)
}

/** Parafuso numa reta (origem `a`, direção `u`), com o comprimento em mm: devolve as duas pontas. */
export function segmento(a: Vec, u: Vec, mm: number, mmPorPx: number): { a: Vec; b: Vec } {
  return { a, b: soma(a, esc(u, mm / mmPorPx)) }
}

/**
 * Um parafuso que atravessa a reta `eixo` (o implante central: haste) pelos dois pontos das corticais marcadas
 * (`c1` a cortical de entrada, `c2` a oposta): sai na direção c1→c2, cruzando o eixo; o comprimento é a largura da
 * diáfise no nível do furo + 2 mm (a ponta passa da cortical oposta), em passos de 2 mm (regra do modelo, sem fonte).
 */
export function bloqueioPelaLargura(c1: Vec, c2: Vec, eixoA: Vec, eixoB: Vec, mmPorPx: number) {
  const u = unit(sub(c2, c1)), dE = unit(sub(eixoB, eixoA))
  const centro = intersecao(c1, u, eixoA, dE) ?? medio(c1, c2)
  const larguraMm = dist(c1, c2) * mmPorPx
  const comprimentoMm = parafusoBicortical(larguraMm)
  const a = soma(centro, esc(u, ponto(sub(c1, centro), u)))
  return { a, b: soma(a, esc(u, comprimentoMm / mmPorPx)), centro, larguraMm, comprimentoMm }
}

/** Transformação rígida que leva o segmento (a0, b0) sobre (a1, b1) girando em torno de a0 → a1. */
export function rigidoPorEixo(a0: Vec, d0: Vec, a1: Vec, d1: Vec): { T: (q: Vec) => Vec; graus: number } {
  const th = Math.atan2(cruz(d0, d1), ponto(d0, d1))
  return { T: (q: Vec) => soma(a1, girar(sub(q, a0), th)), graus: graus(th) }
}

/* ======================================================================================================== */
/* Haste na diáfise (fêmur e tíbia)                                                                          */
/* ======================================================================================================== */

export interface CatalogoHaste {
  /** nome curto que aparece no painel */
  nome: string
  comprimentos: readonly number[]
  diametros: readonly number[]
  /** passo entre comprimentos (mm), para o botão manual */
  passoMm: number
  /** de onde vêm as listas; null = genérico, forma aproximada (selo conferir) */
  fonte: string | null
  /** sempre true: catálogo a conferir no do implante usado */
  conferir: true
}

/**
 * Catálogos SEPARADOS de fêmur e tíbia (AB-02, 15/12/2026).
 * - Tíbia: Expert Tibial Nail (DePuy Synthes), técnica cirúrgica pública: comprimentos de 255 a 465 mm, de 15 em 15,
 *   e diâmetros de 8 a 13 mm (a conferir no catálogo do serviço; T2 Tibia tem faixa parecida).
 * - Fêmur: sem dado de técnica conferido aqui: segue genérico (forma aproximada), 300 a 480 mm de 20 em 20 e Ø 9 a
 *   14 mm, com o selo conferir.
 */
export const CATALOGO_HASTE_TIBIA: CatalogoHaste = {
  nome: 'tíbia (Expert Tibial Nail)',
  comprimentos: Array.from({ length: 15 }, (_, i) => 255 + i * 15),
  diametros: [8, 9, 10, 11, 12, 13],
  passoMm: 15,
  fonte: 'Expert Tibial Nail (DePuy Synthes), técnica cirúrgica: comprimentos de 255 a 465 mm de 15 em 15 e diâmetros de 8 a 13 mm (a conferir)',
  conferir: true,
}
export const CATALOGO_HASTE_FEMUR: CatalogoHaste = {
  nome: 'fêmur, genérico (forma aproximada)',
  comprimentos: Array.from({ length: 10 }, (_, i) => 300 + i * 20),
  diametros: [9, 10, 11, 12, 13, 14],
  passoMm: 20,
  fonte: null,
  conferir: true,
}
export const catalogoHaste = (tibia: boolean): CatalogoHaste => (tibia ? CATALOGO_HASTE_TIBIA : CATALOGO_HASTE_FEMUR)

/**
 * A MESMA regra no Planejar sozinho e no ponto de partida manual (AB-02): o maior comprimento do catálogo que NÃO
 * passa do alvo distal (a ponta que passa do alvo entra no joelho ou no tornozelo) e o maior diâmetro que não passa
 * do canal no istmo. Sem nenhum que caiba, o menor (com aviso de quem chama).
 */
export function tamanhoHastePadrao(tibia: boolean, medidoMm: number, istmoMm: number): { comp: number; diam: number; passa: boolean } {
  const C = catalogoHaste(tibia)
  const comp = Number.isFinite(medidoMm) ? maiorAte(medidoMm, C.comprimentos) : C.comprimentos[C.comprimentos.length - 1]
  const diam = Number.isFinite(istmoMm) ? maiorAte(istmoMm, C.diametros) : C.diametros[0]
  return { comp, diam, passa: Number.isFinite(medidoMm) && comp > medidoMm + 1e-9 }
}

export const CATALOGO_HASTE = {
  /** distância do segundo bloqueio distal (molde) */
  distalEntreMm: 15,
  /** o furo distal mais baixo fica a esta distância da ponta (molde, sem fonte) */
  furoDaPontaMm: 10,
}

export interface MarcosDiafise {
  entrada: Vec; alvo: Vec; proxA: Vec; proxB: Vec; distA: Vec; distB: Vec; tracoA: Vec; tracoB: Vec
  /** corticais no nível do bloqueio proximal e do distal (de onde sai o comprimento do parafuso) */
  lpA: Vec; lpB: Vec; ldA: Vec; ldB: Vec
  [k: string]: Vec
}

/** Chaves do fragmento distal (andam juntas na redução). */
export const DISTAIS_DIAFISE = ['distA', 'distB', 'alvo', 'ldA', 'ldB'] as const

/**
 * Redução da diáfise (reserva): o fragmento distal gira e translada como bloco até o eixo dele cair sobre o eixo do
 * proximal (angulação e translação corrigidas), pelo pé do meio do traço em cada eixo. O comprimento só volta com o
 * outro lado (marcado ou digitado). Regra do Tales (planejar no reduzido); a construção é do modelo, sem fonte.
 */
export function reduzirDiafise<M extends MarcosDiafise>(p: M, mmPorPx: number, istmoDistal = false) {
  const dP = unit(sub(p.proxB, p.proxA)), dD = unit(sub(p.distB, p.distA)), m = medio(p.tracoA, p.tracoB)
  const pivoD = projetarNaReta(m, p.distA, p.distB), pivoP = projetarNaReta(m, p.proxA, p.proxB)
  const { T, graus: g } = rigidoPorEixo(pivoD, dD, pivoP, dP)
  const r = { ...p } as M
  const moveis = istmoDistal ? [...DISTAIS_DIAFISE, 'ist1a', 'ist1b', 'ist2a', 'ist2b', 'ist3a', 'ist3b'] : DISTAIS_DIAFISE
  for (const k of moveis) if (p[k]) (r as Record<string, Vec>)[k] = T(p[k])
  return { p: r, graus: Math.abs(g), translacaoMm: dist(pivoD, pivoP) * mmPorPx }
}

export interface PedidoHaste {
  tibia: boolean
  /** canal no istmo (mm), o menor dos níveis marcados */
  istmoMm: number
  /** comprimento entrada-alvo do outro lado digitado (mm), quando não há marcos do outro lado */
  contraMm?: number
  /** o plano é no lado são (intacto) */
  sao?: boolean
}

export function planejarHaste(q: MarcosDiafise, mmPorPx: number, pd: PedidoHaste) {
  const C = CATALOGO_HASTE, H = catalogoHaste(pd.tibia)
  const medidoMm = dist(q.entrada, q.alvo) * mmPorPx
  const usaContra = !pd.sao && !!pd.contraMm && pd.contraMm > 0
  const baseMm = usaContra ? pd.contraMm! : medidoMm
  const { comp, diam } = tamanhoHastePadrao(pd.tibia, baseMm, pd.istmoMm)
  // a haste sai da entrada na direção do alvo; os bloqueios cruzam essa reta pelas corticais marcadas
  const u = unit(sub(q.alvo, q.entrada)), ponta = soma(q.entrada, esc(u, comp / mmPorPx))
  const bp = bloqueioPelaLargura(q.lpA, q.lpB, q.entrada, ponta, mmPorPx)
  const bd0 = bloqueioPelaLargura(q.ldA, q.ldB, q.entrada, ponta, mmPorPx)
  // o furo distal fica dentro da haste: no máximo a `furoDaPontaMm` da ponta (molde, sem fonte); se os pontos estão
  // abaixo disso, o parafuso sobe ao longo da haste com a mesma largura (aviso para conferir a largura nesse nível)
  const tDist = ponto(sub(bd0.centro, q.entrada), u) * mmPorPx, maxT = comp - C.furoDaPontaMm
  const sobe = tDist > maxT ? (tDist - maxT) / mmPorPx : 0
  const mv = (v: Vec) => sub(v, esc(u, sobe))
  const bd = { ...bd0, a: mv(bd0.a), b: mv(bd0.b), centro: mv(bd0.centro), subiuMm: sobe * mmPorPx }
  const fonteP = pd.tibia ? FONTES_FRATURAS.pontaTibia : FONTES_FRATURAS.pontaFemur
  const escolhas: Escolha[] = [
    { rot: 'Comprimento', valor: `${comp} mm`, fonte: fonteP,
      regra: `${usaContra ? `o outro lado, digitado (${f0(baseMm)} mm)` : `medido da entrada ao alvo${pd.sao ? ' no lado são' : ' reduzido'} (${f0(medidoMm)} mm)`}: o maior do catálogo da ${H.nome} (${H.comprimentos[0]} a ${H.comprimentos[H.comprimentos.length - 1]}, de ${H.passoMm} em ${H.passoMm}) que não passa do alvo. ${H.fonte ?? `Catálogo genérico (forma aproximada): ${SEM_FONTE}`}; conferir` },
    { rot: 'Diâmetro', valor: `${diam} mm`, fonte: FONTES_FRATURAS.fresagem,
      regra: `o maior da lista não maior que o canal no istmo (${f1(pd.istmoMm)} mm; ${SEM_FONTE}); fresar até ${f1(diam + 1)} a ${f1(diam + 1.5)} mm` },
    { rot: 'Bloqueio proximal', valor: `${bp.comprimentoMm} mm · Ø 5`, fonte: FONTES_AUTO.bloqueioTeto,
      regra: `largura da diáfise no furo (${f1(bp.larguraMm)} mm) + 2 mm além da cortical oposta (o teto da fonte); de 2 em 2 mm: ${SEM_FONTE}` },
    { rot: 'Bloqueios distais', valor: `2 × ${bd.comprimentoMm} mm · Ø 5`, fonte: FONTES_AUTO.bloqueioTeto,
      regra: `largura da diáfise no furo (${f1(bd.larguraMm)} mm) + 2 mm (o teto da fonte); de 2 em 2 mm e o segundo ${C.distalEntreMm} mm acima, mesmo tamanho: ${SEM_FONTE}` },
  ]
  const avisos = [
    ...(comp > baseMm ? ['A menor haste da lista passa do alvo: confira o comprimento.'] : []),
    ...(bd.subiuMm > 0.5 ? [`O bloqueio distal subiu ${f0(bd.subiuMm)} mm para ficar dentro da haste: confira a largura da diáfise nesse nível.`] : []),
  ]
  return { comp, diam, medidoMm, baseMm, usaContra, ponta, bp, bd, escolhas, avisos }
}

/* ======================================================================================================== */
/* Ferramentas comuns de redução                                                                              */
/* ======================================================================================================== */

/** Gira q em torno do pivô (graus, sentido da imagem). */
export function girarGraus(q: Vec, pivo: Vec, g: number): Vec {
  return soma(pivo, girar(sub(q, pivo), (g * Math.PI) / 180))
}
/** O giro (graus) que leva uma medida angular f(θ), linear no giro, ao alvo. */
export function giroAteAlvo(f: (g: number) => number, alvo: number): number {
  const f0 = f(0), d = f(1) - f0
  return !Number.isFinite(f0) || Math.abs(d) < 1e-9 ? 0 : (alvo - f0) / d
}

/* ======================================================================================================== */
/* Rádio distal: placa volar (perfil)                                                                        */
/* ======================================================================================================== */

/** Genérico (forma aproximada). A tela de rádio distal usa o catálogo APTUS e suas próprias origens. */
export const DIM_VOLAR = { espMm: 2.5, fileirasMm: [5, 11] as readonly number[], diafiseMm: [30, 42, 54] as readonly number[], comprMm: 62, parafusoDistalMm: 2.4, parafusoDiafiseMm: 3.5, bordaMinMm: 3 }

export interface MarcosRadio {
  eixoA: Vec; eixoB: Vec; estiloide: Vec; cantoUlnar: Vec; cabecaUlna: Vec
  eixoLA: Vec; eixoLB: Vec; bordaVolar: Vec; bordaDorsal: Vec
  /** corticais volar e dorsal da diáfise, no perfil (a placa e os parafusos da diáfise) */
  corVol: Vec; corDor: Vec
  [k: string]: Vec
}

/**
 * Redução do rádio distal (reserva, ou o fraturado que recebe o molde do lado são): no perfil, o fragmento articular
 * gira em torno da borda volar até a inclinação no perfil chegar ao alvo; na PA, o estiloide gira em torno do canto
 * ulnar até a inclinação radial chegar ao alvo. Pivôs e construção do modelo, sem fonte (regra do Tales: reduzido).
 */
export function reduzirRadio<M extends MarcosRadio>(p: M, alvo: { tilt: number; incl: number }, medir: { tilt: (a: Vec, b: Vec, eA: Vec, eB: Vec) => number; incl: (c: Vec, e: Vec, eA: Vec, eB: Vec) => number }) {
  const gT = giroAteAlvo((g) => medir.tilt(p.bordaVolar, girarGraus(p.bordaDorsal, p.bordaVolar, g), p.eixoLA, p.eixoLB), alvo.tilt)
  const gI = giroAteAlvo((g) => medir.incl(p.cantoUlnar, girarGraus(p.estiloide, p.cantoUlnar, g), p.eixoA, p.eixoB), alvo.incl)
  const r = { ...p } as Record<string, Vec>
  for (const k of ['bordaDorsal', 'gotaBase', 'gotaPonta']) if (p[k]) r[k] = girarGraus(p[k], p.bordaVolar, gT)
  r.estiloide = girarGraus(p.estiloide, p.cantoUlnar, gI)
  return { p: r as M, tiltHoje: medir.tilt(p.bordaVolar, p.bordaDorsal, p.eixoLA, p.eixoLB), inclHoje: medir.incl(p.cantoUlnar, p.estiloide, p.eixoA, p.eixoB), giroPerfil: gT, giroPA: gI }
}

/**
 * A placa volar na face volar (reta da borda volar à cortical volar da diáfise, molde plano), com o topo
 * `bordaMinMm` proximal à borda volar (Green: não a menos de 3 mm da borda articular).
 */
export function placaVolarPadrao(q: MarcosRadio, mmPorPx: number, furos = DIM_VOLAR.diafiseMm.length): { pvA: Vec; pvB: Vec } {
  const d = unit(sub(q.corVol, q.bordaVolar))
  const pvA = soma(q.bordaVolar, esc(d, DIM_VOLAR.bordaMinMm / mmPorPx))
  return { pvA, pvB: soma(pvA, esc(d, comprVolarMm(furos) / mmPorPx)) }
}
/** comprimento do molde: as fileiras distais + os furos da diáfise a cada 12 mm, com 8 mm de borda (molde, sem fonte) */
export const comprVolarMm = (furos: number) => furosVolarMm(furos)[furos - 1] + 8
export const furosVolarMm = (furos: number) => Array.from({ length: furos }, (_, i) => DIM_VOLAR.diafiseMm[0] + 12 * i)

/**
 * Os parafusos da placa volar: os distais paralelos à superfície articular (a reta das bordas), da face óssea da placa
 * até a cortical dorsal (reta da borda dorsal à cortical dorsal da diáfise), cada um 2 mm mais curto e de 2 em 2 mm
 * (Campbell); os da diáfise perpendiculares à placa, de cortical a cortical (reta pela cortical dorsal, paralela ao
 * eixo) + 2 mm (regra do modelo).
 */
export function parafusosVolar(q: MarcosRadio, pvA: Vec, pvB: Vec, mmPorPx: number, furos = DIM_VOLAR.diafiseMm.length, origens?: { distais: Vec[]; diafise: Vec[]; catalogo?: readonly number[] }) {
  const D = DIM_VOLAR, d = unit(sub(pvB, pvA)), u = unit(sub(q.eixoLB, q.eixoLA))
  const w = unit(sub(q.bordaDorsal, q.bordaVolar)), dorsal = unit(sub(q.corDor, q.bordaDorsal))
  const em = (mm: number) => soma(pvA, esc(d, mm / mmPorPx))
  const distais = (origens?.distais ?? D.fileirasMm.map(em)).map((a) => {
    const x = intersecao(a, w, q.bordaDorsal, dorsal)
    const medidaMm = x && ponto(sub(x, a), w) > 0 ? dist(a, x) * mmPorPx : Number.NaN
    const comprimentoMm = parafusoCurto(medidaMm, 2, origens?.catalogo)
    return { a, dir: w, medidaMm, comprimentoMm, b: soma(a, esc(w, (Number.isFinite(comprimentoMm) ? comprimentoMm : 0) / mmPorPx)) }
  })
  const n0 = { x: -d.y, y: d.x }, paraDorsal = ponto(sub(q.corDor, pvA), n0) >= 0 ? n0 : esc(n0, -1)
  const diafise = (origens?.diafise ?? furosVolarMm(furos).map(em)).map((a) => {
    const x = intersecao(a, paraDorsal, q.corDor, u)
    const larguraMm = x && ponto(sub(x, a), paraDorsal) > 0 ? dist(a, x) * mmPorPx : Number.NaN
    const comprimentoMm = parafusoBicortical(larguraMm, 2, origens?.catalogo)
    return { a, dir: paraDorsal, larguraMm, comprimentoMm, b: soma(a, esc(paraDorsal, (Number.isFinite(comprimentoMm) ? comprimentoMm : 0) / mmPorPx)) }
  })
  const bordaMm = dist(projetarNaReta(q.bordaVolar, pvA, pvB), pvA) * mmPorPx
  return { distais, diafise, bordaMm, furos }
}

export function escolhasVolar(r: ReturnType<typeof parafusosVolar>): Escolha[] {
  return [
    { rot: 'Placa volar', valor: `${r.furos} furos na diáfise · 2 fileiras`, fonte: FONTES_FRATURAS.radioBorda,
      regra: `na face volar, com o topo ${f0(r.bordaMm)} mm proximal à borda volar (não a menos de ${DIM_VOLAR.bordaMinMm} mm); furos e fileiras do molde: ${SEM_FONTE}` },
    ...r.distais.map((s, i): Escolha => ({ rot: `Distal, fileira ${i + 1}`, valor: `${f0(s.comprimentoMm)} mm`, fonte: FONTES_FRATURAS.radioVolar,
      regra: `paralelo à superfície articular reduzida; medido ${f1(s.medidaMm)} mm até a cortical dorsal, menos 2 mm, de 2 em 2 mm` })),
    { rot: 'Diáfise', valor: r.diafise.map((s) => f0(s.comprimentoMm)).join(' · ') + ' mm', fonte: null,
      regra: `de cortical a cortical (${r.diafise.map((s) => f1(s.larguraMm)).join(' · ')} mm) + 2 mm, de 2 em 2 mm: ${SEM_FONTE}` },
  ]
}

/* ======================================================================================================== */
/* Tornozelo: placa terço de tubo no maléolo lateral e parafuso de sindesmose (AP)                           */
/* ======================================================================================================== */

export const DIM_TZ = { espacoMm: 12, pontaMm: 5, espMm: 2.5, parafusoMm: 3.5, sindAlturaMm: 25, sindFaixaMm: [20, 30] as const, furosAcima: 3, furosMin: 4, furosMax: 10 }

export interface MarcosTornozelo {
  plafondA: Vec; plafondB: Vec; tfA: Vec; fibMed: Vec; fibLat: Vec; malLat: Vec; tracoA: Vec; tracoB: Vec
  /** cortical lateral da fíbula bem acima do traço e a cortical medial da tíbia (sindesmose) */
  fibLatP: Vec; tibMed: Vec; tfB: Vec
  [k: string]: Vec
}
/** os marcos do fragmento distal da fíbula (andam na redução) */
export const DISTAIS_FIBULA = ['fibLat', 'malLat', 'tfA'] as const

/** lado de q em relação à reta a→b (sinal) */
const lado = (q: Vec, a: Vec, b: Vec) => Math.sign(cruz(sub(b, a), sub(q, a)))

/**
 * Redução da fíbula (reserva) na AP: o fragmento distal translada para medial, ao longo do plafond, só o que passa do
 * espaço claro tibiofibular normal (≈6 mm, Harper e Keller; a conferir). Comprimento e rotação da fíbula não se veem
 * numa AP só: ficam para conferir. Construção do modelo, sem fonte.
 */
export function reduzirFibula<M extends MarcosTornozelo>(p: M, mmPorPx: number, normalMm = 6) {
  const u = unit(sub(p.plafondB, p.plafondA))
  const hoje = ponto(sub(p.tfB, p.tfA), u) * mmPorPx
  const passo = Math.max(0, hoje - normalMm), t = esc(u, passo / mmPorPx)
  const r = { ...p } as Record<string, Vec>
  for (const k of DISTAIS_FIBULA) r[k] = soma(p[k], t)
  return { p: r as M, translacaoMm: passo, espacoHojeMm: hoje, normalMm }
}

export interface FuroTZ { c: Vec; a: Vec; b: Vec; medidaMm: number; comprimentoMm: number; unicortical: boolean; distal: boolean; sindesmose: boolean }

/**
 * Os parafusos da placa terço de tubo (placaA = ponta distal na face óssea; placaB dá a direção): perpendiculares à
 * placa até a borda medial da fíbula (reta tfA→fibMed). Acima do nível da sindesmose (tfA, 1 cm do plafond) são
 * bicorticais (+2 mm); abaixo, no maléolo, unicorticais (−2 mm) para não entrar na articulação (regra do modelo).
 * O parafuso de sindesmose (se pedido) sai pelo furo que cai entre 2 e 3 cm do plafond, paralelo a ele, até a cortical
 * medial da tíbia + 2 mm (quatro corticais); sem furo nessa faixa, a 25 mm, fora da placa (Campbell).
 */
export function parafusosTornozelo(q: MarcosTornozelo, placaA: Vec, placaB: Vec, furos: number, mmPorPx: number, sind: boolean) {
  const D = DIM_TZ, d = unit(sub(placaB, placaA))
  const u = unit(sub(q.plafondB, q.plafondA)) // lateral → medial
  let dentro = { x: -d.y, y: d.x }
  if (ponto(dentro, u) < 0) dentro = esc(dentro, -1)
  const medial = sub(q.fibMed, q.tfA)
  // altura (mm) acima do plafond, positiva para proximal
  const nPl0 = { x: -u.y, y: u.x }, prox = ponto(sub(q.fibMed, q.plafondA), nPl0) > 0 ? nPl0 : esc(nPl0, -1)
  const altura = (v: Vec) => ponto(sub(v, q.plafondA), prox) * mmPorPx
  const alturaSind = altura(q.tfA)
  const ladoProx = lado(q.fibMed, q.tracoA, q.tracoB)
  const furosV: FuroTZ[] = Array.from({ length: furos }, (_, i) => {
    const c = soma(placaA, esc(d, (D.pontaMm + i * D.espacoMm) / mmPorPx))
    const x = intersecao(c, dentro, q.tfA, medial)
    const medidaMm = x && ponto(sub(x, c), dentro) > 0 ? dist(c, x) * mmPorPx : Number.NaN
    const unicortical = altura(c) < alturaSind
    const comprimentoMm = unicortical ? parafusoCurto(medidaMm, 2) : parafusoBicortical(medidaMm)
    return { c, a: c, b: soma(c, esc(dentro, (Number.isFinite(comprimentoMm) ? comprimentoMm : 0) / mmPorPx)), medidaMm, comprimentoMm, unicortical, distal: lado(c, q.tracoA, q.tracoB) !== ladoProx, sindesmose: false }
  })
  let s: null | { a: Vec; b: Vec; alturaMm: number; larguraMm: number; comprimentoMm: number; noFuro: boolean } = null
  if (sind && q.tibMed) {
    const naFaixa = furosV.map((f, i) => ({ i, h: altura(f.c) })).filter((x) => x.h >= D.sindFaixaMm[0] && x.h <= D.sindFaixaMm[1])
      .sort((a, b) => Math.abs(a.h - D.sindAlturaMm) - Math.abs(b.h - D.sindAlturaMm))[0]
    let a: Vec
    if (naFaixa) { furosV[naFaixa.i].sindesmose = true; a = furosV[naFaixa.i].c }
    else {
      // a 25 mm do plafond, na reta da placa
      const alvo = soma(q.plafondA, esc(prox, D.sindAlturaMm / mmPorPx))
      a = intersecao(placaA, d, alvo, u) ?? alvo
    }
    const x = intersecao(a, u, q.tibMed, prox)
    const larguraMm = x ? dist(a, x) * mmPorPx : Number.NaN
    const comprimentoMm = parafusoBicortical(larguraMm)
    s = { a, b: soma(a, esc(u, (Number.isFinite(comprimentoMm) ? comprimentoMm : 0) / mmPorPx)), alturaMm: altura(a), larguraMm, comprimentoMm, noFuro: !!naFaixa }
  }
  return { furos: furosV, sind: s, acima: furosV.filter((f) => !f.distal).length }
}

/** A placa pela cortical lateral (reta do fragmento proximal), com a ponta no meio do maléolo e três furos acima do traço (AO). */
export function planejarTornozelo(q: MarcosTornozelo, mmPorPx: number, sind: boolean) {
  const D = DIM_TZ, up = unit(sub(q.fibLatP, q.fibLat))
  // a face da placa: a reta da cortical lateral do maléolo (fibLat) à da diáfise bem acima do traço (molde plano)
  const placaA = projetarNaReta(medio(q.fibLat, q.malLat), q.fibLat, q.fibLatP)
  const placaB = soma(placaA, esc(up, 40 / mmPorPx))
  const teste = parafusosTornozelo(q, placaA, placaB, D.furosMax, mmPorPx, false)
  const abaixo = teste.furos.findIndex((f) => !f.distal)
  const furos = Math.min(D.furosMax, Math.max(D.furosMin, (abaixo < 0 ? D.furosMax : abaixo) + D.furosAcima))
  const r = parafusosTornozelo(q, placaA, placaB, furos, mmPorPx, sind)
  const escolhas: Escolha[] = [
    { rot: 'Placa terço de tubo', valor: `${furos} furos`, fonte: FONTES_FRATURAS.seisCorticais,
      regra: `três furos (seis corticais) acima do traço e os que cabem abaixo dele (${abaixo < 0 ? '—' : abaixo}); na cortical lateral, com a ponta no meio do maléolo (a ponta e a reta: ${SEM_FONTE}); terço de tubo no maléolo lateral: ${FONTES_FRATURAS.terçoTubo}` },
    { rot: 'Parafusos acima', valor: r.furos.filter((f) => !f.unicortical && !f.sindesmose).map((f) => f0(f.comprimentoMm)).join(' · ') + ' mm', fonte: null,
      regra: `perpendiculares à placa, de cortical a cortical (${r.furos.filter((f) => !f.unicortical && !f.sindesmose).map((f) => f1(f.medidaMm)).join(' · ')} mm) + 2 mm: ${SEM_FONTE}` },
    { rot: 'Parafusos no maléolo', valor: r.furos.filter((f) => f.unicortical).map((f) => f0(f.comprimentoMm)).join(' · ') + ' mm', fonte: null,
      regra: `abaixo da sindesmose, unicorticais: até a borda medial da fíbula − 2 mm, para não entrar na articulação: ${SEM_FONTE}` },
  ]
  if (r.sind) escolhas.push({ rot: 'Sindesmose', valor: `${f0(r.sind.comprimentoMm)} mm a ${f0(r.sind.alturaMm)} mm`, fonte: FONTES_FRATURAS.tornozeloSindesmose,
    regra: `paralelo ao plafond, ${r.sind.noFuro ? 'por um furo da placa' : 'fora da placa'} entre 2 e 3 cm acima dele; quatro corticais: ${f1(r.sind.larguraMm)} mm até a cortical medial da tíbia + 2 mm (o +2: ${SEM_FONTE})` })
  return { placaA, placaB, furos, r, escolhas }
}

/* ======================================================================================================== */
/* Úmero proximal: placa bloqueada                                                                            */
/* ======================================================================================================== */

/** marcos do fragmento da cabeça (com o tubérculo maior, na fratura do colo cirúrgico) */
export const CABECA_UMERO = ['cab1', 'cab2', 'cab3', 'topoCab', 'coloSup', 'coloInf', 'topoTub', 'tubLat'] as const

/**
 * Redução do úmero proximal (reserva): a cabeça (com o tubérculo) gira em torno da ponta inferior do colo anatômico
 * (a dobradiça medial) até o ângulo cabeça-diáfise chegar ao alvo. Construção do modelo, sem fonte.
 */
export function reduzirUmero<M extends Record<string, Vec>>(p: M, alvo: number, acd: (q: Record<string, Vec>) => number) {
  const giro = (q: Record<string, Vec>, g: number) => { const r = { ...q }; for (const k of CABECA_UMERO) if (q[k]) r[k] = girarGraus(q[k], p.coloInf, g); return r }
  let r: Record<string, Vec> = { ...p }, total = 0
  for (let i = 0; i < 3; i++) { const g = giroAteAlvo((x) => acd(giro(r, x)), alvo); if (!Number.isFinite(g) || Math.abs(g) < 1e-6) break; r = giro(r, g); total += g }
  return { p: r as M, graus: total, hoje: acd(p) }
}

/** comprimento de um parafuso que para antes do subcondral: até o círculo da cabeça − o desconto, de 2 em 2 mm */
export function ateSubcondral(a: Vec, d: Vec, centro: Vec, raio: number, mmPorPx: number, descontoMm = 4) {
  const w = sub(a, centro), b = ponto(w, d), q = ponto(w, w) - raio * raio, disc = b * b - q
  const t = disc >= 0 ? -b + Math.sqrt(disc) : Number.NaN
  const medidaMm = t > 0 ? t * mmPorPx : Number.NaN
  return { medidaMm, comprimentoMm: parafusoCurto(medidaMm, descontoMm) }
}

/* ======================================================================================================== */
/* Olécrano: banda de tensão (perfil)                                                                        */
/* ======================================================================================================== */

export const DIM_BANDA = { fioMm: 1.6, folgaIncisuraMm: 3, entreFiosMm: 4, alemCorticalMm: 2, furoAoTracoMm: 20, furoMm: 2, cerclagemGauge: 18 }
/** marcos do fragmento proximal do olécrano (andam na redução) */
export const PROXIMAIS_OLECRANO = ['bProx', 'inc1', 'inc2', 'ponta'] as const

/** Redução (reserva): o fragmento proximal translada até a borda articular dele encontrar a do distal. Sem fonte. */
export function reduzirOlecrano<M extends Record<string, Vec>>(p: M, mmPorPx: number) {
  const t = sub(p.bDist, p.bProx), r = { ...p } as Record<string, Vec>
  for (const k of PROXIMAIS_OLECRANO) if (p[k]) r[k] = soma(p[k], t)
  return { p: r as M, translacaoMm: Math.hypot(t.x, t.y) * mmPorPx }
}

/**
 * O furo da cerclagem: `DIM_BANDA.furoAoTracoMm` (20 mm, Rockwood: 2 cm) distal ao traço posterior, ao longo da ulna,
 * e `corticalPosteriorMm` para dentro da cortical posterior (AOSR). Usado no Planejar sozinho e no exemplo (AB-12).
 */
export function furoDaBanda(q: Record<string, Vec>, mmPorPx: number, corticalPosteriorMm: number): Vec {
  const u = unit(sub(q.ulB, q.ulA)), cp = unit(sub(q.cpB, q.cpA))
  const naPost = (x: Vec) => soma(q.cpA, esc(cp, ponto(sub(x, q.cpA), cp)))
  const base0 = naPost(soma(q.tPost, esc(u, DIM_BANDA.furoAoTracoMm / mmPorPx)))
  const paraAnt = (() => { const m = { x: -cp.y, y: cp.x }; return ponto(sub(q.cantA, q.cpA), m) > 0 ? m : esc(m, -1) })()
  return soma(base0, esc(paraAnt, corticalPosteriorMm / mmPorPx))
}

/**
 * Banda de tensão: dois fios de 1,6 mm da ponta do olécrano, passando por trás da incisura (tangentes ao círculo dela
 * com folga de 3 mm), até sair na cortical anterior distal ao traço (Rockwood); o segundo 4 mm atrás, paralelo; o furo
 * da cerclagem 2 cm distal ao traço posterior (Rockwood), 5 mm dentro da cortical posterior (AOSR). Folga, distância
 * entre os fios e a ponta 2 mm além da cortical: regra do modelo, sem fonte.
 */
export function planejarBanda(q: Record<string, Vec>, mmPorPx: number, inc: { centro: Vec; raio: number }, corticalPosteriorMm: number) {
  const D = DIM_BANDA, R = inc.raio + D.folgaIncisuraMm / mmPorPx
  const v = sub(inc.centro, q.ponta), L = Math.hypot(v.x, v.y)
  if (!(L > R)) return null
  const a = Math.asin(R / L), base = unit(v), tg = Math.sqrt(L * L - R * R)
  const dirs = [girar(base, a), girar(base, -a)]
  const nPost = (w: Vec) => { const n = { x: -w.y, y: w.x }; return ponto(sub(q.cpA, q.ponta), n) > 0 ? n : esc(n, -1) }
  // a tangente de trás: o ponto de tangência mais perto da cortical posterior
  const dPost = (w: Vec) => { const t = soma(q.ponta, esc(w, tg)); return Math.abs(cruz(unit(sub(q.cpB, q.cpA)), sub(t, q.cpA))) }
  const w = dPost(dirs[0]) < dPost(dirs[1]) ? dirs[0] : dirs[1], n = nPost(w)
  const ant = sub(q.cantB, q.cantA)
  const fio = (e: Vec) => {
    const x = intersecao(e, w, q.cantA, ant)
    if (!x || ponto(sub(x, e), w) <= 0) return null
    const ponta = soma(x, esc(w, D.alemCorticalMm / mmPorPx))
    return { e, p: ponta, comprimentoMm: dist(e, ponta) * mmPorPx }
  }
  const f1 = fio(q.ponta)
  if (!f1) return null
  // o segundo: 4 mm atrás na entrada e saindo 5 mm adiante na mesma cortical (quase paralelo, sem fonte)
  const e2 = soma(q.ponta, esc(n, D.entreFiosMm / mmPorPx))
  const x1 = sub(f1.p, esc(w, D.alemCorticalMm / mmPorPx)), x2 = soma(x1, esc(unit(ant), (ponto(unit(ant), w) >= 0 ? 1 : -1) * 5 / mmPorPx))
  const w2 = unit(sub(x2, e2)), p2 = soma(x2, esc(w2, D.alemCorticalMm / mmPorPx))
  const f2 = { e: e2, p: p2, comprimentoMm: dist(e2, p2) * mmPorPx }
  const furo = furoDaBanda(q, mmPorPx, corticalPosteriorMm)
  const escolhas: Escolha[] = [
    { rot: 'Fios', valor: `2 × ${f1v(D.fioMm)} mm · ${f0(f1.comprimentoMm)} e ${f0(f2.comprimentoMm)} mm`, fonte: FONTES_FRATURAS.olecranoBanda,
      regra: `da ponta do olécrano, por trás da incisura, saindo na cortical anterior distal ao traço; folga de ${D.folgaIncisuraMm} mm da incisura, ${D.entreFiosMm} mm entre os fios na entrada (5 mm na saída) e a ponta ${D.alemCorticalMm} mm além da cortical: ${SEM_FONTE}` },
    { rot: 'Furo da cerclagem', valor: `Ø ${f1v(D.furoMm)} mm a ${D.furoAoTracoMm} mm do traço`, fonte: FONTES_FRATURAS.olecranoBanda,
      regra: `2 cm distal ao traço na cortical posterior; ${corticalPosteriorMm} mm para dentro dela (AOSR, a conferir)` },
    { rot: 'Cerclagem', valor: `${D.cerclagemGauge} G em oito`, fonte: FONTES_FRATURAS.olecranoBanda, regra: 'das pontas dobradas dos fios, cruzando na face posterior, pelo furo transverso' },
  ]
  return { f1, f2, furo, escolhas }
}
const f1v = (v: number) => String(v).replace('.', ',')

/* ======================================================================================================== */
/* Planalto tibial: altura da placa pela jangada subcondral                                                  */
/* ======================================================================================================== */

/** a jangada (o parafuso mais alto da cabeça) a esta distância da linha do planalto, sem cruzá-la (regra do modelo) */
export const JANGADA_ALVO_MM = 3

/**
 * A altura da cabeça da placa (mm abaixo do rebordo) que põe a jangada subcondral (Campbell): de 3 a 20 mm, a que deixa
 * o parafuso mais alto da cabeça mais perto de `JANGADA_ALVO_MM` da linha do planalto sem cruzá-la. `jangada(altura)`
 * devolve a distância (mm) e se cruza.
 */
export function alturaPelaJangada(jangada: (alturaMm: number) => { mm: number; cruza: boolean } | null, min = 3, max = 20) {
  let melhor: { altura: number; mm: number } | null = null
  for (let h = min; h <= max; h++) {
    const j = jangada(h)
    if (!j || j.cruza || !Number.isFinite(j.mm)) continue
    if (!melhor || Math.abs(j.mm - JANGADA_ALVO_MM) < Math.abs(melhor.mm - JANGADA_ALVO_MM)) melhor = { altura: h, mm: j.mm }
  }
  return melhor
}

/* ======================================================================================================== */
/* Clavícula: placa superior                                                                                  */
/* ======================================================================================================== */

export const DIM_CLAV = { passoMm: 12, furos: 8, porLado: 3, faixaRw: [14, 18] as const }
export const LATERAIS_CLAVICULA = ['latA', 'latB', 'pontaLat', 'csLat'] as const

/**
 * Redução (reserva): o fragmento lateral gira até o eixo dele continuar o do medial, cai sobre esse eixo e encosta a
 * ponta na altura da ponta medial, ao longo dele (devolve o comprimento). Construção do modelo, sem fonte.
 */
export function reduzirClavicula<M extends Record<string, Vec>>(p: M, mmPorPx: number) {
  const dl = unit(sub(p.latA, p.latB)), dm = unit(sub(p.medA, p.medB))
  const g = (Math.atan2(cruz(dl, dm), ponto(dl, dm)) * 180) / Math.PI
  // depois do giro: o eixo lateral sobre o eixo medial (sem degrau) e a ponta lateral na altura da medial, ao longo dele
  const latA = girarGraus(p.latA, p.pontaLat, g)
  const nm = { x: -dm.y, y: dm.x }
  const t = soma(esc(nm, ponto(sub(p.medB, latA), nm)), esc(dm, ponto(sub(p.pontaMed, p.pontaLat), dm)))
  const r = { ...p } as Record<string, Vec>
  for (const k of LATERAIS_CLAVICULA) if (p[k]) r[k] = soma(girarGraus(p[k], p.pontaLat, g), t)
  return { p: r as M, graus: g, encurtamentoMm: Math.max(0, ponto(sub(p.pontaLat, p.pontaMed), dm)) * mmPorPx, translacaoMm: Math.hypot(t.x, t.y) * mmPorPx }
}

/**
 * Placa superior de 8 furos centrada no foco, na reta da cortical superior: três parafusos bicorticais em cada
 * fragmento (Rockwood) e o furo de cada lado do foco vazio; cada parafuso = a altura da clavícula no foco + 2 mm, de 2
 * em 2 (a altura igual em todos os furos e o +2: regra do modelo). A fonte descreve 14 a 18 mm.
 */
export function planejarClavicula(q: Record<string, Vec>, mmPorPx: number, modelo?: { comprimentoMm: number; furos: number; titulo: string; parafusos?: readonly number[] }) {
  const D = DIM_CLAV, dm = unit(sub(q.csA, q.csB)) // lateral → medial, na cortical superior
  const foco = medio(q.pontaMed, q.pontaLat)
  const F = soma(q.csB, esc(dm, ponto(sub(foco, q.csB), dm)))
  const meio = (modelo?.comprimentoMm ?? (D.furos * D.passoMm)) / 2
  const placaA = soma(F, esc(dm, -meio / mmPorPx)), placaB = soma(placaA, esc(dm, 40 / mmPorPx))
  const alturaMm = dist(q.largA, q.largB) * mmPorPx, paraf = parafusoBicortical(alturaMm, 2, modelo?.parafusos)
  const escolhas: Escolha[] = [
    { rot: 'Placa superior', valor: `${D.furos} furos, centrada no foco`, fonte: FONTES_FRATURAS.clavicula, regra: `três parafusos bicorticais em cada fragmento; o furo de cada lado do foco fica vazio; furos a cada ${D.passoMm} mm (molde: ${SEM_FONTE})` },
    { rot: 'Parafusos', valor: `${f0(paraf)} mm`, fonte: FONTES_FRATURAS.clavicula, regra: `de cortical a cortical: a altura no foco (${f1(alturaMm)} mm) + 2 mm, de 2 em 2 (a mesma altura em todos os furos e o +2: ${SEM_FONTE}); a fonte descreve ${D.faixaRw.join(' a ')} mm` },
  ]
  if (modelo) escolhas[0] = { rot: 'Placa superior', valor: modelo.titulo, fonte: 'Catálogo Medartis APTUS p. 108',
    regra: 'Modelo selecionado, centrado no foco. Posição aproximada, regra do modelo, sem fonte. Confira o lado e cada furo.' }
  const avisos = paraf < D.faixaRw[0] - 2 || paraf > D.faixaRw[1] + 2 ? [`Parafuso de ${f0(paraf)} mm, fora dos ${D.faixaRw.join(' a ')} mm que a fonte descreve: confira a escala e a altura.`] : []
  return { placaA, placaB, furos: modelo?.furos ?? D.furos, paraf, alturaMm, escolhas, avisos }
}

/* ======================================================================================================== */
/* Metacarpo (colo do 5º): fios anterógrados em buquê                                                         */
/* ======================================================================================================== */

export const DIM_MC = { fioMm: 1.2, pontaProfMm: 4, entradaMm: 4, abertoMm: 2.5 }

/**
 * Redução (reserva): a angulação do colo é volar e se vê na oblíqua: a cabeça gira em torno do meio do colo até
 * continuar o eixo da diáfise da oblíqua. No PA nada muda. Construção do modelo, sem fonte.
 */
export function reduzirMetacarpo<M extends Record<string, Vec>>(p: M) {
  const d = unit(sub(p.oDiaB, p.oDiaA)), h = unit(sub(p.oCab, p.oColo))
  const g = (Math.atan2(cruz(h, d), ponto(h, d)) * 180) / Math.PI
  return { p: { ...p, oCab: girarGraus(p.oCab, p.oColo, g) } as M, graus: g }
}

/**
 * Dois fios de 1,2 mm entrando pela base (4 mm acima do ponto marcado, o mesmo furo) e abrindo em buquê até a cabeça,
 * com a ponta 4 mm abaixo da ponta dela e 2,5 mm de cada lado do eixo (cerca de 3 mm do contorno). A técnica e o alvo subcondral: Green; o 1,2,
 * os 3 mm, os 4 mm e a abertura: regra do modelo, sem fonte.
 */
export function planejarFiosMetacarpo(q: Record<string, Vec>, mmPorPx: number) {
  const D = DIM_MC, px = (mm: number) => mm / mmPorPx
  const d = unit(sub(q.cabeca, q.base)), n = { x: -d.y, y: d.x }
  const alvo = soma(q.cabeca, esc(d, -px(D.pontaProfMm)))
  const e0 = soma(q.base, esc(d, px(D.entradaMm)))
  const fio1 = { e: soma(e0, esc(n, px(0.6))), p: soma(alvo, esc(n, px(D.abertoMm))) }
  const fio2 = { e: soma(e0, esc(n, -px(0.6))), p: soma(alvo, esc(n, -px(D.abertoMm))) }
  const comp = (f: { e: Vec; p: Vec }) => dist(f.e, f.p) * mmPorPx
  const c1 = comp(fio1), c2 = comp(fio2)
  const escolhas: Escolha[] = [
    { rot: 'Técnica', valor: 'fios anterógrados em buquê', fonte: FONTES_FRATURAS.metacarpoBouquet,
      regra: 'da base pelo canal até a cabeça, sem abrir o foco; a fonte descreve três fios pré-curvados, o molde mostra dois' },
    { rot: 'Fios', valor: `2 × ${f1(D.fioMm)} mm`, fonte: FONTES_FRATURAS.metacarpoFio, regra: `a fonte cita 0,9 a 1,1 mm noutra montagem; ${f1(D.fioMm)} mm é o do molde mais perto: ${SEM_FONTE}` },
    { rot: 'Comprimento no osso', valor: `${f0(c1)} e ${f0(c2)} mm`, fonte: FONTES_FRATURAS.metacarpoBouquet,
      regra: `da entrada, ${D.entradaMm} mm acima da base marcada, até ${D.pontaProfMm} mm abaixo da ponta da cabeça e ${f1(D.abertoMm)} mm de cada lado do eixo, cerca de 3 mm do contorno (os números: ${SEM_FONTE}); o fio é cortado fora do osso` },
  ]
  return { f1: fio1, f2: fio2, c1, c2, escolhas }
}
