/**
 * Fratura do olécrano (adulto): funções puras de medida (sem interface), definidas só pelos pontos marcados.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN quando não calibrado: o campo
 * em mm sai NaN e o em px continua valendo). Ângulos em graus. O eixo da ulna é orientado de `prox` para
 * `dist`. Entrada degenerada (eixo de comprimento zero, pontos coincidentes, menos de 3 pontos da incisura)
 * devolve NaN ou null, nunca lança. Degrau e gap e comprimento de parafuso reaproveitam `degrauEGap` e
 * `comprimentoAteCortical` de `radioDistal.ts` (importar de lá).
 *
 * Especificação: coordenacao/ESPECIFICACOES/olecrano.md, seção 5.
 * Nenhum valor clínico é limite de decisão: ver REFERENCIAS_OLECRANO (todos "conferir com o Tales").
 */
import { ajustarCirculo, anguloEntreRetas, cruz, dist, intersecao, norma, ponto, sub, type Vec } from './geometria'
import type { Eixo, PxMm } from './radioDistal'

export type { Eixo, PxMm } from './radioDistal'

/** Fio de Kirschner: ponto de entrada e ponta. */
export interface Fio {
  entrada: Vec
  ponta: Vec
}

/**
 * Valores de referência citados na especificação. NÃO são limites de decisão: o app só os mostra ao lado da
 * medida, com a fonte e o selo "conferir". `valor: null` = sem valor único ou sem fonte confirmada.
 */
export const REFERENCIAS_OLECRANO = {
  pudaMediaGraus: { valor: 5.7, faixa: [0, 14], fonte: 'ROULEAU 2010 (lido só o resumo; 96% das radiografias, correlação entre os lados r = 0,860)', revisado: false },
  pudaDistanciaDaPontaMm: { valor: 47, faixa: null, fonte: 'ROULEAU 2010 (média, a partir da ponta do olécrano)', revisado: false },
  fraturaExpostaPercentual: { valor: null, faixa: [2, 30], fonte: 'RW40', revisado: false },
  incisuraSemCirurgiaIdosoPercentual: { valor: 75, faixa: null, fonte: 'RW40 (até 75% da incisura)', revisado: false },
  excisaoFragmentoMenorQuePercentual: { valor: 75, faixa: null, fonte: 'RW40 (fragmento menor que 75% do olécrano; denominador a confirmar)', revisado: false },
  instabilidadeResseccaoPercentual: { valor: 87.5, faixa: null, fonte: 'RW40 (instabilidade grosseira acima de 87,5% de ressecção)', revisado: false },
  excisaoBiomecanicoPercentual: { valor: 50, faixa: null, fonte: 'WIEGAND 2012 (estudo biomecânico, coronoide e tróclea distal íntegros)', revisado: false },
  excisaoSeriesPercentual: { valor: null, faixa: [50, 80], fonte: 'WIEGAND 2012 (séries clínicas)', revisado: false },
  diametroFioMm: { valor: 1.6, faixa: null, fonte: 'AOSR; RW40 (0,062 polegada)', revisado: false },
  fioIntramedularInstabilidadePercentual: { valor: 78, faixa: null, fonte: 'WIEGAND 2012 (estudo clínico, fios intramedulares)', revisado: false },
  fioTranscorticalInstabilidadePercentual: { valor: 36, faixa: null, fonte: 'WIEGAND 2012 (estudo clínico, fios transcorticais)', revisado: false },
  furoDistalAoTracoMm: { valor: 40, faixa: null, fonte: 'AOSR (furo de 2,0 mm, cerclagem de 1,2 mm em oito)', revisado: false },
  furoDaCorticalPosteriorMm: { valor: 5, faixa: null, fonte: 'AOSR', revisado: false },
  parafusoCruzaOTracoMm: { valor: 70, faixa: null, fonte: 'AOSR (pelo menos 7 cm, esponjoso de 6,5 mm com rosca de 32 mm e arruela)', revisado: false },
  parafusoComprimentoUsualMm: { valor: null, faixa: [100, 120], fonte: 'AOSR (10 a 12 cm costumam bastar; unidade conferir no original)', revisado: false },
  desvioMayoMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (Mayo I = sem desvio; II e III desviadas, sem número)', revisado: false },
  anguloFioComEixoGraus: { valor: null, faixa: null, fonte: 'sem fonte confirmada: o app só mede', revisado: false },
  pontaAlemDaCorticalAnteriorMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (limite de 10 mm atribuído a PRAYSON circula em artigos, não lido)', revisado: false },
  corticaisDistaisPlacaMinimo: { valor: null, faixa: null, fonte: 'sem fonte confirmada para o olécrano', revisado: false },
} as const

const NAO_NUM = Number.NaN
const PXMM_NAN: PxMm = { px: NAO_NUM, mm: NAO_NUM }

/** Vetor unitário do eixo (prox para dist) ou null se o eixo é degenerado. */
function dirDoEixo(e: Eixo): Vec | null {
  const v = sub(e.dist, e.prox)
  const n = norma(v)
  if (!(n > 0) || !Number.isFinite(n)) return null
  return { x: v.x / n, y: v.y / n }
}

/** Diferença angular (graus) levada para (-180, 180]. */
function dentroDeMeiaVolta(g: number): number {
  let x = g % 360
  if (x > 180) x -= 360
  if (x <= -180) x += 360
  return x
}

/**
 * Fração da incisura troclear proximal ao traço, medida em ângulo sobre o círculo ajustado ao contorno
 * (da ponta articular do olécrano à ponta do coronoide, na ordem). `varreduraGraus` = varredura total do
 * contorno. A fração passa de 1 ou fica negativa se o traço está fora da incisura. null: menos de 3 pontos,
 * pontos colineares, repetidos, fora de ordem ou traço no centro do círculo.
 */
export function fracaoIncisura(incisura: Vec[], traco: Vec): { fracao: number; varreduraGraus: number } | null {
  if (incisura.length < 3) return null
  let centro: Vec
  try {
    const c = ajustarCirculo(incisura)
    if (!(c.raio > 0) || !Number.isFinite(c.raio)) return null
    centro = c.centro
  } catch {
    return null
  }
  const ang = (p: Vec): number => (Math.atan2(p.y - centro.y, p.x - centro.x) * 180) / Math.PI
  const angs = incisura.map(ang)
  let varredura = 0
  for (let i = 1; i < angs.length; i++) {
    const passo = dentroDeMeiaVolta(angs[i] - angs[i - 1])
    if (!Number.isFinite(passo) || Math.abs(passo) < 1e-9 || passo * varredura < 0) return null
    varredura += passo
  }
  if (!(dist(traco, centro) > 1e-9) || Math.abs(varredura) >= 360) return null
  const total = Math.abs(varredura)
  if (!(total > 1e-9)) return null
  const sentido = Math.sign(varredura)
  const d = total / 2 + dentroDeMeiaVolta(sentido * (ang(traco) - angs[0]) - total / 2)
  return { fracao: d / total, varreduraGraus: total }
}

/**
 * Angulação dorsal da ulna proximal (PUDA, ROULEAU 2010): ângulo agudo entre as tangentes dorsais do olécrano
 * e da diáfise; `vertice` = cruzamento das duas retas (null se paralelas) e `pontaAoVerticeMm` = distância da
 * ponta do olécrano a ele (NaN sem vértice). NaN nos ângulos se alguma tangente é degenerada.
 */
export function anguloDorsalUlnaProximal(
  olecranoA: Vec,
  olecranoB: Vec,
  diafiseA: Vec,
  diafiseB: Vec,
  pontaOlecrano: Vec,
  mmPx: number,
): { graus: number; vertice: Vec | null; pontaAoVerticeMm: number } {
  const a = sub(olecranoB, olecranoA)
  const b = sub(diafiseB, diafiseA)
  const na = norma(a)
  const nb = norma(b)
  if (!(na > 0) || !(nb > 0)) return { graus: NAO_NUM, vertice: null, pontaAoVerticeMm: NAO_NUM }
  const ua = { x: a.x / na, y: a.y / na }
  const ub = { x: b.x / nb, y: b.y / nb }
  const vertice = intersecao(olecranoA, ua, diafiseA, ub)
  return {
    graus: anguloEntreRetas(ua, ub),
    vertice,
    pontaAoVerticeMm: vertice ? dist(pontaOlecrano, vertice) * mmPx : NAO_NUM,
  }
}

/**
 * Fios da banda de tensão no perfil: ângulo de cada fio com o eixo da ulna, paralelismo entre os fios,
 * separação perpendicular na entrada e distância com sinal de cada ponta à reta da cortical anterior
 * (positiva para o lado da reta oposto a `posterior`; `cruzaCortical` = além da cortical). NaN se algum
 * dado é degenerado, ou se `posterior` cai sobre a reta da cortical (lado indefinido: distâncias NaN e
 * `cruzaCortical` false). Não há ângulo ideal nem limite de ponta: só medida.
 */
export function fiosBandaTensao(
  fio1: Fio,
  fio2: Fio,
  eixoUlna: Eixo,
  corticalAntA: Vec,
  corticalAntB: Vec,
  posterior: Vec,
  mmPx: number,
): {
  anguloComEixo: [number, number]
  paralelismoGraus: number
  separacaoPx: number
  separacaoMm: number
  alemDaCorticalMm: [number, number]
  cruzaCortical: [boolean, boolean]
} {
  const u = dirDoEixo(eixoUlna)
  const d1 = sub(fio1.ponta, fio1.entrada)
  const d2 = sub(fio2.ponta, fio2.entrada)
  const c = sub(corticalAntB, corticalAntA)
  const nc = norma(c)
  const ok = u !== null && norma(d1) > 0 && norma(d2) > 0 && nc > 0
  if (!ok) {
    return {
      anguloComEixo: [NAO_NUM, NAO_NUM],
      paralelismoGraus: NAO_NUM,
      separacaoPx: NAO_NUM,
      separacaoMm: NAO_NUM,
      alemDaCorticalMm: [NAO_NUM, NAO_NUM],
      cruzaCortical: [false, false],
    }
  }
  // normal à cortical apontando para o lado oposto a `posterior`
  let n: Vec = { x: -c.y / nc, y: c.x / nc }
  const lado = ponto(sub(posterior, corticalAntA), n)
  if (!Number.isFinite(lado) || Math.abs(lado) < 1e-9 * nc) {
    const separacaoIndef = Math.abs(cruz(sub(fio2.entrada, fio1.entrada), d1)) / norma(d1)
    return {
      anguloComEixo: [anguloEntreRetas(d1, u), anguloEntreRetas(d2, u)],
      paralelismoGraus: anguloEntreRetas(d1, d2),
      separacaoPx: separacaoIndef,
      separacaoMm: separacaoIndef * mmPx,
      alemDaCorticalMm: [NAO_NUM, NAO_NUM],
      cruzaCortical: [false, false],
    }
  }
  if (lado > 0) n = { x: -n.x, y: -n.y }
  const alemPx = (f: Fio): number => ponto(sub(f.ponta, corticalAntA), n)
  const alem: [number, number] = [alemPx(fio1) * mmPx, alemPx(fio2) * mmPx]
  const separacaoPx = Math.abs(cruz(sub(fio2.entrada, fio1.entrada), d1)) / norma(d1)
  return {
    anguloComEixo: [anguloEntreRetas(d1, u), anguloEntreRetas(d2, u)],
    paralelismoGraus: anguloEntreRetas(d1, d2),
    separacaoPx,
    separacaoMm: separacaoPx * mmPx,
    alemDaCorticalMm: alem,
    cruzaCortical: [alemPx(fio1) > 0, alemPx(fio2) > 0],
  }
}

/**
 * Distância de `p` até a reta (retaA-retaB) medida ao longo do eixo da ulna: `t` em `p + t u`, com `u` de
 * `prox` para `dist`. Negativo quando a reta está proximal a `p` (p distal à reta: furo ou ponta de parafuso
 * além do traço); positivo quando está distal. null se o eixo ou a reta são degenerados ou a reta é paralela
 * ao eixo.
 */
export function distanciaAoLongoDoEixoAteReta(p: Vec, eixo: Eixo, retaA: Vec, retaB: Vec, mmPx: number): PxMm | null {
  const u = dirDoEixo(eixo)
  const r = sub(retaB, retaA)
  const nr = norma(r)
  if (!u || !(nr > 0)) return null
  const q = intersecao(p, u, retaA, { x: r.x / nr, y: r.y / nr })
  if (!q) return null
  const px = ponto(sub(q, p), u)
  return { px, mm: px * mmPx }
}

/** Distância sem sinal de `p` à reta a-b, em px e mm. NaN se a reta é degenerada. */
export function distanciaAReta(p: Vec, a: Vec, b: Vec, mmPx: number): PxMm {
  const r = sub(b, a)
  const nr = norma(r)
  if (!(nr > 0)) return { ...PXMM_NAN }
  const px = Math.abs(cruz(r, sub(p, a))) / nr
  return { px, mm: px * mmPx }
}
