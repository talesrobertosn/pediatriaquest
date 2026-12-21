/**
 * Escafoide (fratura aguda do adulto) e alinhamento do carpo: funções puras de medida (sem interface),
 * definidas só pelos pontos marcados.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN quando não calibrado: o campo
 * em mm sai NaN e o em px continua valendo). Ângulos em graus. O eixo do rádio é orientado de `prox` para
 * `dist`. Entrada degenerada devolve NaN ou null, nunca lança.
 *
 * Especificação: coordenacao/ESPECIFICACOES/escafoide.md, seção 5.
 * Reaproveitadas (importe dos módulos de origem, sem duplicar): `degrauEGap` e `comprimentoAteCortical`
 * (radioDistal.ts); `anguloEntreEixoELinha` (supracondiliana.ts). Nenhum valor clínico é limite de decisão:
 * ver REFERENCIAS_ESCAFOIDE.
 */
import { anguloEntre, cruz, dist, norma, ponto, graus, sub, type Vec } from './geometria'
import type { Eixo } from './radioDistal'
import { anguloEntreEixoELinha } from './supracondiliana'

export type { Eixo } from './radioDistal'

/** Terço do escafoide ao longo do eixo entre as pontas dos polos; 'fora' se o traço cai além das pontas. */
export type Terco = 'proximal' | 'medio' | 'distal' | 'fora'

/**
 * Valores de referência citados na especificação. NÃO são limites de decisão: o app só os mostra ao lado da
 * medida, com a fonte e o selo "conferir". `valor: null` = sem valor único (fontes divergem) ou sem fonte
 * confirmada; nos casos de divergência, `faixas` lista cada fonte.
 */
export const REFERENCIAS_ESCAFOIDE = {
  desvioInstabilidadeMm: { valor: 1, faixa: null, fonte: 'COONEY (GR16 p. 593); Mayo (RW44): desvio maior que 1 mm; fator de risco de pseudartrose (GR16 p. 590)', revisado: false },
  anguloIntraescafoideInstavelGraus: { valor: 35, faixa: null, fonte: 'COONEY (GR16 p. 593); Mayo (RW44): maior que 35 graus', revisado: false },
  anguloIntraescafoideNormalGraus: {
    valor: null,
    faixa: null,
    faixas: [
      { fonte: 'RW44 (30 +- 5)', min: 25, max: 35 },
      { fonte: 'GR16 p. 589 (32 +- 5, sagital; coronal 40 +- 3)', min: 27, max: 37 },
      { fonte: 'GR16 p. 590 (outro estudo, 24; corcunda acima de 45)', min: 24, max: 24 },
    ],
    fonte: 'RW44, GR16 p. 589 e GR16 p. 590 divergem; métodos diferentes dão normais diferentes',
    revisado: false,
  },
  razaoAlturaComprimentoNormal: { valor: 0.6, faixa: null, fonte: 'RW44 (normal 0,60; anormal acima de 0,65; a mais reprodutível)', revisado: false },
  razaoAlturaComprimentoAnormalAcima: { valor: 0.65, faixa: null, fonte: 'RW44', revisado: false },
  escafossemilunarGraus: {
    valor: null,
    faixa: [30, 60],
    fonte: 'GR13 (30 a 60, média 47; acima de 80 ruptura SL); RW44 Tabela 44-4 e GREENSPAN (45, 30 a 60; DISI acima de 60, VISI abaixo de 30)',
    revisado: false,
  },
  radiossemilunarGraus: {
    valor: null,
    faixa: [-15, 15],
    fonte: 'GR13 (0 +- 15; extensão = DISI, flexão = VISI); RW44 (acima de 15 a 20 sugere instabilidade); fio radiossemilunar quando acima de 20 na DISI antiga (GR16 p. 614)',
    revisado: false,
  },
  capitossemilunarGraus: { valor: null, faixa: [0, 30], fonte: 'GREENSPAN (0 a 30); GR16 p. 590 (acima de 15 na DISI da corcunda)', revisado: false },
  parafusoDistanciaEixoCentralMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (GR16 p. 595 e 596: o ponto ideal é o centro; TRUMBLE)', revisado: false },
  parafusoSubtrairMm: { valor: 4, faixa: null, fonte: 'GR16 p. 597 e 598 (via dorsal, no mínimo 4 mm mais curto que o fio); RW44 (medir e subtrair 4)', revisado: false },
  parafusoSubtrairViaPalmarMm: { valor: null, faixa: [4, 5], fonte: 'GR16 p. 602 e 603 (via palmar)', revisado: false },
  parafusoComprimentoHomemMm: { valor: null, faixa: [20, 22], fonte: 'RW44 (homens)', revisado: false },
  parafusoComprimentoMulherMm: { valor: null, faixa: [18, 20], fonte: 'RW44 (mulheres)', revisado: false },
  curvaturaNormalCoronalGraus: { valor: 40, faixa: null, fonte: 'GR16 p. 589 (40 +- 3)', revisado: false },
} as const

const NAO_NUM = Number.NaN

/** Vetor unitário do eixo (prox para dist) ou null se o eixo é degenerado. */
function dirDoEixo(e: Eixo): Vec | null {
  const v = sub(e.dist, e.prox)
  const n = norma(v)
  if (!(n > 0) || !Number.isFinite(n)) return null
  return { x: v.x / n, y: v.y / n }
}

function unitOuNull(a: Vec): Vec | null {
  const n = norma(a)
  if (!(n > 0) || !Number.isFinite(n)) return null
  return { x: a.x / n, y: a.y / n }
}

/**
 * Posição do traço ao longo do eixo entre as pontas dos polos: t = 0 no polo proximal, 1 no distal. Terço
 * proximal (t < 1/3), médio (1/3 a 2/3), distal (t > 2/3); 'fora' se t < 0 ou t > 1. Polos coincidentes:
 * t NaN e 'fora'.
 */
export function localizacaoNoEscafoide(poloProximal: Vec, poloDistal: Vec, traco: Vec): { t: number; terco: Terco } {
  const v = sub(poloDistal, poloProximal)
  const n2 = ponto(v, v)
  if (!(n2 > 0) || !Number.isFinite(n2)) return { t: NAO_NUM, terco: 'fora' }
  const t = ponto(sub(traco, poloProximal), v) / n2
  if (!Number.isFinite(t)) return { t: NAO_NUM, terco: 'fora' }
  const terco: Terco = t < 0 || t > 1 ? 'fora' : t < 1 / 3 ? 'proximal' : t <= 2 / 3 ? 'medio' : 'distal'
  return { t, terco }
}

/** Ângulo intraescafoide lateral (0 a 180): entre os diâmetros dos polos proximal e distal, ambos de volar para dorsal. NaN se um diâmetro é nulo. */
export function anguloIntraescafoide(proxVolar: Vec, proxDorsal: Vec, distVolar: Vec, distDorsal: Vec): number {
  const p = sub(proxDorsal, proxVolar)
  const d = sub(distDorsal, distVolar)
  if (!(norma(p) > 0) || !(norma(d) > 0)) return NAO_NUM
  return anguloEntre(p, d)
}

/**
 * Razão altura/comprimento no corte sagital: altura = distância do ponto dorsal à reta da base volar;
 * comprimento = base. A razão não depende da escala; os mm saem NaN sem calibração. NaN se a base é nula.
 */
export function razaoAlturaComprimento(baseA: Vec, baseB: Vec, dorsal: Vec, mmPx: number): { razao: number; alturaMm: number; comprimentoMm: number } {
  const b = sub(baseB, baseA)
  const comp = norma(b)
  if (!(comp > 0) || !Number.isFinite(comp)) return { razao: NAO_NUM, alturaMm: NAO_NUM, comprimentoMm: NAO_NUM }
  const alt = Math.abs(cruz(b, sub(dorsal, baseA))) / comp
  return { razao: alt / comp, alturaMm: alt * mmPx, comprimentoMm: comp * mmPx }
}

/**
 * Ângulos do carpo no perfil. SL: entre o eixo do escafoide (tangente às convexidades palmares) e o eixo do
 * semilunar (perpendicular à reta dos cornos, orientado para o lado distal do eixo do rádio). RL: ângulo com
 * sinal entre o eixo do rádio e o eixo do semilunar; positivo = semilunar estendido (inclinado para o lado
 * dorsal, que é o lado do corno dorsal em relação ao volar). CL: entre os eixos do semilunar e do capitato
 * (null sem capitato). Entrada degenerada (cornos coincidentes, eixo do rádio nulo, cornos paralelos ao eixo
 * do rádio): sl e rl NaN; cl NaN se o capitato foi dado, null se não.
 */
export function angulosCarpais(
  eixoRadio: Eixo,
  escPalmarProx: Vec,
  escPalmarDist: Vec,
  cornoVolar: Vec,
  cornoDorsal: Vec,
  capitatoA?: Vec,
  capitatoB?: Vec,
): { sl: number; rl: number; cl: number | null } {
  const temCap = capitatoA !== undefined && capitatoB !== undefined
  const nulo = { sl: NAO_NUM, rl: NAO_NUM, cl: temCap ? NAO_NUM : null }
  const u = dirDoEixo(eixoRadio)
  const vE = unitOuNull(sub(escPalmarDist, escPalmarProx))
  const h = unitOuNull(sub(cornoDorsal, cornoVolar))
  if (!u || !vE || !h) return nulo
  let vS: Vec = { x: -h.y, y: h.x }
  const lado = ponto(vS, u)
  if (Math.abs(lado) < 1e-12) return nulo
  if (lado < 0) vS = { x: -vS.x, y: -vS.y }
  const hu = ponto(h, u)
  const dorsal = unitOuNull({ x: h.x - hu * u.x, y: h.y - hu * u.y })
  if (!dorsal) return nulo
  const sl = anguloEntre(vE, vS)
  const rl = graus(Math.atan2(ponto(vS, dorsal), ponto(vS, u)))
  let cl: number | null = null
  if (temCap) {
    const vC = unitOuNull(sub(capitatoB, capitatoA))
    cl = vC ? anguloEntre(vS, vC) : NAO_NUM
  }
  return { sl, rl, cl }
}

/**
 * Parafuso em relação à reta central do escafoide (centro do polo proximal ao centro do distal): distância
 * da entrada e da ponta a ela (mm), a maior das duas e o ângulo agudo entre o parafuso e a reta. NaN se a
 * reta central é nula; o ângulo é NaN se entrada e ponta coincidem.
 */
export function desvioDoEixoCentral(
  centroProximal: Vec,
  centroDistal: Vec,
  entrada: Vec,
  ponta: Vec,
  mmPx: number,
): { entradaMm: number; pontaMm: number; maxMm: number; anguloGraus: number } {
  const c = sub(centroDistal, centroProximal)
  const n = norma(c)
  if (!(n > 0) || !Number.isFinite(n)) return { entradaMm: NAO_NUM, pontaMm: NAO_NUM, maxMm: NAO_NUM, anguloGraus: NAO_NUM }
  const dEnt = (Math.abs(cruz(c, sub(entrada, centroProximal))) / n) * mmPx
  const dPon = (Math.abs(cruz(c, sub(ponta, centroProximal))) / n) * mmPx
  return {
    entradaMm: dEnt,
    pontaMm: dPon,
    maxMm: Math.max(dEnt, dPon),
    anguloGraus: anguloEntreEixoELinha({ prox: centroProximal, dist: centroDistal }, entrada, ponta),
  }
}

/**
 * Comprimento do fio-guia dentro do osso (`medidoMm`) e o valor que a fonte descreve ao subtrair `subtrairMm`
 * (padrão 4). O app mostra os dois lado a lado, nunca "use". Sem calibração, ambos NaN.
 */
export function comprimentoParafusoEscafoide(entrada: Vec, saida: Vec, mmPx: number, subtrairMm = 4): { medidoMm: number; descritoPelaFonteMm: number } {
  const medidoMm = dist(entrada, saida) * mmPx
  return { medidoMm, descritoPelaFonteMm: medidoMm - subtrairMm }
}

/** Conta os critérios de instabilidade marcados (true = sim, null = não sei). Não diz "instável". */
export function contarCriteriosCooney(c: {
  desvioMaior1mm: boolean | null
  intraescafoideMaior35: boolean | null
  cominuicao: boolean | null
  perilunar: boolean | null
  disi: boolean | null
  poloProximal: boolean | null
}): { sim: number; desconhecidos: number } {
  const itens = [c.desvioMaior1mm, c.intraescafoideMaior35, c.cominuicao, c.perilunar, c.disi, c.poloProximal]
  return { sim: itens.filter((x) => x === true).length, desconhecidos: itens.filter((x) => x === null).length }
}
