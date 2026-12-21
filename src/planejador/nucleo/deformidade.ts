/**
 * Deformidades do membro inferior (CORA de Paley, ângulos articulares, regras de osteotomia, cunha,
 * comprimento e discrepância): funções puras de medida, sem interface.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN quando não calibrado: o campo em mm
 * sai NaN e o em px continua valendo). Ângulos em graus. Eixos orientados do proximal para o distal. Entrada
 * degenerada (vetor nulo, pontos não finitos, eixos paralelos) devolve NaN ou null, nunca lança.
 *
 * Reaproveita, sem redefinir: `cora`, `translacaoNaOsteotomia`, `girarEmTorno` (osteotomia.ts) e a geometria base.
 * Os ângulos mLDFA, aLDFA, mMPTA, JLCA, HKA e MAD continuam em membro.ts; o NSA em femurProximal.ts
 * (`anguloColoDiafise`); o slope em perfilJoelho.ts (`slopeTibial`). Aqui só entram os que faltavam.
 *
 * Especificação: coordenacao/ESPECIFICACOES/deformidade-cora.md, seção 5.
 * Nenhum valor de referência é decisão: ver REFERENCIAS_DEFORMIDADE (todos "conferir com o Tales").
 */
import {
  anguloEntre,
  anguloEntreRetas,
  dist,
  distanciaComSinal,
  esc,
  graus,
  intersecao,
  norma,
  ponto,
  projetarNaReta,
  radianos,
  soma,
  sub,
  unit,
  type Vec,
} from './geometria'
import { cora, girarEmTorno, translacaoNaOsteotomia } from './osteotomia'

/** Eixo orientado do proximal para o distal. */
export interface Eixo {
  prox: Vec
  dist: Vec
}

/** Medida em px e em mm (mm = NaN sem calibração). */
export interface PxMm {
  px: number
  mm: number
}

const NAO_NUM = Number.NaN

// ------------------------------------------------------------------ referências (conferir com o Tales)

/** Valor de uma fonte específica, usado quando as fontes divergem. */
export interface FaixaFonte {
  valor: number | null
  faixa: readonly [number, number] | null
  fonte: string
}

/**
 * Referência de um ângulo. `valor` e `faixa` só vêm preenchidos quando as fontes concordam; se divergem,
 * `valor` fica null e cada fonte aparece em `faixas`. `valor: null` sem `faixas` = sem fonte confirmada.
 */
export interface ReferenciaDeformidade {
  valor: number | null
  faixa: readonly [number, number] | null
  faixas?: readonly FaixaFonte[]
  fonte: string
  revisado: false
}

/**
 * Valores citados na especificação. NÃO são limites de decisão: o app só os mostra ao lado da medida, com a
 * fonte e o selo "conferir". Fontes: JN2017 (JEONG e NOH, que reproduz PALEY), TC20 (Tachdjian cap. 20),
 * RW31 (Rockwood cap. 31), CB15 (Campbell cap. 10), PALEY 1994. A divergência do mLDFA (87° x 88°) fica como faixas.
 */
export const REFERENCIAS_DEFORMIDADE = {
  mLPFA: { valor: 90, faixa: [85, 95], fonte: 'JN2017 (PALEY)', revisado: false },
  aMPFA: { valor: 84, faixa: [80, 89], fonte: 'JN2017 (PALEY)', revisado: false },
  NSA: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: 130, faixa: [124, 136], fonte: 'JN2017' },
      { valor: 135, faixa: null, fonte: 'TC20 p. 850' },
    ],
    fonte: 'JN2017; TC20 p. 850 (divergem)',
    revisado: false,
  },
  mLDFA: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: 87, faixa: null, fonte: 'TC20 p. 850; comentário de membro.ts (85 a 90)' },
      { valor: 88, faixa: null, fonte: 'RW31' },
      { valor: 88, faixa: [85, 90], fonte: 'JN2017' },
    ],
    fonte: 'TC20; RW31; JN2017 (87° x 88°, divergem)',
    revisado: false,
  },
  aLDFA: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: 81, faixa: [79, 83], fonte: 'JN2017' },
      { valor: 80, faixa: null, fonte: 'TC20 Fig. 20.49' },
    ],
    fonte: 'JN2017; TC20 (divergem)',
    revisado: false,
  },
  MPTA: { valor: 87, faixa: [85, 90], fonte: 'JN2017; TC20 p. 850', revisado: false },
  LDTA: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: 89, faixa: [88, 92], fonte: 'JN2017' },
      { valor: 90, faixa: null, fonte: 'TC20' },
    ],
    fonte: 'JN2017; TC20 (divergem; a faixa 86 a 92 atribuída a PALEY não foi confirmada)',
    revisado: false,
  },
  PDFA: { valor: 83, faixa: [79, 87], fonte: 'JN2017 (lado do ângulo a confirmar no desenho de PALEY)', revisado: false },
  PPTA: { valor: 81, faixa: [77, 84], fonte: 'JN2017 (PPTA = 90 - slope tibial)', revisado: false },
  ADTA: { valor: 80, faixa: [78, 82], fonte: 'JN2017 (lado do ângulo a confirmar no desenho de PALEY)', revisado: false },
  /** MAD em mm, positivo = medial ao centro do joelho. */
  MADmm: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: null, faixa: [1, 15], fonte: 'RW31 (medial)' },
      { valor: 10, faixa: null, fonte: 'PALEY 1994 via RadiologyKey (10 +- 7 mm medial)' },
    ],
    fonte: 'RW31; PALEY 1994 (divergem)',
    revisado: false,
  },
  /** Ângulo femorotibial anatômico, em graus de valgo. */
  anguloFemorotibialAnatomico: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: null, faixa: [5, 7], fonte: 'TC20' },
      { valor: null, faixa: [5, 8], fonte: 'CB15 p. 501' },
    ],
    fonte: 'TC20; CB15 (divergem)',
    revisado: false,
  },
} as const satisfies Record<string, ReferenciaDeformidade>

export type NomeReferenciaDeformidade = keyof typeof REFERENCIAS_DEFORMIDADE

/**
 * Compara um valor com a referência: desvio da média e se está dentro da faixa. Sem média (fontes divergentes
 * ou sem fonte) o desvio é NaN; sem faixa, ou valor inválido, `dentro` é null. Só leitura, nunca decisão.
 */
export function compararComReferencia(
  valor: number,
  ref: { valor: number | null; faixa: readonly [number, number] | null },
): { desvioDaMedia: number; dentro: boolean | null } {
  if (!Number.isFinite(valor)) return { desvioDaMedia: NAO_NUM, dentro: null }
  const desvioDaMedia = ref.valor === null ? NAO_NUM : valor - ref.valor
  const dentro = ref.faixa === null ? null : valor >= ref.faixa[0] && valor <= ref.faixa[1]
  return { desvioDaMedia, dentro }
}

// ------------------------------------------------------------------ ângulos que faltam

function finito(...vs: Vec[]): boolean {
  return vs.every((v) => Number.isFinite(v.x) && Number.isFinite(v.y))
}

/** Ângulo entre dois vetores (0..180), NaN se algum é nulo ou não finito. */
function anguloSeguro(a: Vec, b: Vec): number {
  if (!finito(a, b) || norma(a) === 0 || norma(b) === 0) return NAO_NUM
  return anguloEntre(a, b)
}

/** mLPFA: eixo mecânico do fêmur (quadril → joelho) contra a linha quadril → ponta do trocânter maior. */
export function mLPFA(quadril: Vec, joelhoFemur: Vec, trocanter: Vec): number {
  return anguloSeguro(sub(joelhoFemur, quadril), sub(trocanter, quadril))
}

/** aMPFA: ângulo medial (lado distal, como no mLPFA) entre o eixo anatômico do fêmur (proximal → distal) e a linha trocânter → centro da cabeça. Corrigido em 14/12/2026 (antes media o suplemento); pendente da revisão do Tales. */
export function aMPFA(anatProx: Vec, anatDist: Vec, trocanter: Vec, quadril: Vec): number {
  return anguloSeguro(sub(anatDist, anatProx), sub(quadril, trocanter))
}

/** LDTA: eixo mecânico da tíbia (tornozelo → joelho) contra a linha do pilão (medial → lateral). */
export function LDTA(joelhoTibia: Vec, tornozelo: Vec, pilaoMedial: Vec, pilaoLateral: Vec): number {
  return anguloSeguro(sub(joelhoTibia, tornozelo), sub(pilaoLateral, pilaoMedial))
}

/** PDFA: eixo anatômico do fêmur no perfil (distal → proximal) contra a linha junção anterior → posterior. */
export function PDFA(diafProx: Vec, diafDist: Vec, juncaoAnterior: Vec, juncaoPosterior: Vec): number {
  return anguloSeguro(sub(diafProx, diafDist), sub(juncaoPosterior, juncaoAnterior))
}

/** PPTA = 90 − slope tibial (mesmo ângulo, outra notação; o slope vem de `slopeTibial`). */
export function PPTAdoSlope(slopeGraus: number): number {
  return Number.isFinite(slopeGraus) ? 90 - slopeGraus : NAO_NUM
}

/** ADTA: eixo anatômico da tíbia no perfil (distal → proximal) contra a linha do pilão posterior → anterior. */
export function ADTA(diafProx: Vec, diafDist: Vec, pilaoAnterior: Vec, pilaoPosterior: Vec): number {
  return anguloSeguro(sub(diafProx, diafDist), sub(pilaoAnterior, pilaoPosterior))
}

/**
 * Lista dos ângulos fora da faixa (roteiro do teste de mau alinhamento); só leitura. Um valor só é listado se está
 * fora de TODAS as faixas disponíveis daquela referência (fontes divergentes: nunca marca por uma só delas).
 * Referências sem faixa numérica são ignoradas.
 */
export function foraDaFaixa(
  medidas: Partial<Record<NomeReferenciaDeformidade, number>>,
): { nome: string; valor: number; ref: ReferenciaDeformidade }[] {
  const saida: { nome: string; valor: number; ref: ReferenciaDeformidade }[] = []
  for (const nome of Object.keys(medidas) as NomeReferenciaDeformidade[]) {
    const valor = medidas[nome]
    if (valor === undefined || !Number.isFinite(valor)) continue
    const ref: ReferenciaDeformidade = REFERENCIAS_DEFORMIDADE[nome]
    const faixas: (readonly [number, number])[] = []
    if (ref.faixa) faixas.push(ref.faixa)
    for (const f of ref.faixas ?? []) if (f.faixa) faixas.push(f.faixa)
    if (faixas.length === 0) continue
    if (faixas.every((f) => valor < f[0] || valor > f[1])) saida.push({ nome, valor, ref })
  }
  return saida
}

// ------------------------------------------------------------------ CORA

function direcaoDoEixo(e: Eixo): Vec | null {
  if (!finito(e.prox, e.dist)) return null
  const v = sub(e.dist, e.prox)
  return norma(v) > 0 ? unit(v) : null
}

/**
 * CORA com orientação normalizada: se os dois eixos apontam em sentidos opostos (produto escalar negativo), inverte
 * o distal e avisa em `invertido`; a magnitude é então o ângulo real, não 180 − θ. `quaseParalelo` quando θ < 1°
 * (o ponto fica muito longe e numericamente instável). Null se um eixo é nulo ou os eixos são paralelos.
 * Limitação: deformidade acima de 90° é lida como eixo invertido.
 */
export function coraOrientado(
  prox: Eixo,
  distal: Eixo,
): { ponto: Vec; magnitudeGraus: number; invertido: boolean; quaseParalelo: boolean } | null {
  const u = direcaoDoEixo(prox)
  const v = direcaoDoEixo(distal)
  if (!u || !v) return null
  const invertido = ponto(u, v) < 0
  const d1 = invertido ? distal.dist : distal.prox
  const d2 = invertido ? distal.prox : distal.dist
  const r = cora(prox.prox, prox.dist, d1, d2)
  if (!r || !finito(r.ponto)) return null
  return { ponto: r.ponto, magnitudeGraus: r.magnitudeGraus, invertido, quaseParalelo: r.magnitudeGraus < 1 }
}

/** Bissetriz transversa: reta pelo CORA, perpendicular a unit(u) + unit(v). `direcao` é unitária (sentido arbitrário). */
export function bissetrizCora(prox: Eixo, distal: Eixo): { ponto: Vec; direcao: Vec } | null {
  const c = coraOrientado(prox, distal)
  const u = direcaoDoEixo(prox)
  const v0 = direcaoDoEixo(distal)
  if (!c || !u || !v0) return null
  const v = c.invertido ? esc(v0, -1) : v0
  const s = soma(u, v)
  if (norma(s) < 1e-12) return null
  return { ponto: c.ponto, direcao: unit({ x: s.y, y: -s.x }) }
}

function paraPxMm(px: number, mmPx: number): PxMm {
  return { px, mm: px * mmPx }
}

/** Distância do CORA ao ápice óbvio marcado. */
export function distanciaAoApice(coraPonto: Vec, apice: Vec, mmPx: number): PxMm {
  if (!finito(coraPonto, apice)) return { px: NAO_NUM, mm: NAO_NUM }
  return paraPxMm(dist(coraPonto, apice), mmPx)
}

/**
 * Nível do ponto ao longo do eixo, a partir da linha articular (refA-refB): distância, medida pelo eixo, entre a
 * interseção do eixo com a linha e a projeção do ponto. Positivo = distal à linha (no sentido do eixo).
 */
export function nivelAoLongoDoEixo(p: Vec, refA: Vec, refB: Vec, eixo: Eixo, mmPx: number): PxMm {
  const u = direcaoDoEixo(eixo)
  if (!u || !finito(p, refA, refB) || dist(refA, refB) === 0) return { px: NAO_NUM, mm: NAO_NUM }
  const x = intersecao(eixo.prox, u, refA, sub(refB, refA))
  if (!x) return { px: NAO_NUM, mm: NAO_NUM }
  return paraPxMm(ponto(sub(p, x), u), mmPx)
}

/**
 * Compara o nível do CORA no AP e no perfil: `diferencaMm` = perfil − AP; `mesmoNivel` se |diferença| ≤ tolerância
 * (parâmetro do usuário, sem fonte confirmada). Entrada inválida: diferença NaN e `mesmoNivel` null.
 */
export function compararNiveis(
  nivelApMm: number,
  nivelPerfilMm: number,
  toleranciaMm: number,
): { diferencaMm: number; mesmoNivel: boolean | null } {
  const diferencaMm = nivelPerfilMm - nivelApMm
  if (!Number.isFinite(diferencaMm) || !Number.isFinite(toleranciaMm) || toleranciaMm < 0) {
    return { diferencaMm: Number.isFinite(diferencaMm) ? diferencaMm : NAO_NUM, mesmoNivel: null }
  }
  return { diferencaMm, mesmoNivel: Math.abs(diferencaMm) <= toleranciaMm }
}

/**
 * Plano oblíquo a partir dos ângulos no AP (a) e no perfil (b): magnitude `atan(hypot(tan a, tan b))` e direção a
 * partir do plano coronal `atan2(tan b, tan a)`. NaN se |a| ou |b| ≥ 90. Direção 0 por convenção quando a = b = 0.
 */
export function planoObliquo(anguloAP: number, anguloPerfil: number): { magnitudeGraus: number; direcaoGraus: number } {
  if (!Number.isFinite(anguloAP) || !Number.isFinite(anguloPerfil) || Math.abs(anguloAP) >= 90 || Math.abs(anguloPerfil) >= 90) {
    return { magnitudeGraus: NAO_NUM, direcaoGraus: NAO_NUM }
  }
  const ta = Math.tan(radianos(anguloAP))
  const tb = Math.tan(radianos(anguloPerfil))
  return { magnitudeGraus: graus(Math.atan(Math.hypot(ta, tb))), direcaoGraus: graus(Math.atan2(tb, ta)) }
}

/**
 * Translação no nível: projeta o ponto do nível no eixo distal e mede a distância dessa projeção ao eixo proximal.
 * Sinal: positivo para o lado `(u.y, −u.x)` do eixo proximal (para a direita da imagem se o eixo desce).
 */
export function translacaoNoNivel(prox: Eixo, distal: Eixo, nivel: Vec, mmPx: number): PxMm {
  const u = direcaoDoEixo(prox)
  const w = direcaoDoEixo(distal)
  if (!u || !w || !finito(nivel)) return { px: NAO_NUM, mm: NAO_NUM }
  const proj = projetarNaReta(nivel, distal.prox, distal.dist)
  return paraPxMm(-distanciaComSinal(proj, prox.prox, prox.dist), mmPx)
}

/** Translação oblíqua: composição de AP e perfil, √(t_AP² + t_perfil²). */
export function translacaoObliqua(tAP: number, tPerfil: number): number {
  return Math.hypot(tAP, tPerfil)
}

// ------------------------------------------------------------------ regras de Paley

/**
 * Regra de Paley pela posição do ACA e do corte: regra 1 se o ACA está na bissetriz e o corte passa pelo ACA;
 * regra 2 se só o ACA está na bissetriz; regra 3 se o ACA está fora dela (translação iatrogênica).
 * Tolerância `tolPx` é parâmetro do usuário (sem fonte confirmada). Null se eixos, corte ou tolerância são inválidos.
 */
export function regraDePaley(
  prox: Eixo,
  distal: Eixo,
  aca: Vec,
  corteA: Vec,
  corteB: Vec,
  tolPx: number,
): { regra: 1 | 2 | 3; distAcaBissetrizPx: number; distAcaCortePx: number } | null {
  if (!Number.isFinite(tolPx) || tolPx < 0 || !finito(aca, corteA, corteB) || dist(corteA, corteB) === 0) return null
  const b = bissetrizCora(prox, distal)
  if (!b) return null
  const distAcaBissetrizPx = Math.abs(distanciaComSinal(aca, b.ponto, soma(b.ponto, b.direcao)))
  const distAcaCortePx = Math.abs(distanciaComSinal(aca, corteA, corteB))
  const noCora = distAcaBissetrizPx <= tolPx
  const noCorte = distAcaCortePx <= tolPx
  const regra = !noCora ? 3 : noCorte ? 1 : 2
  return { regra, distAcaBissetrizPx, distAcaCortePx }
}

// ------------------------------------------------------------------ cunha

/**
 * Tipo de cunha pela geometria: `n` = normal do corte (entrada → dobradiça) voltada para `refDistal`; o ponto de
 * entrada gira `rotacaoGraus` em torno da dobradiça. Afasta-se do segmento proximal (d·n > ε) = abertura;
 * aproxima = fechamento; |d·n| ≤ ε = neutra. Null se o corte é nulo ou `refDistal` está sobre a linha do corte.
 */
export function tipoDeCunha(
  entrada: Vec,
  dobradica: Vec,
  refDistal: Vec,
  rotacaoGraus: number,
): 'abertura' | 'fechamento' | 'neutra' | null {
  if (!finito(entrada, dobradica, refDistal) || !Number.isFinite(rotacaoGraus)) return null
  const c = sub(entrada, dobradica)
  const L = norma(c)
  if (L === 0) return null
  let n: Vec = { x: -c.y / L, y: c.x / L }
  const lado = ponto(sub(refDistal, dobradica), n)
  if (Math.abs(lado) < 1e-12 * Math.max(1, L)) return null
  if (lado < 0) n = esc(n, -1)
  const d = sub(girarEmTorno(entrada, dobradica, rotacaoGraus), entrada)
  const m = ponto(d, n)
  const eps = 1e-9 * L
  if (m > eps) return 'abertura'
  if (m < -eps) return 'fechamento'
  return 'neutra'
}

/**
 * Altura da cunha por largura digitada, lado a lado: corda `2·W·sen(θ/2)`, triângulo retângulo `W·tan θ`, a fórmula
 * do resumo do CB15 `W·0,02·θ` e a regra de BAUER/HEBERT "1 mm por grau" (vale só com tíbia de 57 mm; divergência
 * 0,02 x tan 1° na seção 9 da especificação). NaN se largura ou ângulo são negativos ou não finitos; `tangenteMm` é NaN com ângulo de 90 ou mais (a tangente não vale).
 */
export function alturaCunhaPorLargura(
  larguraMm: number,
  anguloGraus: number,
): { cordaMm: number; tangenteMm: number; fator002Mm: number; umPorGrauMm: number } {
  if (!Number.isFinite(larguraMm) || !Number.isFinite(anguloGraus) || larguraMm < 0 || anguloGraus < 0) {
    return { cordaMm: NAO_NUM, tangenteMm: NAO_NUM, fator002Mm: NAO_NUM, umPorGrauMm: NAO_NUM }
  }
  const t = radianos(anguloGraus)
  return {
    cordaMm: 2 * larguraMm * Math.sin(t / 2),
    tangenteMm: anguloGraus >= 90 ? NAO_NUM : larguraMm * Math.tan(t),
    fator002Mm: larguraMm * 0.02 * anguloGraus,
    umPorGrauMm: anguloGraus,
  }
}

/** Ângulo a partir da altura da corda: `2·asen(h / 2L)`. NaN se h > 2L, L ≤ 0 ou h < 0. */
export function anguloPorAltura(alturaMm: number, comprimentoMm: number): number {
  if (!Number.isFinite(alturaMm) || !Number.isFinite(comprimentoMm) || comprimentoMm <= 0 || alturaMm < 0) return NAO_NUM
  const r = alturaMm / (2 * comprimentoMm)
  return r > 1 ? NAO_NUM : graus(2 * Math.asin(r))
}

// ------------------------------------------------------------------ comprimento

/**
 * Variação do comprimento do osso no nível do corte: componente, no eixo (proximal → distal), do deslocamento do
 * centro do osso ao girar `rotacaoGraus` em torno do ACA. Positivo = o segmento distal se afasta (alonga).
 */
export function variacaoComprimentoOsso(centroOsso: Vec, aca: Vec, rotacaoGraus: number, eixo: Eixo, mmPx: number): PxMm {
  const u = direcaoDoEixo(eixo)
  if (!u || !finito(centroOsso, aca) || !Number.isFinite(rotacaoGraus)) return { px: NAO_NUM, mm: NAO_NUM }
  return paraPxMm(ponto(translacaoNaOsteotomia(centroOsso, aca, rotacaoGraus), u), mmPx)
}

/** Variação do comprimento do membro: |quadril − tornozeloNovo| − |quadril − tornozelo|. */
export function variacaoComprimentoMembro(quadril: Vec, tornozelo: Vec, tornozeloNovo: Vec, mmPx: number): PxMm {
  if (!finito(quadril, tornozelo, tornozeloNovo)) return { px: NAO_NUM, mm: NAO_NUM }
  return paraPxMm(dist(quadril, tornozeloNovo) - dist(quadril, tornozelo), mmPx)
}

/**
 * Inclinação da interlinha: ângulo (0 a 90, sem sinal) entre a linha dos platôs e a perpendicular ao eixo mecânico
 * (quadril → tornozelo). 0 = interlinha perpendicular ao eixo. A referência (eixo ou horizontal do chão) é dúvida
 * aberta da especificação; aqui vale o eixo.
 */
export function inclinacaoInterlinha(planaltoMedial: Vec, planaltoLateral: Vec, quadril: Vec, tornozelo: Vec): number {
  const p = sub(planaltoLateral, planaltoMedial)
  const e = sub(tornozelo, quadril)
  if (!finito(p, e) || norma(p) === 0 || norma(e) === 0) return NAO_NUM
  return 90 - anguloEntreRetas(p, e)
}

// ------------------------------------------------------------------ discrepância

export interface Segmentos {
  quadril: Vec
  joelho: Vec
  tornozelo: Vec
}

/**
 * Discrepância de comprimento, direito − esquerdo: fêmur (quadril → joelho), tíbia (joelho → tornozelo) e total
 * mecânico (quadril → tornozelo). `maisCurto` vem do total (null se inválido). Marcos exatos: sem fonte confirmada.
 */
export function discrepancia(
  direito: Segmentos,
  esquerdo: Segmentos,
  mmPx: number,
): { femurMm: number; tibiaMm: number; totalMm: number; maisCurto: 'D' | 'E' | 'iguais' | null } {
  const todos = [direito.quadril, direito.joelho, direito.tornozelo, esquerdo.quadril, esquerdo.joelho, esquerdo.tornozelo]
  if (!finito(...todos)) return { femurMm: NAO_NUM, tibiaMm: NAO_NUM, totalMm: NAO_NUM, maisCurto: null }
  const femurPx = dist(direito.quadril, direito.joelho) - dist(esquerdo.quadril, esquerdo.joelho)
  const tibiaPx = dist(direito.joelho, direito.tornozelo) - dist(esquerdo.joelho, esquerdo.tornozelo)
  const totalPx = dist(direito.quadril, direito.tornozelo) - dist(esquerdo.quadril, esquerdo.tornozelo)
  const maisCurto = Math.abs(totalPx) <= 1e-9 ? 'iguais' : totalPx > 0 ? 'E' : 'D'
  return { femurMm: femurPx * mmPx, tibiaMm: tibiaPx * mmPx, totalMm: totalPx * mmPx, maisCurto }
}

/**
 * Obliquidade pélvica: diferença de altura das cabeças femorais acima da horizontal de referência (horizA-horizB),
 * com "acima" dado pelo ponto `cranial`. `maisBaixo` é o lado de menor altura. NaN/null se a referência é degenerada.
 */
export function obliquidadePelvica(
  cabecaD: Vec,
  cabecaE: Vec,
  horizA: Vec,
  horizB: Vec,
  cranial: Vec,
  mmPx: number,
): { mm: number; maisBaixo: 'D' | 'E' | 'iguais' | null } {
  if (!finito(cabecaD, cabecaE, horizA, horizB, cranial) || dist(horizA, horizB) === 0) return { mm: NAO_NUM, maisBaixo: null }
  const sinal = Math.sign(distanciaComSinal(cranial, horizA, horizB))
  if (sinal === 0) return { mm: NAO_NUM, maisBaixo: null }
  const hD = sinal * distanciaComSinal(cabecaD, horizA, horizB)
  const hE = sinal * distanciaComSinal(cabecaE, horizA, horizB)
  const px = Math.abs(hD - hE)
  return { mm: px * mmPx, maisBaixo: px <= 1e-9 ? 'iguais' : hD > hE ? 'E' : 'D' }
}

/** Discrepância funcional com blocos: altura do bloco + diferença residual (CB15 p. 1101). */
export function discrepanciaComBlocos(blocoMm: number, residualMm: number): number {
  return blocoMm + residualMm
}
