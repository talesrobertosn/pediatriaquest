/**
 * Úmero proximal: funções puras de medida (sem interface), definidas só pelos pontos marcados.
 *
 * Convenções (as mesmas do rádio distal): pontos em px da imagem (y para baixo); `mmPx` em mm por px
 * (NaN quando não calibrado: o campo em mm sai NaN e o em px continua valendo). Ângulos em graus.
 * Eixo da diáfise `{ prox, dist }`: `u` aponta para distal. Medial e lateral vêm dos pontos, nunca da
 * orientação da imagem. Entrada degenerada devolve NaN ou null, nunca lança.
 *
 * Especificação: coordenacao/ESPECIFICACOES/umero-proximal.md, seção 6.
 * Nenhum valor clínico é limite de decisão: ver REFERENCIAS_UMERO_PROXIMAL (todos "conferir com o Tales").
 */
import { ajustarCirculo, anguloEntre, cruz, dist, medio, norma, ponto, sub, type Circulo, type Vec } from './geometria'
import type { Eixo, PxMm } from './radioDistal'

export type { Eixo, PxMm } from './radioDistal'

/**
 * Valores de referência citados na especificação. NÃO são limites de decisão: o app só os mostra
 * ao lado da medida, com a fonte e o selo "conferir". `valor: null` = sem fonte confirmada.
 */
export const REFERENCIAS_UMERO_PROXIMAL = {
  anguloCabecaDiafiseGraus: { valor: 131, faixa: [120, 140], fonte: 'Rockwood 10ª ed., cap. 36, PDF 1347 (colo anatômico a 41°, de 30° a 50°, somando 90°). Jia et al., 2017, fig. 1A', revisado: false },
  retroversaoGraus: { valor: 17, faixa: [-5, 50], fonte: 'RW36 (retroversão 17, de 5 de anteversão a 50 de retroversão)', revisado: false },
  raioCabecaMm: { valor: 25, faixa: [23, 29], fonte: 'RW36', revisado: false },
  alturaCabecaTuberculoMm: { valor: 9, faixa: [6, 10], fonte: 'RW36 (topo do tubérculo maior 9 mm abaixo do topo da cabeça)', revisado: false },
  neerTranslacaoMm: { valor: 10, faixa: null, fonte: 'NEER 1970; RW36 (parte desviada: pelo menos 1 cm)', revisado: false },
  neerAngulacaoGraus: { valor: 45, faixa: null, fonte: 'NEER 1970; RW36 (parte desviada: pelo menos 45)', revisado: false },
  tuberculoAcimaCabecaValgoMm: { valor: 5, faixa: null, fonte: 'RW36 (Mayo/FJD, valgo: pelo menos 5 mm acima da cabeça)', revisado: false },
  extensaoMetafisariaMm: { valor: 8, faixa: null, fonte: 'HERTEL 2004 (menor que 8); RW36 (8 ou menos); CB15 p. 2775.e1 (menor que 8)', revisado: false },
  dobradicaMedialMm: { valor: 2, faixa: null, fonte: 'CB15 p. 2775.e1 (desviada mais de 2 mm; texto original não lido)', revisado: false },
  translacaoPerdaReducaoMm: { valor: 4, faixa: null, fonte: 'RW36 (desvio cabeça-diáfise maior que 4 mm, perda da redução com placa)', revisado: false },
  espessuraCorticalSomadaMm: { valor: 4, faixa: null, fonte: 'CB15 p. 2775.e1 (menor que 4 mm); níveis de medida de TINGART 2003 não lidos', revisado: false },
  acromioCabecaAumentoMm: { valor: 20, faixa: null, fonte: 'RW36 (varo posteromedial, autores: até 20 mm a mais que o outro lado; construção não confirmada)', revisado: false },
  descontoParafusoMm: { valor: 4, faixa: null, fonte: 'RW36 (descontar 4 mm do medidor)', revisado: false },
  descontoParafusoCimentoMm: { valor: 6, faixa: null, fonte: 'RW36 (descontar 6 mm se for cimentar)', revisado: false },
  placaAbaixoTuberculoMm: { valor: 5, faixa: [5, 8], fonte: 'RW36 (pelo menos 5 mm abaixo do topo do tubérculo maior); AO SR (5 a 8 mm; uma página diz 5 a 7)', revisado: false },
  calcarSubcondralMm: { valor: 5, faixa: null, fonte: 'GARDNER 2007, citado por outros autores (ponta a menos de 5 mm do subcondral); conferir no original', revisado: false },
  efeitoRotacaoNoAcdGraus: { valor: null, faixa: null, fonte: 'Sem correção universal. Sepehri et al., 2024, p. 1078–1084 e Malavolta et al., 2016, p. 543–547 estudaram populações diferentes.', revisado: false },
} as const

const NAO_NUM = Number.NaN

function emPxMm(px: number, mmPx: number): PxMm {
  return { px, mm: px * mmPx }
}

/** Vetor unitário de a para b, ou null se coincidem ou há valor não finito. */
function direcao(a: Vec, b: Vec): Vec | null {
  const v = sub(b, a)
  const n = norma(v)
  if (!(n > 0) || !Number.isFinite(n)) return null
  return { x: v.x / n, y: v.y / n }
}

function direcaoDoEixo(eixo: Eixo): Vec | null {
  return direcao(eixo.prox, eixo.dist)
}

/**
 * Ângulo cabeça-diáfise (0 a 180): eixo da diáfise (distal) contra o eixo da cabeça, perpendicular ao plano
 * do colo anatômico e orientado para o lado da cabeça (a ordem de coloSup e coloInf não importa).
 */
export function anguloCabecaDiafise(eixo: Eixo, coloSup: Vec, coloInf: Vec, cabeca: Vec): number {
  const u = direcaoDoEixo(eixo)
  const c = direcao(coloInf, coloSup)
  if (!u || !c) return NAO_NUM
  let h: Vec = { x: -c.y, y: c.x }
  if (ponto(sub(cabeca, medio(coloSup, coloInf)), h) < 0) h = { x: -h.x, y: -h.y }
  return anguloEntre(u, h)
}

/**
 * Perpendicular ao segmento articular orientada para o arco (Jia, fig. 1A).
 * O centro do círculo pode cair na corda ou além dela. Usá-lo para escolher
 * o lado da normal pode inverter o ângulo ao mover um único ponto do arco.
 */
export function normalArticular(sup: Vec, inf: Vec, arco: Vec[]): Vec | null {
  const colo = direcao(inf, sup)
  if (!colo || !arcoValido(arco)) return null
  const n = { x: -colo.y, y: colo.x }
  const projecoes = arco.map(p => ponto(n, sub(p, inf)))
  const mais = Math.max(...projecoes), menos = Math.min(...projecoes)
  if (!Number.isFinite(mais + menos) || (mais > 0 && menos < 0) || mais === menos) return null
  return mais > 0 ? n : { x: -n.x, y: -n.y }
}

export function acdPeloArco(eixo: Eixo, sup: Vec, inf: Vec, arco: Vec[]): number {
  const n = normalArticular(sup, inf, arco)
  const u = direcaoDoEixo(eixo)
  return n && u ? anguloEntre(u, n) : NAO_NUM
}

/** Angulação de Neer: desvio do ACD em relação à referência; menor que a referência = varo, maior = valgo. */
export function angulacaoNeer(
  acd: number,
  acdReferencia: number,
): { graus: number; sentido: 'varo' | 'valgo' | 'neutro' } {
  const dif = acd - acdReferencia
  if (!Number.isFinite(dif)) return { graus: NAO_NUM, sentido: 'neutro' }
  const sentido = dif < -1e-9 ? 'varo' : dif > 1e-9 ? 'valgo' : 'neutro'
  return { graus: Math.abs(dif), sentido }
}

/** Altura cabeça-tubérculo maior, ao longo do eixo: positivo = tubérculo abaixo do topo da cabeça (o normal). */
export function alturaCabecaTuberculo(eixo: Eixo, topoCabeca: Vec, topoTuberculo: Vec, mmPx: number): PxMm {
  const u = direcaoDoEixo(eixo)
  if (!u) return emPxMm(NAO_NUM, mmPx)
  return emPxMm(ponto(sub(topoTuberculo, topoCabeca), u), mmPx)
}

/**
 * Deslocamento do fragmento em relação ao leito: total, axial (negativo = para proximal) e transversal
 * (sinal só para desenho). Com eixo degenerado, só o total vale.
 */
export function deslocamento(
  eixo: Eixo,
  leito: Vec,
  fragmento: Vec,
  mmPx: number,
): { totalMm: number; axialMm: number; transversalMm: number; totalPx: number } {
  const d = sub(fragmento, leito)
  const totalPx = norma(d)
  const u = direcaoDoEixo(eixo)
  return {
    totalPx,
    totalMm: totalPx * mmPx,
    axialMm: u ? ponto(d, u) * mmPx : NAO_NUM,
    transversalMm: u ? cruz(u, d) * mmPx : NAO_NUM,
  }
}

/**
 * Translação cabeça-diáfise no colo cirúrgico (perpendicular ao eixo) e fração da largura da diáfise
 * (1 ou mais = sem contato). `fracao` é NaN sem largura válida.
 */
export function translacaoCabecaDiafise(
  eixo: Eixo,
  corticalCabeca: Vec,
  corticalDiafise: Vec,
  larguraA: Vec | null,
  larguraB: Vec | null,
  mmPx: number,
): { mm: number; px: number; fracao: number } {
  const u = direcaoDoEixo(eixo)
  const px = u ? Math.abs(cruz(u, sub(corticalDiafise, corticalCabeca))) : NAO_NUM
  const largura = larguraA && larguraB ? dist(larguraA, larguraB) : NAO_NUM
  return { px, mm: px * mmPx, fracao: largura > 0 ? px / largura : NAO_NUM }
}

/** Extensão metafisária posteromedial: da margem articular inferior à ponta do calcar preso à cabeça. */
export function extensaoMetafisaria(margemArticularInferior: Vec, pontaCalcar: Vec, mmPx: number): PxMm {
  return emPxMm(dist(margemArticularInferior, pontaCalcar), mmPx)
}

/** Desvio da dobradiça medial: distância do ponto da cortical medial da cabeça à reta da cortical medial da diáfise. */
export function desvioDobradica(corticalDiafA: Vec, corticalDiafB: Vec, corticalCabeca: Vec, mmPx: number): PxMm {
  const t = direcao(corticalDiafA, corticalDiafB)
  if (!t) return emPxMm(NAO_NUM, mmPx)
  return emPxMm(Math.abs(cruz(t, sub(corticalCabeca, corticalDiafA))), mmPx)
}

/**
 * Espessura cortical somada: média, entre os níveis, de (medial + lateral) em mm. Cada nível é
 * [medExt, medInt, latExt, latInt]. NaN se a lista é vazia.
 */
export function espessuraCorticalSomada(niveis: [Vec, Vec, Vec, Vec][], mmPx: number): number {
  if (niveis.length === 0) return NAO_NUM
  let total = 0
  for (const [medExt, medInt, latExt, latInt] of niveis) total += dist(medExt, medInt) + dist(latExt, latInt)
  return (total / niveis.length) * mmPx
}

/** Distância acrômio-cabeça (face inferior do acrômio ao topo da cabeça); a construção exata não está confirmada. */
export function distanciaAcromioCabeca(acromio: Vec, topoCabeca: Vec, mmPx: number): PxMm {
  return emPxMm(dist(acromio, topoCabeca), mmPx)
}

// Dois pontos repetidos podem deixar resíduo de arredondamento no ajuste e gerar um círculo fictício.
// Teste de área relativa à escala dos vetores, só para precisão numérica.
function arcoValido(pontos: Vec[]): boolean {
  if (pontos.length < 3 || pontos.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return false
  const vetores = pontos.slice(1).map(p => sub(p, pontos[0]))
  const base = vetores.find(v => norma(v) > 0)
  return !!base && vetores.some(v => Math.abs(cruz(base, v)) > Number.EPSILON * norma(base) * norma(v))
}

/** Círculo ajustado à cúpula da cabeça e raio em mm. null com menos de 3 pontos ou pontos colineares. */
export function cabecaPorCirculo(pontos: Vec[], mmPx: number): { circulo: Circulo; raioMm: number } | null {
  if (!arcoValido(pontos)) return null
  try {
    const circulo = ajustarCirculo(pontos)
    if (!(circulo.raio > 0) || !Number.isFinite(circulo.raio)) return null
    return { circulo, raioMm: circulo.raio * mmPx }
  } catch {
    return null
  }
}

/** Distância da ponta ao círculo subcondral: positivo = ponta dentro da cabeça; negativo = além, na projeção. */
export function distanciaPontaSubcondral(circulo: Circulo, ponta: Vec, mmPx: number): PxMm {
  return emPxMm(circulo.raio - dist(ponta, circulo.centro), mmPx)
}

/** Comprimento que a fonte descreve: medido até o subcondral menos 4 mm (6 mm com cimento). Não escolhe o parafuso. */
export function comprimentoDescritoPelaFonte(medidoAteSubcondralMm: number, cimento: boolean): number {
  return medidoAteSubcondralMm - (cimento ? 6 : 4)
}

/**
 * Parafuso do calcar: `inferomedial` = ponta distal ao centro da cabeça (ao longo do eixo) e do lado oposto à
 * placa (medial). O lado medial é dado pela entrada: da entrada para o centro. Eixo degenerado, ou entrada
 * alinhada ao centro no sentido transversal (lado indefinido): `inferomedial` false. A distância ao subcondral
 * (mm, positiva = dentro) vale sempre.
 */
export function parafusoCalcar(
  circulo: Circulo,
  eixo: Eixo,
  entrada: Vec,
  ponta: Vec,
  mmPx: number,
): { inferomedial: boolean; distanciaSubcondralMm: number } {
  const distanciaSubcondralMm = (circulo.raio - dist(ponta, circulo.centro)) * mmPx
  const u = direcaoDoEixo(eixo)
  if (!u) return { inferomedial: false, distanciaSubcondralMm }
  let m: Vec = { x: -u.y, y: u.x }
  const lado = ponto(sub(circulo.centro, entrada), m)
  if (lado === 0) return { inferomedial: false, distanciaSubcondralMm }
  if (lado < 0) m = { x: -m.x, y: -m.y }
  const d = sub(ponta, circulo.centro)
  return { inferomedial: ponto(d, u) > 0 && ponto(d, m) > 0, distanciaSubcondralMm }
}

/** Distância do topo da placa ao topo do tubérculo maior, ao longo do eixo: positivo = placa abaixo do tubérculo. */
export function distanciaPlacaTuberculo(eixo: Eixo, topoTuberculo: Vec, topoPlaca: Vec, mmPx: number): PxMm {
  const u = direcaoDoEixo(eixo)
  if (!u) return emPxMm(NAO_NUM, mmPx)
  return emPxMm(ponto(sub(topoPlaca, topoTuberculo), u), mmPx)
}

type Segmento = { translacaoMm: number | null; angulacaoGraus: number | null }

/**
 * Conta as partes de Neer: segmento desviado se translação >= limites.mm (padrão 10) OU angulação >=
 * limites.graus (padrão 45); partes = 1 + desviados. Valor nulo (ou NaN) que não é compensado por outro
 * valor já acima do limite deixa o segmento em `desconhecidos`, sem contar. Só conta: a pergunta do colo
 * anatômico é à parte.
 */
export function contarPartesNeer(
  s: { tuberculoMaior: Segmento; tuberculoMenor: Segmento; diafise: Segmento },
  limites: { mm: number; graus: number } = { mm: 10, graus: 45 },
): { partes: 1 | 2 | 3 | 4; desviados: string[]; desconhecidos: string[] } {
  const desviados: string[] = []
  const desconhecidos: string[] = []
  for (const nome of ['tuberculoMaior', 'tuberculoMenor', 'diafise'] as const) {
    const { translacaoMm, angulacaoGraus } = s[nome]
    const t = translacaoMm !== null && Number.isFinite(translacaoMm) ? translacaoMm : null
    const a = angulacaoGraus !== null && Number.isFinite(angulacaoGraus) ? angulacaoGraus : null
    if ((t !== null && t >= limites.mm) || (a !== null && a >= limites.graus)) desviados.push(nome)
    else if (t === null || a === null) desconhecidos.push(nome)
  }
  return { partes: Math.min(4, 1 + desviados.length) as 1 | 2 | 3 | 4, desviados, desconhecidos }
}
