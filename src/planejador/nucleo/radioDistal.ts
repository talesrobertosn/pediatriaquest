/**
 * Rádio distal: funções puras de medida (sem interface), definidas só pelos pontos marcados.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN quando não calibrado:
 * o campo em mm sai NaN e o em px continua valendo). Ângulos em graus. "Ao longo do eixo" é a projeção
 * no vetor unitário do eixo, orientado de `prox` para `dist` (proximal para distal). Entrada degenerada
 * (eixo de comprimento zero, pontos coincidentes) devolve NaN ou null, nunca lança.
 *
 * Especificação: coordenacao/ESPECIFICACOES/radio-distal.md, seção 6.
 * Nenhum valor clínico de referência é decisão aqui: ver REFERENCIAS_RADIO_DISTAL (todos "conferir com o Tales").
 */
import {
  ajustarCirculo,
  anguloEntre,
  anguloEntreRetas,
  cruz,
  dist,
  distanciaComSinal,
  graus,
  intersecao,
  norma,
  ponto,
  sub,
  type Vec,
} from './geometria'

/** Eixo do rádio, orientado do proximal para o distal. */
export interface Eixo {
  prox: Vec
  dist: Vec
}

/** Medida em px e em mm (mm = NaN sem calibração). */
export interface PxMm {
  px: number
  mm: number
}

/**
 * Valores de referência citados na especificação. NÃO são limites de decisão: o app só os mostra
 * ao lado da medida, com a fonte e o selo "conferir". Referência: conferir com o Tales.
 */
export const REFERENCIAS_RADIO_DISTAL = {
  inclinacaoRadialGraus: { valor: 23, faixa: [12, 30], fonte: 'RW43 (22 a 23, faixa 12 a 30); GR15 p. 520 (23); SH51 (23)', revisado: false },
  alturaRadialMm: { valor: 12, faixa: [8, 18], fonte: 'RW43 (11 a 12, faixa 8 a 18); SH51 (12)', revisado: false },
  varianciaUlnarMm: { valor: -1, faixa: null, fonte: 'GR15 p. 520 (pouco menos de 1 mm negativa); SH51 (1 a 2 mm)', revisado: false },
  tiltVolarGraus: { valor: 11, faixa: [0, 28], fonte: 'RW43 (11 a 12; figura 11 a 22, faixa 0 a 28); GR15 p. 520; SH51 (11)', revisado: false },
  anguloGotaLagrimaGraus: { valor: 70, faixa: null, fonte: 'RW43; GR15 p. 520', revisado: false },
  distanciaApMm: { valor: 19, faixa: null, fonte: 'GR15 p. 521 (20 homens, 18 mulheres); RW43 (média 19)', revisado: false },
  razaoApSemilunar: { valor: 1.04, faixa: [0.95, 1.13], fonte: 'GR15 p. 521 (1,04 +- 0,09)', revisado: false },
  translacaoCoronalFracaoRadial: { valor: 0.45, faixa: null, fonte: 'GR15 p. 522 (média 45%)', revisado: false },
  labioDorsalPaMm: { valor: 4, faixa: [3, 5], fonte: 'RW43; GR15 p. 522', revisado: false },
  degrauArticularMm: { valor: 2, faixa: null, fonte: 'AAOS/ASSH 2020, p. 22 (após redução)', revisado: false },
} as const

const NAO_NUM = Number.NaN

/** Vetor unitário do eixo (proximal para distal) ou null se o eixo tem comprimento zero. */
function direcaoDoEixo(eixo: Eixo): Vec | null {
  const v = sub(eixo.dist, eixo.prox)
  const n = norma(v)
  if (!(n > 0) || !Number.isFinite(n)) return null
  return { x: v.x / n, y: v.y / n }
}

function emPxMm(px: number, mmPx: number): PxMm {
  return { px, mm: px * mmPx }
}

/** Componente de (b - a) ao longo do eixo, em px (positivo: b mais distal). NaN se o eixo é degenerado. */
export function aoLongoDoEixo(a: Vec, b: Vec, eixo: Eixo): number {
  const u = direcaoDoEixo(eixo)
  if (!u) return NAO_NUM
  return ponto(sub(b, a), u)
}

/** Ângulo com sinal da linha a->b contra a perpendicular ao eixo, em graus (-90..90); positivo: b mais distal. */
export function inclinacaoContraEixo(a: Vec, b: Vec, eixo: Eixo): number {
  const u = direcaoDoEixo(eixo)
  if (!u) return NAO_NUM
  const v = sub(b, a)
  if (norma(v) === 0) return NAO_NUM
  return graus(Math.atan2(ponto(v, u), Math.abs(cruz(v, u))))
}

/** Inclinação radial no PA (graus; positivo: estiloide mais distal que o canto ulnar). Referência: conferir com o Tales. */
export function inclinacaoRadial(eixoPA: Eixo, cantoUlnar: Vec, estiloide: Vec): number {
  return inclinacaoContraEixo(cantoUlnar, estiloide, eixoPA)
}

/** Altura radial: estiloide à superfície distal da cabeça da ulna, ao longo do eixo (mm; positivo: estiloide mais distal). */
export function alturaRadial(eixoPA: Eixo, estiloide: Vec, cabecaUlna: Vec, mmPx: number): PxMm {
  return emPxMm(aoLongoDoEixo(cabecaUlna, estiloide, eixoPA), mmPx)
}

/** Variância ulnar: canto ulnar do rádio à cabeça da ulna, ao longo do eixo (mm; positivo: ulna mais distal). */
export function varianciaUlnar(eixoPA: Eixo, cantoUlnar: Vec, cabecaUlna: Vec, mmPx: number): PxMm {
  return emPxMm(aoLongoDoEixo(cantoUlnar, cabecaUlna, eixoPA), mmPx)
}

/** Tilt volar no perfil (graus; positivo: lábio dorsal mais distal, o normal; negativo: tilt dorsal). */
export function tiltVolar(eixoPerfil: Eixo, bordaVolar: Vec, bordaDorsal: Vec): number {
  return inclinacaoContraEixo(bordaVolar, bordaDorsal, eixoPerfil)
}

/**
 * Degrau e gap entre dois fragmentos, em relação à tangente local (refA->refB):
 * degrau = componente perpendicular de (f2 - f1); gap = componente ao longo da tangente.
 */
export function degrauEGap(
  refA: Vec,
  refB: Vec,
  f1: Vec,
  f2: Vec,
  mmPx: number,
): { degrauPx: number; gapPx: number; degrauMm: number; gapMm: number } {
  const t0 = sub(refB, refA)
  const n = norma(t0)
  if (!(n > 0)) return { degrauPx: NAO_NUM, gapPx: NAO_NUM, degrauMm: NAO_NUM, gapMm: NAO_NUM }
  const t = { x: t0.x / n, y: t0.y / n }
  const d = sub(f2, f1)
  const degrauPx = Math.abs(cruz(d, t))
  const gapPx = Math.abs(ponto(d, t))
  return { degrauPx, gapPx, degrauMm: degrauPx * mmPx, gapMm: gapPx * mmPx }
}

/** Kreder, reproduzido em Watson et al. (2016), fig. 1c. A tangente de referência é
 * perpendicular ao eixo longitudinal, independentemente da inclinação da articulação. */
export function degrauEGapRadioDistal(eixo: Eixo, f1: Vec, f2: Vec, mmPx: number) {
  const d = sub(eixo.dist, eixo.prox)
  return degrauEGap({ x: 0, y: 0 }, { x: -d.y, y: d.x }, f1, f2, Number.isFinite(mmPx) && mmPx > 0 ? mmPx : NAO_NUM)
}

/** Ângulo da gota de lágrima: eixo do rádio contra a linha base->ponta (graus, 0 a 180). */
export function anguloGotaLagrima(eixoPerfil: Eixo, base: Vec, ponta: Vec): number {
  const u = direcaoDoEixo(eixoPerfil)
  const v = sub(ponta, base)
  if (!u || norma(v) === 0) return NAO_NUM
  return anguloEntre(u, v)
}

/** Distância anteroposterior entre os lábios volar e dorsal da faceta (mm). */
export function distanciaAP(volar: Vec, dorsal: Vec, mmPx: number): PxMm {
  return emPxMm(dist(volar, dorsal), mmPx)
}

/** Profundidade da cavidade: distância do ponto mais fundo à reta volar-dorsal (mm). */
export function profundidadeCavidade(volar: Vec, dorsal: Vec, fundo: Vec, mmPx: number): PxMm {
  if (!(dist(volar, dorsal) > 0)) return emPxMm(NAO_NUM, mmPx)
  return emPxMm(Math.abs(distanciaComSinal(fundo, volar, dorsal)), mmPx)
}

/** Razão entre a distância AP e o diâmetro do círculo ajustado ao semilunar (adimensional). NaN com menos de 3 pontos. */
export function razaoApSemilunar(volar: Vec, dorsal: Vec, semilunar: Vec[]): number {
  if (semilunar.length < 3) return NAO_NUM
  try {
    const c = ajustarCirculo(semilunar)
    if (!(c.raio > 0)) return NAO_NUM
    return dist(volar, dorsal) / (2 * c.raio)
  } catch {
    return NAO_NUM
  }
}

/**
 * Alinhamento carpal pelos eixos do capitato e do rádio no perfil. `dentro` = a interseção cai entre as
 * projeções de carpoProx e carpoDist no eixo; retas paralelas: interseção e `dentro` null, ângulo 0.
 */
export function alinhamentoCarpal(
  eixoPerfil: Eixo,
  capitatoProx: Vec,
  capitatoDist: Vec,
  carpoProx: Vec,
  carpoDist: Vec,
): { intersecao: Vec | null; dentro: boolean | null; anguloGraus: number } {
  const u = direcaoDoEixo(eixoPerfil)
  const c = sub(capitatoDist, capitatoProx)
  const nc = norma(c)
  if (!u || !(nc > 0)) return { intersecao: null, dentro: null, anguloGraus: NAO_NUM }
  const cu = { x: c.x / nc, y: c.y / nc }
  const anguloGraus = anguloEntreRetas(u, cu)
  const p = intersecao(eixoPerfil.prox, u, capitatoProx, cu)
  if (!p) return { intersecao: null, dentro: null, anguloGraus }
  const s = ponto(sub(p, eixoPerfil.prox), u)
  const s1 = ponto(sub(carpoProx, eixoPerfil.prox), u)
  const s2 = ponto(sub(carpoDist, eixoPerfil.prox), u)
  return { intersecao: p, dentro: s >= Math.min(s1, s2) && s <= Math.max(s1, s2), anguloGraus }
}

/** Caixa radial (Wolfe): posição do capitato entre as corticais volar (0) e dorsal (1). */
export function caixaRadial(
  volarA: Vec,
  volarB: Vec,
  dorsalA: Vec,
  dorsalB: Vec,
  capitato: Vec,
): { fracao: number; dentro: boolean } {
  if (!(dist(volarA, volarB) > 0) || !(dist(dorsalA, dorsalB) > 0)) return { fracao: NAO_NUM, dentro: false }
  // a distância da cortical dorsal à reta volar usa o ponto médio, para tolerar corticais não paralelas
  const meio = { x: (dorsalA.x + dorsalB.x) / 2, y: (dorsalA.y + dorsalB.y) / 2 }
  const largura = distanciaComSinal(meio, volarA, volarB)
  if (!(Math.abs(largura) > 0)) return { fracao: NAO_NUM, dentro: false }
  const fracao = distanciaComSinal(capitato, volarA, volarB) / largura
  return { fracao, dentro: fracao >= 0 && fracao <= 1 }
}

/** Translação coronal: fração do semilunar radial e ulnar à reta da borda ulnar da diáfise (0 a 1 cada). */
export function translacaoCoronal(
  bordaUlnarA: Vec,
  bordaUlnarB: Vec,
  semilunarRadial: Vec,
  semilunarUlnar: Vec,
): { fracaoRadial: number; fracaoUlnar: number } {
  const dBorda = sub(bordaUlnarB, bordaUlnarA)
  const dSem = sub(semilunarUlnar, semilunarRadial)
  const nulo = { fracaoRadial: NAO_NUM, fracaoUlnar: NAO_NUM }
  if (!(norma(dBorda) > 0) || !(norma(dSem) > 0)) return nulo
  const p = intersecao(semilunarRadial, dSem, bordaUlnarA, dBorda)
  if (!p) return nulo
  const s = ponto(sub(p, semilunarRadial), dSem) / ponto(dSem, dSem)
  return { fracaoRadial: s, fracaoUlnar: 1 - s }
}

/** Razão entre a extensão da zona cominuída e a largura da diáfise no foco (adimensional). */
export function razaoCominuicao(cominA: Vec, cominB: Vec, larguraA: Vec, larguraB: Vec): number {
  const l = dist(larguraA, larguraB)
  if (!(l > 0)) return NAO_NUM
  return dist(cominA, cominB) / l
}

/** Lábio dorsal no PA: distância ao longo do eixo entre o lábio dorsal e o volar (mm; positivo: dorsal mais distal). */
export function labioDorsalPA(eixoPA: Eixo, labioDorsal: Vec, labioVolar: Vec, mmPx: number): PxMm {
  return emPxMm(aoLongoDoEixo(labioVolar, labioDorsal, eixoPA), mmPx)
}

/** Estiloide ulnar: nível do traço (0 na base, 1 na ponta) e comprimento do estiloide (mm). */
export function estiloideUlnar(
  base: Vec,
  ponta: Vec,
  traco: Vec,
  mmPx: number,
): { nivel: number; comprimentoMm: number } {
  const v = sub(ponta, base)
  const n = norma(v)
  if (!(n > 0)) return { nivel: NAO_NUM, comprimentoMm: NAO_NUM }
  const w = { x: v.x / n, y: v.y / n }
  return { nivel: ponto(sub(traco, base), w) / n, comprimentoMm: n * mmPx }
}

/** Contagem dos cinco itens de LAFONTAINE (true = sim, null = não sei). Fonte: conferir com o Tales. */
export function contarLafontaine(c: {
  dorsalMaior20: boolean | null
  cominuicaoDorsal: boolean | null
  articular: boolean | null
  ulna: boolean | null
  idadeMaior60: boolean | null
}): { sim: number; desconhecidos: number } {
  const itens = [c.dorsalMaior20, c.cominuicaoDorsal, c.articular, c.ulna, c.idadeMaior60]
  return { sim: itens.filter((x) => x === true).length, desconhecidos: itens.filter((x) => x === null).length }
}

/** Diferença lesado - sadio, chave a chave. */
export function compararContralateral<K extends string>(lesado: Record<K, number>, sadio: Record<K, number>): Record<K, number> {
  const r = {} as Record<K, number>
  for (const k of Object.keys(lesado) as K[]) r[k] = lesado[k] - sadio[k]
  return r
}

/**
 * Grau de SOONG (definição operacional de SATO 2019) para a placa volar no perfil.
 * Linha crítica: paralela à cortical volar, tangente ao ponto mais volar do lábio volar.
 * `alemDaLinhaMm`: quanto o canto da placa passa para volar da linha crítica; `distalAoLabioMm`: quanto fica distal ao lábio.
 * Grau 2 se distal >= 0; senão grau 1 se alem >= 0; senão 0. Referência: conferir com o Tales.
 * Entrada degenerada (eixo nulo, cortical nula, ponto NaN) ou `pontoDorsal` sobre a reta da cortical (lado volar
 * indefinido): `grau` null e distâncias NaN, nunca o grau 0.
 */
export function grauSoong(
  corticalVolarA: Vec,
  corticalVolarB: Vec,
  labioVolar: Vec,
  pontoDorsal: Vec,
  placaCanto: Vec,
  eixo: Eixo,
  mmPx: number,
): { grau: 0 | 1 | 2 | null; alemDaLinhaMm: number; distalAoLabioMm: number } {
  const u = direcaoDoEixo(eixo)
  const c = sub(corticalVolarB, corticalVolarA)
  const nc = norma(c)
  if (!u || !(nc > 0)) return { grau: null, alemDaLinhaMm: NAO_NUM, distalAoLabioMm: NAO_NUM }
  // normal à cortical, escolhida para que pontoDorsal fique do lado negativo (n aponta para volar)
  let n: Vec = { x: -c.y / nc, y: c.x / nc }
  const lado = ponto(sub(pontoDorsal, corticalVolarA), n)
  // ponto sobre a reta (ou NaN): o lado volar não se decide
  if (!Number.isFinite(lado) || Math.abs(lado) < 1e-9 * nc) {
    const d0 = sub(placaCanto, labioVolar)
    return { grau: null, alemDaLinhaMm: NAO_NUM, distalAoLabioMm: ponto(d0, u) * mmPx }
  }
  if (lado > 0) n = { x: -n.x, y: -n.y }
  const d = sub(placaCanto, labioVolar)
  const alem = ponto(d, n)
  const distal = ponto(d, u)
  if (!Number.isFinite(alem) || !Number.isFinite(distal)) {
    return { grau: null, alemDaLinhaMm: alem * mmPx, distalAoLabioMm: distal * mmPx }
  }
  const grau: 0 | 1 | 2 = distal >= 0 ? 2 : alem >= 0 ? 1 : 0
  return { grau, alemDaLinhaMm: alem * mmPx, distalAoLabioMm: distal * mmPx }
}

/**
 * Comprimento da entrada até a reta da cortical, ao longo da direção do parafuso. A cortical é tratada como
 * reta infinita. null se a direção é paralela à cortical ou aponta para longe dela.
 */
export function comprimentoAteCortical(
  entrada: Vec,
  direcao: Vec,
  corticalA: Vec,
  corticalB: Vec,
  mmPx: number,
): PxMm | null {
  const dn = norma(direcao)
  const dc = sub(corticalB, corticalA)
  if (!(dn > 0) || !(norma(dc) > 0)) return null
  const den = cruz(direcao, dc)
  if (Math.abs(den) < 1e-9 * dn * norma(dc)) return null
  const t = cruz(sub(corticalA, entrada), dc) / den
  if (t < 0) return null
  return emPxMm(t * dn, mmPx)
}

/** Corticais proximais: duas por parafuso bicortical. */
export function corticaisProximais(parafusosBicorticais: number): number {
  return 2 * parafusosBicorticais
}

/** Tolerância da gota de lágrima para cada lado do normal (10°): regra do modelo, sem fonte (AB-17). */
export const GOTA_TOLERANCIA_GRAUS = 10
/**
 * Gota de lágrima fora do normal (AB-17): fora da faixa de 60 a 80°, isto é, o normal de referência de cerca de 70°
 * (Green 7ª, p. 520; Greenspan) mais ou menos 10° (a tolerância é regra do modelo, sem fonte; a mesma das faixas do
 * laudo, radio-distal.json).
 */
export function gotaLagrimaForaDoNormal(graus: number): 'baixa' | 'alta' | null {
  const n = REFERENCIAS_RADIO_DISTAL.anguloGotaLagrimaGraus.valor
  if (!Number.isFinite(graus)) return null
  return graus < n - GOTA_TOLERANCIA_GRAUS ? 'baixa' : graus > n + GOTA_TOLERANCIA_GRAUS ? 'alta' : null
}
