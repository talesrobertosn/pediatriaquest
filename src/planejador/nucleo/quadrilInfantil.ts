/**
 * Quadril infantil (displasia, paralisia cerebral, epifisiólise): funções puras de medida na AP da bacia e no perfil
 * de rã, definidas só pelos pontos marcados. O quadril adulto (Wiberg, Sharp, offset) fica em plano.ts.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN sem calibração). Ângulos em graus.
 * Entrada degenerada devolve NaN (ou null), nunca lança. Os lados (medial, inferior) vêm de pontos marcados, não da
 * tela: a imagem pode estar espelhada.
 *
 * Fontes e limites de aplicação em docs/planejador/literatura/quadril-infantil.md.
 */
import { anguloEntre, cruz, norma, ponto, sub, type Vec } from './geometria'

const NAO_NUM = Number.NaN

const fonteIA = 'Tachdjian, 6ª ed., p. 438, figs. 13.29–31'

/** Médias por idade não são limites superiores. Os demais critérios dependem do contexto indicado. */
export const REFERENCIAS_QUADRIL_INFANTIL = {
  indiceAcetabularGraus: {
    faixas: [
      { idade: 'ao nascer', media: 27.5, fonte: fonteIA },
      { idade: 'aos 6 meses', media: 23.5, fonte: fonteIA },
      { idade: 'aos 2 anos', media: 20, fonte: fonteIA },
    ],
    revisado: false,
  },
  migracaoReimersPct: { encaminharAcima: 30, fonte: 'AACPDM, Hip Surveillance in Cerebral Palsy, Referral', revisado: false },
  kleinDiferencaMm: { min: 2, fonte: 'Green et al., 2009, p. 449–453, AP bilateral', revisado: false },
  southwickGraus: { leve: 30, grave: 60, fonte: 'Tachdjian, 6ª ed., p. 582, diferença ao lado sadio', revisado: false },
} as const

function unitario(v: Vec): Vec | null {
  const n = norma(v)
  return n > 0 && Number.isFinite(n) ? { x: v.x / n, y: v.y / n } : null
}

/**
 * Índice acetabular: ângulo agudo (0 a 90) entre a linha de Hilgenreiner (pelas duas cartilagens trirradiadas) e a
 * reta da cartilagem trirradiada do mesmo lado à borda lateral do teto ossificado. NaN se a linha ou a reta é nula.
 */
export function indiceAcetabular(trirradiadaMesmoLado: Vec, trirradiadaOutroLado: Vec, bordaLateralTeto: Vec): number {
  const h = sub(trirradiadaOutroLado, trirradiadaMesmoLado)
  const t = sub(bordaLateralTeto, trirradiadaMesmoLado)
  if (!(norma(h) > 0) || !(norma(t) > 0)) return NAO_NUM
  const g = anguloEntre(h, t)
  return g > 90 ? 180 - g : g
}

export type Quadrante = 'inferomedial' | 'inferolateral' | 'superomedial' | 'superolateral'

/**
 * Quadrante de Hilgenreiner e Perkin de um ponto (o bico medial da metáfise ou o centro do núcleo da cabeça). Perkin é
 * a perpendicular a Hilgenreiner pela borda lateral do teto. Medial = o lado da cartilagem trirradiada do mesmo lado;
 * inferior = o lado de `caudal` (um ponto da diáfise do fêmur). null se a linha é nula, se o ponto cai sobre uma das
 * linhas ou se a trirradiada/caudal não definem os lados.
 */
export function quadrantePerkin(ponto_: Vec, trirradiadaMesmoLado: Vec, trirradiadaOutroLado: Vec, bordaLateralTeto: Vec, caudal: Vec): Quadrante | null {
  const h = unitario(sub(trirradiadaOutroLado, trirradiadaMesmoLado))
  if (!h) return null
  // lado de Perkin (componente ao longo de Hilgenreiner, a partir da borda lateral)
  const sMedial = ponto(sub(trirradiadaMesmoLado, bordaLateralTeto), h)
  const sP = ponto(sub(ponto_, bordaLateralTeto), h)
  // lado de Hilgenreiner (componente perpendicular, a partir da linha)
  const sCaudal = cruz(h, sub(caudal, trirradiadaMesmoLado))
  const sQ = cruz(h, sub(ponto_, trirradiadaMesmoLado))
  if (sMedial === 0 || sCaudal === 0 || sP === 0 || sQ === 0 || ![sMedial, sCaudal, sP, sQ].every(Number.isFinite)) return null
  const medial = Math.sign(sP) === Math.sign(sMedial)
  const inferior = Math.sign(sQ) === Math.sign(sCaudal)
  return `${inferior ? 'infero' : 'supero'}${medial ? 'medial' : 'lateral'}` as Quadrante
}

/**
 * Índice de migração de Reimers (%): parte da largura da cabeça femoral lateral à linha de Perkin ÷ largura da cabeça,
 * medidas ao longo de Hilgenreiner. 0 = toda medial a Perkin; 100 = toda lateral (luxada). Lateral = o lado oposto à
 * cartilagem trirradiada do mesmo lado. NaN se a cabeça tem largura nula na direção de Hilgenreiner.
 */
export function migracaoReimers(trirradiadaMesmoLado: Vec, trirradiadaOutroLado: Vec, bordaLateralTeto: Vec, cabecaMedial: Vec, cabecaLateral: Vec): number {
  const h = unitario(sub(trirradiadaOutroLado, trirradiadaMesmoLado))
  if (!h) return NAO_NUM
  // eixo lateral: de Perkin para longe da trirradiada do mesmo lado
  const sTri = ponto(sub(trirradiadaMesmoLado, bordaLateralTeto), h)
  if (sTri === 0 || !Number.isFinite(sTri)) return NAO_NUM
  const lat = sTri < 0 ? h : { x: -h.x, y: -h.y }
  const m = ponto(sub(cabecaMedial, bordaLateralTeto), lat)
  const l = ponto(sub(cabecaLateral, bordaLateralTeto), lat)
  const larg = Math.abs(l - m)
  if (!(larg > 0) || !Number.isFinite(larg)) return NAO_NUM
  const fora = Math.max(0, Math.max(l, m)) - Math.max(0, Math.min(l, m))
  return (Math.min(larg, fora) / larg) * 100
}

/**
 * Linha de Klein (AP): reta pela borda superior do colo (dois pontos). Devolve quanto a epífise passa da reta para o
 * lado de fora (px e mm): + = a reta corta a epífise (o esperado); ≤ 0 = não corta. `dentroDoColo` é um ponto do colo
 * (define o lado de dentro); `epifiseFora` é o extremo da epífise na normal à reta, no sentido oposto ao interior do colo. NaN se a reta é
 * nula ou o ponto do colo está sobre ela.
 */
export function linhaDeKlein(coloA: Vec, coloB: Vec, dentroDoColo: Vec, epifiseFora: Vec, mmPx: number): { px: number; mm: number } {
  const u = unitario(sub(coloB, coloA))
  if (!u) return { px: NAO_NUM, mm: NAO_NUM }
  const sDentro = cruz(u, sub(dentroDoColo, coloA))
  if (sDentro === 0 || !Number.isFinite(sDentro)) return { px: NAO_NUM, mm: NAO_NUM }
  const px = -Math.sign(sDentro) * cruz(u, sub(epifiseFora, coloA))
  return { px, mm: mmPx > 0 && Number.isFinite(mmPx) ? px * mmPx : NAO_NUM }
}

/** Green, AP bilateral calibrada. Sem interseção, a largura lateral é zero, nunca a distância até o colo. */
export function diferencaKlein(direitaMm: number, esquerdaMm: number): number {
  if (![direitaMm, esquerdaMm].every(Number.isFinite)) return NAO_NUM
  return Math.abs(Math.max(0, direitaMm) - Math.max(0, esquerdaMm))
}

/**
 * Ângulo de Southwick (perfil de rã): entre o eixo da diáfise do fêmur e a perpendicular à reta da base da epífise
 * (fise), 0 a 90. O escorregamento se gradua pela diferença ao lado normal. NaN se uma reta é nula.
 */
export function anguloSouthwick(diafiseA: Vec, diafiseB: Vec, fiseA: Vec, fiseB: Vec): number {
  const d = sub(diafiseB, diafiseA)
  const f = sub(fiseB, fiseA)
  if (!(norma(d) > 0) || !(norma(f) > 0)) return NAO_NUM
  const perp = { x: -f.y, y: f.x }
  const g = anguloEntre(d, perp)
  return g > 90 ? 180 - g : g
}
