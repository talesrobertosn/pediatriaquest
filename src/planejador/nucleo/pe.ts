/**
 * Pé e tornozelo com carga (antepé, mediopé e retropé): funções puras de medida, definidas só pelos pontos marcados.
 * O calcâneo fraturado (Böhler, Gissane, Harris) fica em calcaneo.ts; aqui só o alinhamento do pé.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN quando não calibrado: o campo em mm
 * sai NaN e o em px continua valendo). Ângulos em graus. Um eixo é orientado de proximal para distal (de trás para a
 * frente no pé). Entrada degenerada (pontos coincidentes, eixo de comprimento zero) devolve NaN, nunca lança.
 *
 * O SINAL de cada ângulo não depende do lado do pé nem de a imagem estar espelhada: vem de um ponto de referência
 * marcado pela pessoa (`lateral` no AP, `plantar` no perfil), como em calcaneo.anguloBohler.
 *
 * Valores de referência: só os de REFERENCIAS_PE, com a fonte, e sempre com o selo "conferir". Nenhum é limite de
 * decisão nem indicação de cirurgia; as gradações (Coughlin e Mann, Meary) são ajuda para a pessoa escolher.
 */
import { anguloEntre, cruz, dist, norma, ponto, sub, type Vec } from './geometria'
import type { Eixo, PxMm } from './radioDistal'

export type { Eixo, PxMm } from './radioDistal'

const NAO_NUM = Number.NaN

/** Faixa citada por uma fonte (graus, mm ou %). */
export interface FaixaFonte { min: number | null; max: number | null; fonte: string }

/**
 * Valores de referência citados (todos a conferir; `revisado` só muda quando o Tales revisar). Fontes:
 * - CJ07: Coughlin MJ, Jones CP. Hallux valgus: demographics, etiology, and radiographic assessment. Foot Ankle Int
 *   2007;28(7):759-777.
 * - MC: Coughlin MJ, Saltzman CL, Anderson RB. Mann's Surgery of the Foot and Ankle, 9ª ed., Elsevier, 2014,
 *   capítulo do hálux valgo (gradação leve, moderado e grave pelo HVA e pelo IMA).
 * - HC51: Hardy RH, Clapham JCR. Observations on hallux valgus. J Bone Joint Surg Br 1951;33-B(3):376-391
 *   (posição dos sesamoides em 7 graus; comprimento relativo do 1º e do 2º metatarso por arcos).
 * - FB80: Fallat LM, Buckholz J. An analysis of the tailor's bunion by radiographic and anatomical display. J Am
 *   Podiatry Assoc 1980;70(12):597-603 (IM 4–5 e ângulo de desvio lateral do 5º).
 * - ME67: Meary R. Le pied creux essentiel. Rev Chir Orthop 1967;53:389 (eixo do tálus e do 1º metatarso alinhados
 *   no perfil com carga).
 * - SA93: Sangeorzan BJ, Mosca V, Hansen ST. The effect of calcaneal lengthening on relationships among the hindfoot,
 *   midfoot, and forefoot. Foot Ankle 1993;14(3):136-141 (ângulo de cobertura talonavicular).
 * - KITE: Kite JH, citado em Herring JA. Tachdjian's Pediatric Orthopaedics, 5ª ed., cap. do pé (talocalcâneo no AP e
 *   no perfil).
 * - CB: Costa-Bartani, citado em Gentili A et al. Foot axes and angles. Br J Radiol 1996;69:968-974.
 */
export const REFERENCIAS_PE = {
  hvaGraus: { faixas: [{ min: null, max: 15, fonte: 'CJ07 e MC (normal abaixo de 15°)' }] as FaixaFonte[], revisado: false },
  imaGraus: { faixas: [{ min: null, max: 9, fonte: 'CJ07 e MC (normal abaixo de 9°)' }] as FaixaFonte[], revisado: false },
  dmaaGraus: { faixas: [{ min: null, max: 6, fonte: '6° é regra do modelo, sem fonte local. Sizínio, fig. 21.3.9, aceita até 10°' }] as FaixaFonte[], revisado: false },
  hviaGraus: { faixas: [{ min: null, max: 10, fonte: 'Sizínio, 5ª ed., cap. 21.3, fig. 21.3.9 (até 10°)' }] as FaixaFonte[], revisado: false },
  im45Graus: { faixas: [{ min: null, max: 9, fonte: '9° é regra do modelo, sem fonte local' }] as FaixaFonte[], revisado: false },
  desvioLateral5Graus: { faixas: [{ min: null, max: null, fonte: 'FB80, sem limite conferido' }] as FaixaFonte[], revisado: false },
  coberturaTalonavicularGraus: { faixas: [{ min: null, max: null, fonte: 'SA93 (aumenta na abdução do antepé; sem limite único conferido)' }] as FaixaFonte[], revisado: false },
  talocalcaneoApGraus: { faixas: [{ min: 20, max: 40, fonte: 'Greenspan 6ª, figura 32.54, p. 2015 do PDF. Conferir a idade.' }] as FaixaFonte[], revisado: false },
  talocalcaneoPerfilGraus: { faixas: [{ min: 35, max: 50, fonte: 'Greenspan 6ª, figura 32.54, p. 2015 do PDF. Conferir a idade.' }] as FaixaFonte[], revisado: false },
  mearyGraus: { faixas: [{ min: -4, max: 4, fonte: 'Stein et al., 2025, p. 4. Faixa histórica de 0 ± 4°.' }] as FaixaFonte[], revisado: false },
  pitchCalcaneoGraus: { faixas: [{ min: 20, max: 30, fonte: 'Greenspan 6ª, p. 707 do PDF. Conferir o solo real.' }] as FaixaFonte[], revisado: false },
  costaBartaniGraus: { faixas: [{ min: null, max: null, fonte: 'Hamel et al., 2020, tabela 2. Média juvenil, sem corte isolado.' }] as FaixaFonte[], revisado: false },
  hibbsGraus: { faixas: [{ min: null, max: null, fonte: 'Tachdjian 6ª, p. 759. O app usa o suplementar.' }] as FaixaFonte[], revisado: false },
  declinacaoTalusGraus: { faixas: [{ min: null, max: null, fonte: 'Tachdjian 6ª, p. 697. Média pediátrica, sem corte.' }] as FaixaFonte[], revisado: false },
  alturaNavicularMm: { faixas: [{ min: null, max: null, fonte: 'sem fonte conferida (compare com o outro pé)' }] as FaixaFonte[], revisado: false },
  alturaCuboideMm: { faixas: [{ min: null, max: null, fonte: 'sem fonte conferida (negativa = abaixo da linha do solo)' }] as FaixaFonte[], revisado: false },
  comprimentoM1M2Mm: { faixas: [{ min: null, max: null, fonte: 'HC51 descreve o método; sem faixa normal conferida' }] as FaixaFonte[], revisado: false },
} as const

/**
 * Gradação de Coughlin (Sizínio, 5ª ed., cap. 21.3, arquivo p. 1570): só AJUDA para a pessoa escolher, nunca conduta. Valores em graus.
 * Normal: HVA abaixo de 15° e IMA abaixo de 9°.
 */
export const GRAUS_HALUX_VALGO = [
  { grau: 'Leve', hva: '15 a menos de 20°', ima: '9 a menos de 12°' },
  { grau: 'Moderado', hva: '20 a menos de 40°', ima: '12 a menos de 16°' },
  { grau: 'Grave', hva: '40° ou mais', ima: '16° ou mais' },
] as const

/** Posições do sesamoide medial (tibial) em relação ao eixo do 1º metatarso, 1 a 7 (HC51). Só ajuda visual. */
export const SESAMOIDES_HARDY_CLAPHAM = [
  { pos: '1', criterio: 'todo medial ao eixo, sem tocá-lo' },
  { pos: '2', criterio: 'a borda lateral toca o eixo' },
  { pos: '3', criterio: 'o eixo cruza o sesamoide, menos da metade lateral a ele' },
  { pos: '4', criterio: 'o eixo corta o sesamoide ao meio' },
  { pos: '5', criterio: 'mais da metade do sesamoide lateral ao eixo' },
  { pos: '6', criterio: 'a borda medial toca o eixo' },
  { pos: '7', criterio: 'todo lateral ao eixo' },
] as const

/** Vetor unitário de a para b, ou null se degenerado. */
function dir(a: Vec, b: Vec): Vec | null {
  const v = sub(b, a)
  const n = norma(v)
  if (!(n > 0) || !Number.isFinite(n)) return null
  return { x: v.x / n, y: v.y / n }
}
const dirEixo = (e: Eixo) => dir(e.prox, e.dist)

/**
 * Ângulo (graus, 0 a 180) entre a direção do eixo `ref` e a do `eixo`, positivo quando o `eixo` desvia para o lado
 * do vetor `lado` em relação a `ref` e negativo quando desvia para o outro. NaN se um eixo é degenerado, se `lado` é
 * nulo ou se `lado` é paralelo a `ref` (sem como orientar o sinal). Eixos paralelos dão 0.
 */
export function anguloComSinal(ref: Eixo, eixo: Eixo, lado: Vec): number {
  const r = dirEixo(ref)
  const e = dirEixo(eixo)
  if (!r || !e || !(norma(lado) > 0)) return NAO_NUM
  const sLado = cruz(r, lado)
  if (Math.abs(sLado) < 1e-12 * norma(lado) || !Number.isFinite(sLado)) return NAO_NUM
  // Um eixo é uma RETA: marcar os dois pontos na ordem inversa (ponta antes da base) não muda a medida. Sem isto, a
  // falange distal do hálux marcada de cima para baixo dava 170° em vez de 10° (ângulo suplementar).
  const e2 = ponto(r, e) < 0 ? { x: -e.x, y: -e.y } : e
  const a = anguloEntre(r, e2)
  const sE = cruz(r, e2)
  if (a === 0 || sE === 0) return a
  return Math.sign(sE) === Math.sign(sLado) ? a : -a
}

/** Comprimento do eixo (px), ou 0 se degenerado. */
export const comprimentoEixo = (e: Eixo): number => { const n = norma(sub(e.dist, e.prox)); return Number.isFinite(n) ? n : 0 }
/**
 * Eixo de osso curto marcado com pontos quase juntos (menos de `razao` do outro eixo): o ângulo é instável, porque um
 * erro de 3 px no ponto vira vários graus. Usado só para avisar; o valor continua à vista.
 */
export const eixoCurtoDemais = (curto: Eixo, referencia: Eixo, razao = 0.3): boolean => {
  const c = comprimentoEixo(curto), r = comprimentoEixo(referencia)
  return c > 0 && r > 0 && c < razao * r
}

/** Direção de `medial` para `lateral` (ex.: da cabeça do 1º à do 5º metatarso), para orientar os sinais no AP. */
export function direcaoLateral(medial: Vec, lateral: Vec): Vec {
  return sub(lateral, medial)
}

/** HVA: entre o eixo do 1º metatarso e o da falange proximal do hálux; + = valgo (a falange desvia para lateral). */
export function anguloHaluxValgo(m1: Eixo, falangeProximal: Eixo, lateral: Vec): number {
  return anguloComSinal(m1, falangeProximal, lateral)
}

/**
 * Ângulo intermetatarsal entre o eixo mais medial e o mais lateral (1–2 ou 4–5); + = divergentes (o lateral desvia
 * para lateral em relação ao medial, de proximal para distal), − = convergentes.
 */
export function anguloIntermetatarsal(medial: Eixo, lateralEixo: Eixo, lateral: Vec): number {
  return anguloComSinal(medial, lateralEixo, lateral)
}

/** HVIA: entre o eixo da falange proximal e o da distal do hálux; + = a distal desvia para lateral. */
export function anguloInterfalangico(falangeProximal: Eixo, falangeDistal: Eixo, lateral: Vec): number {
  return anguloComSinal(falangeProximal, falangeDistal, lateral)
}

/**
 * DMAA: entre a perpendicular à superfície articular distal do 1º metatarso (das bordas medial e lateral da cartilagem)
 * e o eixo do metatarso; + = superfície voltada para lateral. Igual ao ângulo entre a superfície e a perpendicular ao
 * eixo. NaN se as bordas coincidem ou o eixo é degenerado.
 */
export function dmaa(m1: Eixo, bordaMedial: Vec, bordaLateral: Vec, lateral: Vec): number {
  const s = dir(bordaMedial, bordaLateral)
  const u = dirEixo(m1)
  if (!s || !u) return NAO_NUM
  // normal da superfície que aponta para distal
  let n: Vec = { x: -s.y, y: s.x }
  if (ponto(n, u) < 0) n = { x: -n.x, y: -n.y }
  return anguloComSinal(m1, { prox: { x: 0, y: 0 }, dist: n }, lateral)
}

/** Ângulo de desvio lateral do 5º (FB80): entre o eixo da diáfise e a reta do colo à cabeça; + = cabeça para lateral. */
export function desvioLateralQuinto(diafise: Eixo, coloCabeca: Eixo, lateral: Vec): number {
  return anguloComSinal(diafise, coloCabeca, lateral)
}

/** Interseção das retas dos dois eixos, ou null se paralelos. */
function cruzamento(a: Eixo, b: Eixo): Vec | null {
  const u = sub(a.dist, a.prox)
  const v = sub(b.dist, b.prox)
  const d = cruz(u, v)
  if (Math.abs(d) < 1e-9 * norma(u) * norma(v) || !Number.isFinite(d)) return null
  const t = cruz(sub(b.prox, a.prox), v) / d
  return { x: a.prox.x + u.x * t, y: a.prox.y + u.y * t }
}

/**
 * Comprimento relativo do 1º e do 2º metatarso, + = 1º mais longo (protrusão do 1º), em px e mm, por dois métodos:
 * - `hardyClapham` (HC51): arcos centrados no cruzamento dos eixos do 1º e do 2º, pelas pontas distais das cabeças:
 *   diferença dos raios. NaN com eixos paralelos.
 * - `projecao`: diferença das pontas projetadas no eixo do 2º (método de Nilsonne, que mede na perpendicular ao eixo
 *   do pé; aqui o eixo do 2º faz esse papel). NaN com o eixo do 2º degenerado.
 */
export function comprimentoRelativoM1M2(m1: Eixo, m2: Eixo, pontaM1: Vec, pontaM2: Vec, mmPx: number): { hardyClapham: PxMm; projecao: PxMm } {
  const c = cruzamento(m1, m2)
  const hc = c ? dist(c, pontaM1) - dist(c, pontaM2) : NAO_NUM
  const u2 = dirEixo(m2)
  const pr = u2 ? ponto(sub(pontaM1, pontaM2), u2) : NAO_NUM
  return { hardyClapham: { px: hc, mm: hc * mmPx }, projecao: { px: pr, mm: pr * mmPx } }
}

/**
 * Cobertura talonavicular no AP. `angulo` (SA93): agudo (0 a 90) entre a reta das bordas da superfície articular da
 * cabeça do tálus e a das bordas da superfície articular do navicular. `descobertoPct`: fração da superfície do tálus,
 * a partir da borda medial, que fica medial à borda medial do navicular (0 a 100; 0 se o navicular cobre a borda).
 * NaN se uma das superfícies é degenerada.
 */
export function coberturaTalonavicular(talusMedial: Vec, talusLateral: Vec, navMedial: Vec, navLateral: Vec): { angulo: number; descobertoPct: number } {
  const t = sub(talusLateral, talusMedial)
  const n = sub(navLateral, navMedial)
  const nt2 = ponto(t, t)
  if (!(nt2 > 0) || !(norma(n) > 0) || !Number.isFinite(nt2)) return { angulo: NAO_NUM, descobertoPct: NAO_NUM }
  const g = anguloEntre(t, n)
  const angulo = g > 90 ? 180 - g : g
  const f = ponto(sub(navMedial, talusMedial), t) / nt2
  return { angulo, descobertoPct: Math.min(1, Math.max(0, f)) * 100 }
}

/** Ângulo (0 a 180) entre as direções de dois eixos, sem sinal: talocalcâneo (Kite), talo–1º metatarso no AP, Hibbs. */
export function anguloEntreEixos(a: Eixo, b: Eixo): number {
  const u = dirEixo(a)
  const v = dirEixo(b)
  if (!u || !v) return NAO_NUM
  return anguloEntre(u, v)
}

/**
 * Meary (ângulo talo–1º metatarso no perfil com carga): entre o eixo do tálus (de trás para a frente) e o do 1º
 * metatarso. + = o 1º metatarso desvia para plantar em relação ao tálus (ápice DORSAL, padrão do pé cavo); − = ápice
 * PLANTAR (padrão do pé plano). `plantar` aponta do dorso para a planta (ex.: de um ponto do tálus até o solo).
 */
export function anguloMeary(talus: Eixo, m1: Eixo, plantar: Vec): number {
  return anguloComSinal(talus, m1, plantar)
}

/** Ângulo agudo (0 a 90) entre a reta a1→a2 e a reta b1→b2. NaN se uma delas é degenerada. */
function anguloRetas(a1: Vec, a2: Vec, b1: Vec, b2: Vec): number {
  const u = dir(a1, a2)
  const v = dir(b1, b2)
  if (!u || !v) return NAO_NUM
  const g = anguloEntre(u, v)
  return g > 90 ? 180 - g : g
}

/**
 * Pitch do calcâneo (inclinação): ângulo agudo entre a tangente plantar do calcâneo (ponto mais baixo da tuberosidade
 * ao ponto mais baixo da parte anterior, junto à calcaneocuboide) e a linha do solo (da tuberosidade à cabeça do
 * metatarso ou ao sesamoide).
 */
export function pitchCalcaneo(tuberosidade: Vec, calcaneoAnterior: Vec, soloA: Vec, soloB: Vec): number {
  return anguloRetas(tuberosidade, calcaneoAnterior, soloA, soloB)
}

/** Declinação do tálus: ângulo agudo entre o eixo do tálus no perfil e a linha do solo. */
export function declinacaoTalus(talus: Eixo, soloA: Vec, soloB: Vec): number {
  return anguloRetas(talus.prox, talus.dist, soloA, soloB)
}

/**
 * Talocalcâneo no perfil (Kite): entre o eixo do tálus (de trás para a frente) e a tangente plantar do calcâneo (da
 * tuberosidade para a frente), 0 a 180.
 */
export function talocalcaneoPerfil(talus: Eixo, tuberosidade: Vec, calcaneoAnterior: Vec): number {
  return anguloEntreEixos(talus, { prox: tuberosidade, dist: calcaneoAnterior })
}

/**
 * Hibbs (calcâneo–1º metatarso no perfil): entre a tangente plantar do calcâneo (de trás para a frente) e o eixo do 1º
 * metatarso, 0 a 180. Alguns textos dão o suplementar (180 − este).
 */
export function anguloHibbs(tuberosidade: Vec, calcaneoAnterior: Vec, m1: Eixo): number {
  return anguloEntreEixos({ prox: tuberosidade, dist: calcaneoAnterior }, m1)
}

/**
 * Costa-Bartani (ângulo do arco medial): no vértice do ponto mais baixo da talonavicular, entre as retas até o ponto
 * mais baixo da tuberosidade do calcâneo e até o ponto mais baixo do sesamoide medial (0 a 180). NaN se o vértice
 * coincide com um dos pontos.
 */
export function anguloCostaBartani(talonavicular: Vec, tuberosidade: Vec, sesamoide: Vec): number {
  const a = sub(tuberosidade, talonavicular)
  const b = sub(sesamoide, talonavicular)
  if (!(norma(a) > 0) || !(norma(b) > 0)) return NAO_NUM
  return anguloEntre(a, b)
}

/**
 * Altura de um ponto (ex.: o mais baixo do navicular ou do cuboide) acima da linha do solo, com sinal: + = do lado de
 * `dorsal` (um ponto qualquer do dorso do pé, ex.: o tálus), − = abaixo do solo. px e mm. NaN se o solo é degenerado
 * ou `dorsal` está sobre ele.
 */
export function alturaAcimaDoSolo(p: Vec, soloA: Vec, soloB: Vec, dorsal: Vec, mmPx: number): PxMm {
  const s = dir(soloA, soloB)
  if (!s) return { px: NAO_NUM, mm: NAO_NUM }
  const lp = cruz(s, sub(p, soloA))
  const ld = cruz(s, sub(dorsal, soloA))
  if (ld === 0 || !Number.isFinite(ld)) return { px: NAO_NUM, mm: NAO_NUM }
  const px = Math.sign(ld) * lp
  return { px, mm: px * mmPx }
}
