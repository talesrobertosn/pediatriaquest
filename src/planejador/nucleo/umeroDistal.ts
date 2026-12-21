/**
 * Úmero distal do adulto (AO/OTA 13): funções puras de medida (sem interface), definidas só pelos pontos marcados.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN quando não calibrado: o campo
 * em mm sai NaN e o em px continua valendo). Ângulos em graus. O eixo do úmero é orientado de `prox` para
 * `dist` (proximal para distal). Entrada degenerada (eixo de comprimento zero, pontos coincidentes, menos de
 * 3 pontos do capítulo) devolve NaN, false ou null, nunca lança.
 *
 * Especificação: coordenacao/ESPECIFICACOES/umero-distal.md, seção 5.
 * Reaproveitadas (importe dos módulos de origem, sem duplicar): `anguloEntreEixoELinha`, `anguloUmeroUlnar` e
 * `linhaUmeralAnterior` (supracondiliana.ts); `degrauEGap`, `comprimentoAteCortical`, `compararContralateral`
 * e `corticaisProximais` (radioDistal.ts). Nenhum valor clínico é limite de decisão: ver REFERENCIAS_UMERO_DISTAL.
 */
import { ajustarCirculo, cruz, norma, ponto, sub, type Vec } from './geometria'
import { aoLongoDoEixo, type Eixo, type PxMm } from './radioDistal'
import { anguloEntreEixoELinha } from './supracondiliana'

export type { Eixo, PxMm } from './radioDistal'

/**
 * Valores de referência citados na especificação. NÃO são limites de decisão: o app só os mostra ao lado da
 * medida, com a fonte e o selo "conferir". `valor: null` = sem valor único (fontes divergem) ou sem fonte
 * confirmada; nos casos de divergência, `faixas` lista cada fonte.
 */
export const REFERENCIAS_UMERO_DISTAL = {
  valgoArticularGraus: { valor: null, faixa: [4, 8], fonte: 'RW39 (valgo da superfície articular de 4 a 8)', revisado: false },
  anguloUmeroTroclearGraus: {
    valor: null,
    faixa: [82, 86],
    fonte: 'Rockwood e Green, 10ª ed., cap. 39 (90° menos o valgo de 4 a 8°). Goldfarb et al., 2012, tabelas 1 e 4, média de 84° em adultos jovens e ICC entre observadores de 0,64 na amostra completa.',
    revisado: false,
  },
  anguloUmeroUlnarExtensaoGraus: {
    valor: null,
    faixa: null,
    faixas: [
      { fonte: 'RW39 (valgo em extensão)', min: 10, max: 17 },
      { fonte: 'Campbell cap. 15 (valgo em extensão)', min: 11, max: 11 },
    ],
    fonte: 'RW39 (10 a 17) e Campbell cap. 15 (11) divergem na forma (faixa x valor único)',
    revisado: false,
  },
  divergenciaColunaMedialGraus: { valor: 45, faixa: null, fonte: 'RW39; CA62 p. 2794 (cerca de 45, coronal)', revisado: false },
  divergenciaColunaLateralGraus: { valor: 20, faixa: null, fonte: 'RW39; CA62 p. 2794 (cerca de 20, coronal)', revisado: false },
  inclinacaoAnteriorCapituloGraus: {
    valor: null,
    faixa: null,
    faixas: [
      { fonte: 'RW39 (coluna lateral curvada para a frente)', min: 35, max: 40 },
      { fonte: 'RWC (criança, cerca de 40)', min: 40, max: 40 },
    ],
    fonte: 'Retas distintas. Goldfarb et al., 2012, fig. 10, usam a bissetriz do capítulo. A linha da fossa ao centro é regra do modelo, sem fonte.',
    revisado: false,
  },
  luaPosicaoNormalAdulto: { valor: null, faixa: null, fonte: 'sem fonte confirmada (CA52 p. 2240 usa a linha só para achar o eixo de rotação, não como valor normal)', revisado: false },
  anguloDeCarregamentoRw39Graus: { valor: null, faixa: [10, 17], fonte: 'RW39 (valgo em extensão)', revisado: false },
  nervoRadialDistanciaEpicondiloLateralCm: { valor: 10, faixa: null, fonte: 'RW39 (cerca de 10 cm proximal ao epicôndilo lateral)', revisado: false },
  degrauArticularAceitavelMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (RW39 pede redução anatômica, sem número)', revisado: false },
  diferencaNivelPlacasMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (RW39: placas terminando em alturas diferentes, sem número)', revisado: false },
  diferencaContralateralAceitavel: { valor: null, faixa: null, fonte: 'sem fonte confirmada no adulto', revisado: false },
} as const

const NAO_NUM = Number.NaN

/** Vetor unitário do eixo (prox para dist) ou null se o eixo é degenerado. */
function dirDoEixo(e: Eixo): Vec | null {
  const v = sub(e.dist, e.prox)
  const n = norma(v)
  if (!(n > 0) || !Number.isFinite(n)) return null
  return { x: v.x / n, y: v.y / n }
}

/**
 * Ângulo úmero-troclear no AP ("BAUMANN do adulto"): ângulo agudo entre o eixo da diáfise e a linha que
 * liga os pontos mais distais do capítulo e da tróclea. O sinal vem da posição da tróclea
 * em relação ao capítulo no eixo orientado para distal. Valgo positivo, varo negativo. NaN se o eixo
 * ou a linha são degenerados.
 */
export function anguloUmeroTroclear(eixo: Eixo, capituloDistal: Vec, trocleaDistal: Vec): { anguloGraus: number; valgoArticularGraus: number } {
  const a = anguloEntreEixoELinha(eixo, capituloDistal, trocleaDistal)
  const sentido = ponto(sub(eixo.dist, eixo.prox), sub(trocleaDistal, capituloDistal))
  return { anguloGraus: a, valgoArticularGraus: (90 - a) * Math.sign(sentido) }
}

/** Divergência de uma coluna (medial ou lateral): ângulo agudo entre o eixo da diáfise e a reta a-b da coluna. */
export function divergenciaColuna(eixo: Eixo, a: Vec, b: Vec): number {
  return anguloEntreEixoELinha(eixo, a, b)
}

/**
 * Inclinação anterior do capítulo no perfil: ângulo agudo entre o eixo da diáfise e a reta da coluna lateral
 * (nível da fossa) ao centro do círculo ajustado ao contorno do capítulo. null: menos de 3 pontos, pontos
 * colineares, eixo degenerado ou coluna coincidente com o centro.
 */
export function inclinacaoAnteriorCapitulo(eixoPerfil: Eixo, colunaLateral: Vec, capitulo: Vec[]): number | null {
  if (capitulo.length < 3) return null
  let centro: Vec
  try {
    const c = ajustarCirculo(capitulo)
    if (!Number.isFinite(c.centro.x) || !Number.isFinite(c.centro.y)) return null
    centro = c.centro
  } catch {
    return null
  }
  const a = anguloEntreEixoELinha(eixoPerfil, colunaLateral, centro)
  return Number.isFinite(a) ? a : null
}

/**
 * Quadrado de MÜLLER: base `w` = distância entre as pontas dos epicôndilos; `fracaoLargura` = x / w (x ao
 * longo da base, a partir do medial) e `fracaoAltura` = y / w (y perpendicular à base, positivo para o lado
 * proximal do eixo). `dentro` = ambas entre 0 e 1. Degenerado: dentro false e frações NaN.
 */
export function quadradoDeMuller(
  medial: Vec,
  lateral: Vec,
  eixo: Eixo,
  centroTraco: Vec,
): { dentro: boolean; fracaoLargura: number; fracaoAltura: number } {
  const nulo = { dentro: false, fracaoLargura: NAO_NUM, fracaoAltura: NAO_NUM }
  const base = sub(lateral, medial)
  const w = norma(base)
  const u = dirDoEixo(eixo)
  if (!(w > 0) || !Number.isFinite(w) || !u) return nulo
  const b = { x: base.x / w, y: base.y / w }
  let n: Vec = { x: -b.y, y: b.x }
  // n aponta para o lado proximal: contra a direção prox -> dist do eixo
  const lado = ponto(n, u)
  if (lado === 0) return nulo
  if (lado > 0) n = { x: -n.x, y: -n.y }
  const d = sub(centroTraco, medial)
  const fl = ponto(d, b) / w
  const fa = ponto(d, n) / w
  if (!Number.isFinite(fl) || !Number.isFinite(fa)) return nulo
  return { dentro: fl >= 0 && fl <= 1 && fa >= 0 && fa <= 1, fracaoLargura: fl, fracaoAltura: fa }
}

/** Diferença de nível entre as pontas proximais de duas placas, ao longo do eixo (positivo: B mais distal que A). */
export function diferencaNivelPlacas(eixo: Eixo, pontaA: Vec, pontaB: Vec, mmPx: number): PxMm {
  const px = aoLongoDoEixo(pontaA, pontaB, eixo)
  return { px, mm: px * mmPx }
}

function orientacao(a: Vec, b: Vec, c: Vec): number {
  return cruz(sub(b, a), sub(c, a))
}

function sobreSegmento(a: Vec, b: Vec, p: Vec): boolean {
  return p.x >= Math.min(a.x, b.x) && p.x <= Math.max(a.x, b.x) && p.y >= Math.min(a.y, b.y) && p.y <= Math.max(a.y, b.y)
}

function segmentosSeCruzam(p1: Vec, p2: Vec, q1: Vec, q2: Vec): boolean {
  const o1 = orientacao(p1, p2, q1)
  const o2 = orientacao(p1, p2, q2)
  const o3 = orientacao(q1, q2, p1)
  const o4 = orientacao(q1, q2, p2)
  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) return true
  if (o1 === 0 && sobreSegmento(p1, p2, q1)) return true
  if (o2 === 0 && sobreSegmento(p1, p2, q2)) return true
  if (o3 === 0 && sobreSegmento(q1, q2, p1)) return true
  if (o4 === 0 && sobreSegmento(q1, q2, p2)) return true
  return false
}

function pontoDentro(p: Vec, poligono: Vec[]): boolean {
  let dentro = false
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const a = poligono[i]
    const b = poligono[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
  }
  return dentro
}

/**
 * true se o segmento a-b cruza ou toca a borda do polígono, ou termina dentro dele (par-ímpar). Menos de 3
 * vértices ou coordenada não finita: false.
 */
export function segmentoCruzaPoligono(a: Vec, b: Vec, poligono: Vec[]): boolean {
  if (poligono.length < 3) return false
  const todos = [a, b, ...poligono]
  if (todos.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return false
  for (let i = 0; i < poligono.length; i++) {
    if (segmentosSeCruzam(a, b, poligono[i], poligono[(i + 1) % poligono.length])) return true
  }
  return pontoDentro(a, poligono) || pontoDentro(b, poligono)
}
