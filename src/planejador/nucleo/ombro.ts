/**
 * Ombro, artroplastia anatômica e reversa: funções puras de medida e de critérios (sem interface).
 *
 * Convenções (as mesmas do úmero proximal): pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN quando
 * não calibrado: o campo em mm sai NaN e o em px continua valendo). Ângulos em graus. Lateral, medial, superior e
 * inferior vêm sempre dos pontos marcados (fossa, glenoide), nunca da orientação da imagem. Entrada degenerada
 * (vetor nulo, pontos não finitos) devolve NaN ou null, nunca lança.
 *
 * Reaproveita, sem cópia: `alturaCabecaTuberculo`, `distanciaAcromioCabeca` e `cabecaPorCirculo` (umeroProximal.ts),
 * reexportadas aqui. Os critérios de WALCH, HAMADA e SIRVEAUX só devolvem os graus COMPATÍVEIS com as respostas do
 * usuário; quem confirma o grau é o usuário. Moldes de implante: só geometria genérica, sem marca.
 *
 * Especificação: coordenacao/ESPECIFICACOES/ombro-artroplastia.md, seção 5.
 * Nenhum valor de referência é limite de decisão: ver REFERENCIAS_OMBRO (todos "conferir com o Tales").
 */
import { anguloEntre, anguloEntreRetas, cruz, dist, graus, norma, ponto, sub, type Vec } from './geometria'
import type { ReferenciaDeformidade } from './deformidade'
import type { Eixo, PxMm } from './radioDistal'

export { alturaCabecaTuberculo, distanciaAcromioCabeca, cabecaPorCirculo } from './umeroProximal'

/** Assoalho da fossa do supraespinal (referência dos ângulos beta e RSA). */
export interface Fossa {
  medial: Vec
  lateral: Vec
}

/** Tubérculos supra e infraglenoidal (bordas superior e inferior da glenoide). */
export interface Glenoide {
  sup: Vec
  inf: Vec
}

const NAO_NUM = Number.NaN

// ------------------------------------------------------------------ auxiliares seguros (geometria.ts lança)

function finito(...vs: Vec[]): boolean {
  return vs.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
}

function emPxMm(px: number, mmPx: number): PxMm {
  return { px, mm: px * mmPx }
}

/** Vetor unitário de a para b, ou null se coincidem ou há valor não finito. */
function direcao(a: Vec, b: Vec): Vec | null {
  if (!finito(a, b)) return null
  const v = sub(b, a)
  const n = norma(v)
  if (!(n > 0) || !Number.isFinite(n)) return null
  return { x: v.x / n, y: v.y / n }
}

/** Distância com sinal de p à reta a→b (positivo à esquerda de a→b, y para baixo); NaN se degenerada. */
function distanciaSinalSegura(p: Vec, a: Vec, b: Vec): number {
  const u = direcao(a, b)
  if (!u || !finito(p)) return NAO_NUM
  return cruz(u, sub(p, a))
}

function anguloSeguro(a: Vec, b: Vec): number {
  if (!finito(a, b) || norma(a) === 0 || norma(b) === 0) return NAO_NUM
  return anguloEntre(a, b)
}

/** Direção do eixo da glenoide (de inf para sup) e normal orientada para o lado de `ref`; null se degenerada. */
function eixoDaGlenoide(gl: Glenoide, ref: Vec): { s: Vec; n: Vec } | null {
  const s = direcao(gl.inf, gl.sup)
  if (!s || !finito(ref)) return null
  let n: Vec = { x: -s.y, y: s.x }
  const lado = ponto(sub(ref, gl.inf), n)
  if (!(Math.abs(lado) > 1e-12)) return null
  if (lado < 0) n = { x: -n.x, y: -n.y }
  return { s, n }
}

// ------------------------------------------------------------------ referências (conferir com o Tales)

/**
 * Valores citados na especificação. NÃO são limites de decisão: o app só os mostra ao lado da medida, com a fonte
 * e o selo "conferir". Quando as fontes divergem, `valor` fica null e cada fonte aparece em `faixas`;
 * `valor: null` sem `faixas` = sem fonte confirmada. Siglas: CB14-12 (Campbell 14, cap. 12), CB15-13 e CB15-51
 * (Campbell 15), RW35/RW36 (Rockwood), NT (Netter), mais os artigos citados na especificação.
 */
export const REFERENCIAS_OMBRO = {
  raioCabecaMm: { valor: 25, faixa: [20, 30], fonte: 'CB14-12 p. 600 e 601 (cerca de 25 mm; 20 a 30 em outros estudos)', revisado: false },
  raioCabecaCartilagemMm: { valor: 25.5, faixa: null, fonte: 'KELKAR, em RW35 (raio em cartilagem)', revisado: false },
  raioGlenoideCartilagemMm: { valor: 27.2, faixa: null, fonte: 'KELKAR, em RW35 (raio em cartilagem)', revisado: false },
  alturaGlenoideMm: { valor: null, faixa: [30, 48], fonte: 'CB14-12 p. 600 e 601', revisado: false },
  alturaCabecaTuberculoMm: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: null, faixa: [8, 10], fonte: 'CB14-12, Fig. 12.2 (margem articular 8 a 10 mm acima do topo do tubérculo)' },
      { valor: 9, faixa: [6, 10], fonte: 'RW36' },
    ],
    fonte: 'CB14-12; RW36 (8 a 10 contra 9, de 6 a 10)',
    revisado: false,
  },
  anguloColoDiafiseCampbellGraus: { valor: 45, faixa: [30, 50], fonte: 'CB14-12 (45 +- 5, de 30 a 50; mais perto de 50 nos artrósicos)', revisado: false },
  anguloCabecaDiafiseGraus: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: 135, faixa: null, fonte: 'CB14-12 convertido (90 + 45)' },
      { valor: 130, faixa: null, fonte: 'NT, cap. 3' },
      { valor: 131, faixa: [120, 140], fonte: 'RW36 via umero-proximal.md (90 + 41)' },
    ],
    fonte: 'CB14-12; NT; RW36 (convenções e valores divergem)',
    revisado: false,
  },
  acdComponenteHastaVaraGraus: { valor: 135, faixa: null, fonte: 'CB15-13; CB14-12 p. 627 (haste vara)', revisado: false },
  acdComponenteGrammontGraus: { valor: 155, faixa: null, fonte: 'CB15-13; CB14-12 p. 627 (desenho de GRAMMONT)', revisado: false },
  acdComponenteIntermediarioGraus: { valor: null, faixa: null, fonte: 'sem fonte confirmada (145 e valor intermediário de desenhos atuais, só ilustrativo)', revisado: false },
  diferencaRaioGlenoideAnatomicaMm: { valor: null, faixa: [2, 3], fonte: 'CB14-12 p. 600 e 601 (raio da glenoide 2 a 3 mm maior que o da cabeça)', revisado: false },
  diferencaRaioGlenoideProteticaMm: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: null, faixa: [2, 4], fonte: 'CB15-13 p. 594, Fig. 13.3 (preferido)' },
      { valor: null, faixa: [2, 6], fonte: 'CB15-13 p. 594 (desenhos atuais)' },
    ],
    fonte: 'CB15-13 p. 594',
    revisado: false,
  },
  offsetMedialMm: { valor: null, faixa: [4, 14], fonte: 'CB14-12 p. 604 (BOILEAU e WALCH)', revisado: false },
  centroCabecaMedialAoCentroDiafiseMm: { valor: 6.9, faixa: null, fonte: 'CB14-12 p. 604 (BOILEAU e WALCH)', revisado: false },
  centroCabecaPosteriorAoCentroDiafiseMm: { valor: 2.6, faixa: null, fonte: 'CB14-12 p. 604 (BOILEAU e WALCH); não sai do AP', revisado: false },
  offsetLateralMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (o Campbell só descreve o efeito; comparar com o lado sadio)', revisado: false },
  malposicaoContatoSubacromialMm: { valor: 4, faixa: null, fonte: 'CB14-12 p. 601 (cadáver: mais de 4 mm aumentou o contato subacromial)', revisado: false },
  malposicaoPerdaMovimentoMm: { valor: 8, faixa: null, fonte: 'CB14-12 p. 601 (cadáver: 8 mm em qualquer direção diminuíram o movimento passivo)', revisado: false },
  anguloBetaGraus: { valor: null, faixa: null, fonte: 'sem fonte confirmada (MAURER 2012 só conferido quanto à reprodutibilidade)', revisado: false },
  anguloRSAGraus: { valor: 25, faixa: null, fonte: 'BOILEAU 2019 (média 25 +- 8 na radiografia, artropatia do manguito; não vale para ombro normal)', revisado: false },
  tsaMenorQueRsaGraus: { valor: 10, faixa: null, fonte: 'BOILEAU 2019 (TSA em média 10 +- 5 menor que o RSA)', revisado: false },
  anguloCriticoOmbroGraus: { valor: 35, faixa: null, fonte: 'Campbell, 15ª ed., p. 2456 e Moor 2013, p. 935', revisado: false },
  indiceAcromial: { valor: null, faixa: null, fonte: 'Nyffeler 2006, p. 800, média de 0,64 ± 0,06 em controles, sem fonte confirmada para um corte individual', revisado: false },
  iauSugereRoturaMm: { valor: 7, faixa: null, fonte: 'CB15-51 (menor que 7 mm sugere rotura do manguito)', revisado: false },
  iauRoturaMacicaMm: { valor: 5, faixa: null, fonte: 'CB15-51 (menor que 5 mm, rotura maciça)', revisado: false },
  iauHamadaGrau1Mm: { valor: 6, faixa: null, fonte: 'CB15-51, Tabela 51.4 (grau 1: acima de 6 mm)', revisado: false },
  iauHamadaGrau2Mm: { valor: 5, faixa: null, fonte: 'CB15-51, Tabela 51.4 (grau 2: 5 mm ou menos); entre 5 e 6 mm a tabela não define', revisado: false },
  iauNormalMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada no acervo', revisado: false },
  lsaGraus: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: null, faixa: [75, 95], fonte: 'BOUTSIADIS 2018, citado por revisões (original não lido)' },
      { valor: null, faixa: [80, 100], fonte: 'estudo de desenho lateralizado, citado em PMC11417055' },
    ],
    fonte: 'BOUTSIADIS 2018 (não BOILEAU); correlação marginal em outros estudos',
    revisado: false,
  },
  dsaGraus: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: null, faixa: [40, 65], fonte: 'BOUTSIADIS 2018, citado por revisões (original não lido)' },
      { valor: null, faixa: [40, 45], fonte: 'estudo de desenho lateralizado, citado em PMC11417055' },
    ],
    fonte: 'BOUTSIADIS 2018 (não BOILEAU); influência do desenho em PMC11856366',
    revisado: false,
  },
  placaBaseInclinacaoInferiorGraus: { valor: null, faixa: [10, 15], fonte: 'CB14-12, técnica 12.3, p. 616 e 617', revisado: false },
  placaBaseMaisBaixaMm: { valor: null, faixa: [1, 2], fonte: 'CB14-12, técnica 12.3 (1 a 2 mm mais baixa; o texto não deixa claro se abaixo da borda ou rente a ela)', revisado: false },
  notchingFrequenciaPorcento: { valor: null, faixa: [10, 96], fonte: 'CB14-12 p. 627; CB15-13 (frequência relatada de notching)', revisado: false },
} as const satisfies Record<string, ReferenciaDeformidade>

// ------------------------------------------------------------------ inclinação da glenoide

/**
 * Inclinação com sinal de a→b contra a perpendicular à fossa (graus, -90 a 90): positivo = inferior, negativo =
 * superior. NaN se a fossa ou o segmento têm comprimento zero.
 */
export function inclinacaoContraFossa(fossa: Fossa, a: Vec, b: Vec): number {
  const f = direcao(fossa.medial, fossa.lateral)
  if (!f || !finito(a, b)) return NAO_NUM
  const v = sub(b, a)
  if (!(norma(v) > 0)) return NAO_NUM
  let p: Vec = { x: -f.y, y: f.x }
  if (ponto(v, p) < 0) p = { x: -p.x, y: -p.y }
  return graus(Math.atan2(ponto(v, f), ponto(v, p)))
}

/** Ângulo beta de MAURER (0 a 180) no GRASHEY: 90 + inclinação da glenoide (inf→sup) contra a fossa. */
export function anguloBeta(fossa: Fossa, gl: Glenoide): number {
  return 90 + inclinacaoContraFossa(fossa, gl.inf, gl.sup)
}

/** Ângulo RSA de BOILEAU: inclinação (sem sinal) da parte inferior da glenoide e o sentido. */
export function anguloRSA(
  fossa: Fossa,
  glenoInf: Vec,
  glenoTercoInf: Vec,
): { graus: number; sentido: 'inferior' | 'superior' | 'neutro' } {
  const incl = inclinacaoContraFossa(fossa, glenoInf, glenoTercoInf)
  if (!Number.isFinite(incl)) return { graus: NAO_NUM, sentido: 'neutro' }
  const sentido = incl > 1e-9 ? 'inferior' : incl < -1e-9 ? 'superior' : 'neutro'
  return { graus: Math.abs(incl), sentido }
}

/** Ângulo TSA (glenoide inteira), sem sinal. */
export function anguloTSA(fossa: Fossa, gl: Glenoide): number {
  return Math.abs(inclinacaoContraFossa(fossa, gl.inf, gl.sup))
}

// ------------------------------------------------------------------ acrômio

/** Ângulo crítico do ombro (MOOR): linha da glenoide contra a linha da borda inferior da glenoide ao acrômio lateral. */
export function anguloCriticoOmbro(gl: Glenoide, acromioLateral: Vec): number {
  return anguloSeguro(sub(gl.sup, gl.inf), sub(acromioLateral, gl.inf))
}

/** Índice acromial (NYFFELER): distância do plano da glenoide ao acrômio lateral sobre a da cabeça lateral. NaN se a da cabeça é zero. */
export function indiceAcromial(gl: Glenoide, acromioLateral: Vec, cabecaLateral: Vec): number {
  const ga = distanciaSinalSegura(acromioLateral, gl.inf, gl.sup)
  const gh = distanciaSinalSegura(cabecaLateral, gl.inf, gl.sup)
  // Os dois marcos laterais precisam estar do mesmo lado da glenoide, inclusive na imagem espelhada.
  if (!(ga * gh > 0)) return NAO_NUM
  return ga / gh
}

// ------------------------------------------------------------------ offsets

/**
 * Offset umeral lateral: distância direta da base do coracoide à borda lateral do tubérculo maior (a que a fonte
 * descreve) e, com eixo, a componente perpendicular ao eixo da diáfise (null sem eixo válido).
 */
export function offsetLateral(
  coracoideBase: Vec,
  tuberculoLateral: Vec,
  eixo: Eixo | null,
  mmPx: number,
): { direta: PxMm; perpendicular: PxMm | null } {
  const pxDireta = finito(coracoideBase, tuberculoLateral) ? dist(coracoideBase, tuberculoLateral) : NAO_NUM
  const u = eixo ? direcao(eixo.prox, eixo.dist) : null
  const perpendicular =
    u && finito(coracoideBase, tuberculoLateral)
      ? emPxMm(Math.abs(cruz(u, sub(tuberculoLateral, coracoideBase))), mmPx)
      : null
  return { direta: emPxMm(pxDireta, mmPx), perpendicular }
}

/** Offset umeral medial: distância (sempre >= 0) do centro da cabeça ao eixo do canal. */
export function offsetMedial(eixo: Eixo, centroCabeca: Vec, mmPx: number): PxMm {
  return emPxMm(Math.abs(distanciaSinalSegura(centroCabeca, eixo.prox, eixo.dist)), mmPx)
}

// ------------------------------------------------------------------ componente umeral e centro de rotação

/** ACD do corte ou do componente: `acd` = 90 + ângulo do corte contra o eixo; `complemento` = 180 - acd (como o Campbell escreve). */
export function anguloCervicodiafisario(eixo: Eixo, corteA: Vec, corteB: Vec): { acd: number; complemento: number } {
  const u = direcao(eixo.prox, eixo.dist)
  const c = direcao(corteA, corteB)
  if (!u || !c) return { acd: NAO_NUM, complemento: NAO_NUM }
  const acd = 90 + anguloEntreRetas(c, u)
  return { acd, complemento: 180 - acd }
}

/**
 * Deslocamento do centro de rotação (depois menos antes) em duas direções dadas pela glenoide: lateral (normal à
 * linha da glenoide, para o lado de `ladoCabeca`; negativo = medialização) e distal (positivo = distalização).
 * NaN se a glenoide é degenerada ou `ladoCabeca` está sobre a linha dela.
 */
export function deslocamentoCentro(
  gl: Glenoide,
  ladoCabeca: Vec,
  crAntes: Vec,
  crDepois: Vec,
  mmPx: number,
): { lateralMm: number; distalMm: number; lateralPx: number; distalPx: number } {
  const e = eixoDaGlenoide(gl, ladoCabeca)
  if (!e || !finito(crAntes, crDepois)) {
    return { lateralMm: NAO_NUM, distalMm: NAO_NUM, lateralPx: NAO_NUM, distalPx: NAO_NUM }
  }
  const d = sub(crDepois, crAntes)
  const lateralPx = ponto(d, e.n)
  const distalPx = -ponto(d, e.s)
  return { lateralMm: lateralPx * mmPx, distalMm: distalPx * mmPx, lateralPx, distalPx }
}

/** LSA (BOUTSIADIS): vértice no acrômio lateral, entre a linha ao tubérculo supraglenoidal e a ao ponto mais lateral do tubérculo maior. */
export function anguloLSA(acromioLateral: Vec, glenoSup: Vec, tuberculoLateral: Vec): number {
  return anguloSeguro(sub(glenoSup, acromioLateral), sub(tuberculoLateral, acromioLateral))
}

/** DSA (BOUTSIADIS): vértice no tubérculo supraglenoidal, entre a linha ao acrômio lateral e a ao ponto mais alto do tubérculo maior. */
export function anguloDSA(acromioLateral: Vec, glenoSup: Vec, topoTuberculo: Vec): number {
  return anguloSeguro(sub(acromioLateral, glenoSup), sub(topoTuberculo, glenoSup))
}

// ------------------------------------------------------------------ placa base e notching (reversa)

/**
 * Posição da placa base: `alturaBase` ao longo da glenoide (negativo = abaixo da borda inferior), inclinação da
 * face contra a perpendicular à fossa (positivo = inferior) e, com a glenosfera, quanto ela passa da borda inferior
 * (positivo = passa).
 */
export function posicaoPlacaBase(
  gl: Glenoide,
  fossa: Fossa,
  baseSup: Vec,
  baseInf: Vec,
  glenosferaInf: Vec | null,
  mmPx: number,
): { alturaBase: PxMm; inclinacaoGraus: number; excessoInferior: PxMm | null } {
  const s = direcao(gl.inf, gl.sup)
  const alturaPx = s && finito(baseInf) ? ponto(sub(baseInf, gl.inf), s) : NAO_NUM
  const excesso =
    glenosferaInf === null ? null : emPxMm(s && finito(glenosferaInf) ? ponto(sub(gl.inf, glenosferaInf), s) : NAO_NUM, mmPx)
  return {
    alturaBase: emPxMm(alturaPx, mmPx),
    inclinacaoGraus: inclinacaoContraFossa(fossa, baseInf, baseSup),
    excessoInferior: excesso,
  }
}

/**
 * Posição do limite do notching em relação ao parafuso inferior: `tocaParafuso` quando a distância à reta do
 * parafuso é menor que a tolerância (padrão 1 mm, só de desenho) e `alemDoParafuso` quando o ponto está do lado
 * da placa (`baseSup`) e passa da tolerância. Sem calibração (mm NaN) os dois ficam false; o grau é do usuário.
 */
export function notchingRelativo(
  notchLimite: Vec,
  parafusoEntrada: Vec,
  parafusoPonta: Vec,
  baseSup: Vec,
  mmPx: number,
  toleranciaMm = 1,
): { tocaParafuso: boolean; alemDoParafuso: boolean; distanciaMm: number } {
  const dn = distanciaSinalSegura(notchLimite, parafusoEntrada, parafusoPonta)
  const db = distanciaSinalSegura(baseSup, parafusoEntrada, parafusoPonta)
  if (!Number.isFinite(dn) || !Number.isFinite(db)) return { tocaParafuso: false, alemDoParafuso: false, distanciaMm: NAO_NUM }
  const distanciaMm = Math.abs(dn) * mmPx
  if (!Number.isFinite(distanciaMm)) return { tocaParafuso: false, alemDoParafuso: false, distanciaMm }
  const mesmoLado = dn * db > 0
  return {
    tocaParafuso: distanciaMm < toleranciaMm,
    alemDoParafuso: mesmoLado && distanciaMm > toleranciaMm,
    distanciaMm,
  }
}

// ------------------------------------------------------------------ comparações simples

/** Diferença de raio glenoide menos cabeça, em mm (referência: 2 a 4 mm preferidos nas próteses). */
export function diferencaRaioGlenoide(raioCabecaMm: number, raioGlenoideMm: number): number {
  return raioGlenoideMm - raioCabecaMm
}

/** Variação depois menos antes (px e mm). */
export function variacao(antes: PxMm, depois: PxMm): PxMm {
  return { px: depois.px - antes.px, mm: depois.mm - antes.mm }
}

// ------------------------------------------------------------------ critérios (o usuário confirma o grau)

type GrauHamada = 1 | 2 | 3 | 4 | 5

/**
 * Graus de HAMADA compatíveis (CB15-51, Tabela 51.4). Com colapso da cabeça: só o 5. Intervalo acima de 6 mm: 1;
 * até 5 mm: 2, 3 ou 4 (concavidade e estreitamento refinam). Com o colapso não respondido (null), o 5 continua possível em qualquer faixa do intervalo. Entre 5 e 6 mm (6 incluso) a tabela não define:
 * `lacuna` true e o intervalo não entra; sem intervalo, valem só as respostas qualitativas.
 */
export function criteriosHamada(c: {
  iauMm: number | null
  concavidadeAcromio: boolean | null
  estreitamentoGU: boolean | null
  colapsoCabeca: boolean | null
}): { possiveis: GrauHamada[]; lacuna: boolean } {
  if (c.colapsoCabeca === true) return { possiveis: [5], lacuna: false }
  const iau = c.iauMm !== null && Number.isFinite(c.iauMm) ? c.iauMm : null
  let lacuna = false
  let cand: GrauHamada[]
  if (iau === null) cand = c.colapsoCabeca === false ? [1, 2, 3, 4] : [1, 2, 3, 4, 5]
  else if (iau > 6) cand = c.colapsoCabeca === false ? [1] : [1, 5]
  else if (iau <= 5) cand = c.colapsoCabeca === false ? [2, 3, 4] : [2, 3, 4, 5]
  else {
    lacuna = true
    cand = c.colapsoCabeca === false ? [1, 2, 3, 4] : [1, 2, 3, 4, 5]
  }
  if (c.concavidadeAcromio === true) cand = cand.filter((g) => g >= 3)
  if (c.concavidadeAcromio === false) cand = cand.filter((g) => g <= 2 || g === 5)
  if (c.estreitamentoGU === true) cand = cand.filter((g) => g >= 4)
  if (c.estreitamentoGU === false) cand = cand.filter((g) => g !== 4)
  if (c.colapsoCabeca === false) cand = cand.filter((g) => g !== 5)
  return { possiveis: cand, lacuna }
}

type GrauSirveaux = 0 | 1 | 2 | 3 | 4

/**
 * Graus do notching (SIRVEAUX, NÉROT) compatíveis. Respostas cumulativas: alcançar o parafuso vale para 2, 3 e 4;
 * passar além, para 3 e 4; estender sob a placa, só 4; limitado ao pilar, só 1; sem defeito, só 0.
 */
export function criteriosSirveaux(c: {
  defeito: boolean | null
  limitadoAoPilar: boolean | null
  alcancaParafuso: boolean | null
  alemDoParafuso: boolean | null
  sobPlacaBase: boolean | null
}): { possiveis: GrauSirveaux[] } {
  if (c.defeito === false) return { possiveis: [0] }
  let cand: GrauSirveaux[] = c.defeito === true ? [1, 2, 3, 4] : [0, 1, 2, 3, 4]
  const so = (grupo: GrauSirveaux[], sim: boolean | null) => {
    if (sim === true) cand = cand.filter((g) => grupo.includes(g))
    else if (sim === false) cand = cand.filter((g) => !grupo.includes(g))
  }
  so([1], c.limitadoAoPilar)
  so([2, 3, 4], c.alcancaParafuso)
  so([3, 4], c.alemDoParafuso)
  so([4], c.sobPlacaBase)
  return { possiveis: cand }
}

type TipoWalch = 'A1' | 'A2' | 'B1' | 'B2' | 'B3' | 'C' | 'D'

/**
 * Tipos de WALCH (modificada por BERCIK, CB14-12 Tabela 12.3) compatíveis com as respostas. Classificação axial
 * (TC): o app só mostra o critério. Sem resposta que exclua, B1 é o tipo posterior sem segunda concavidade.
 */
export function criteriosWalch(c: {
  cabecaCentrada: boolean | null
  linhaCortaCabeca: boolean | null
  biconcava: boolean | null
  retroversaoMaior15ComSubluxacao70: boolean | null
  displasicaRetroversaoMaior25: boolean | null
  anterior: boolean | null
}): { possiveis: TipoWalch[] } {
  let cand: TipoWalch[] = ['A1', 'A2', 'B1', 'B2', 'B3', 'C', 'D']
  const so = (grupo: TipoWalch[], sim: boolean | null) => {
    if (sim === true) cand = cand.filter((t) => grupo.includes(t))
    else if (sim === false) cand = cand.filter((t) => !grupo.includes(t))
  }
  so(['A1', 'A2'], c.cabecaCentrada)
  if (c.linhaCortaCabeca === true) cand = cand.filter((t) => t === 'A2')
  else if (c.linhaCortaCabeca === false) cand = cand.filter((t) => t !== 'A2')
  so(['B2'], c.biconcava)
  so(['B3'], c.retroversaoMaior15ComSubluxacao70)
  so(['C'], c.displasicaRetroversaoMaior25)
  so(['D'], c.anterior)
  return { possiveis: cand }
}
