/**
 * Planalto tibial: funções puras de medida (sem interface), definidas só pelos pontos marcados.
 *
 * Convenções (as mesmas do rádio distal): pontos em px da imagem (y para baixo); `mmPx` em mm por px
 * (NaN quando não calibrado: o campo em mm sai NaN e o em px continua valendo). Ângulos em graus.
 * Eixo da tíbia `{ prox, dist }`: `prox` perto do joelho; `u` aponta para distal. Medial e lateral vêm
 * dos pontos marcados, nunca da orientação da imagem. Entrada degenerada devolve NaN ou null, nunca lança
 * (mesmo quando as funções reaproveitadas, `slopeTibial` e `mMPTA`, lançariam).
 *
 * Especificação: coordenacao/ESPECIFICACOES/planalto-tibial.md, seção 6.
 * Reaproveita `slopeTibial` (perfilJoelho.ts) e `mMPTA` (membro.ts) por meio de `slopeNoPlanalto` e `mpta`;
 * `degrauEGap`, `comprimentoAteCortical` e `compararContralateral` continuam em radioDistal.ts.
 * Nenhum valor clínico é limite de decisão: ver REFERENCIAS_PLANALTO (todos "conferir com o Tales").
 */
import { anguloEntre, anguloEntreRetas, cruz, dist, norma, ponto, sub, type Vec } from './geometria'
import type { MarcosMembro } from './membro'
import { mMPTA } from './membro'
import { slopeTibial } from './perfilJoelho'
import type { Eixo, PxMm } from './radioDistal'

export type { Eixo, PxMm } from './radioDistal'

/**
 * Valores de referência citados na especificação. NÃO são limites de decisão: o app só os mostra
 * ao lado da medida, com a fonte e o selo "conferir". `valor: null` = sem fonte confirmada.
 */
export const REFERENCIAS_PLANALTO = {
  slopeMedialGraus: { valor: 5.2, faixa: null, fonte: 'RW62 e SH (RICCI: 5,2 +- 2,3, planalto medial)', revisado: false },
  slopeLateralGraus: { valor: 7.5, faixa: null, fonte: 'RW62 e SH (RICCI: 7,5 +- 3,0, planalto lateral)', revisado: false },
  slopeNetterGraus: { valor: null, faixa: [7, 10], fonte: 'NT (inclinação posterior 7 a 10)', revisado: false },
  mptaGraus: { valor: 87, faixa: [85, 90], fonte: 'PALEY; CB15 (MPTA)', revisado: false },
  valgoFisiologicoGraus: { valor: null, faixa: [5, 7], fonte: 'RW62 (joelho com 5 a 7 de valgo)', revisado: false },
  afundamentoConsensoMm: { valor: 10, faixa: null, fonte: 'RW62 (mais de 10 mm não aceitável, por consenso)', revisado: false },
  afundamentoToleradoMm: { valor: 5, faixa: null, fonte: 'RW62 (BLOKKER e BAREI: menos de 5 mm)', revisado: false },
  degrauArticularMm: { valor: 2, faixa: null, fonte: 'RW62 (HARISH: incongruência acima de 2 mm)', revisado: false },
  alargamentoMm: { valor: 5, faixa: null, fonte: 'RW62 (HONKONEN, HARISH, KIM: 5 mm)', revisado: false },
  fracaoAfundadaSuperficie: { valor: 0.5, faixa: null, fonte: 'RW62 (depressão de mais da metade da superfície lateral; a fonte fala em área)', revisado: false },
  desnivelNormalMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (a fonte só descreve o lateral um pouco mais alto que o medial)', revisado: false },
  reflexaoCapsularMm: { valor: 14, faixa: null, fonte: 'RW62 (pinos a 14 mm ou mais abaixo da articulação)', revisado: false },
  posteromedialAlturaMm: { valor: 45, faixa: null, fonte: 'RW62 (cerca de 45 mm de altura)', revisado: false },
  posteromedialAnguloSagitalGraus: { valor: null, faixa: [73, 80], fonte: 'RW62 (ângulo sagital de 73 a 80; construção não confirmada)', revisado: false },
  distanciaSubcondralParafusoMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (RW62 só diz paralelos e próximos à superfície)', revisado: false },
  paralelismoParafusoGraus: { valor: null, faixa: null, fonte: 'sem fonte confirmada (RW62: paralelos à interlinha)', revisado: false },
  larguraPadraoEscalaMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (módulos atuais usam 77 e 75 mm)', revisado: false },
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

/** Unitário do eixo (proximal para distal) ou null. */
function direcaoDoEixo(eixo: Eixo): Vec | null {
  return direcao(eixo.prox, eixo.dist)
}

/**
 * Distância com sinal de `p` à reta a->b, em px; positiva para o lado DISTAL do eixo (n·u > 0).
 * NaN se a reta ou o eixo são degenerados, ou se a reta é paralela ao eixo (lado indefinido).
 */
export function abaixoDaLinha(eixo: Eixo, a: Vec, b: Vec, p: Vec): number {
  const u = direcaoDoEixo(eixo)
  const t = direcao(a, b)
  if (!u || !t) return NAO_NUM
  let n: Vec = { x: -t.y, y: t.x }
  const lado = ponto(n, u)
  if (Math.abs(lado) < 1e-12) return NAO_NUM
  if (lado < 0) n = { x: -n.x, y: -n.y }
  return ponto(sub(p, a), n)
}

/** Afundamento: perpendicular à linha do planalto íntegro, positivo = abaixo da linha (afundado). */
export function afundamento(eixo: Eixo, refA: Vec, refB: Vec, afundado: Vec, mmPx: number): PxMm {
  return emPxMm(abaixoDaLinha(eixo, refA, refB, afundado), mmPx)
}

/** Fração (0 a 1 ou mais) da largura do planalto lateral ocupada pela zona afundada, ao longo da linha do planalto. */
export function fracaoAfundada(latA: Vec, latB: Vec, zonaA: Vec, zonaB: Vec): number {
  const t = direcao(latA, latB)
  if (!t) return NAO_NUM
  return Math.abs(ponto(sub(zonaB, zonaA), t)) / dist(latA, latB)
}

/** Alargamento lateral: borda lateral da tíbia além da do fêmur, ao longo da interlinha (positivo = tíbia além). */
export function alargamentoLateral(
  planaltoMedial: Vec,
  planaltoLateral: Vec,
  bordaTibiaLat: Vec,
  bordaFemurLat: Vec,
  mmPx: number,
): PxMm {
  const t = direcao(planaltoMedial, planaltoLateral)
  if (!t) return emPxMm(NAO_NUM, mmPx)
  return emPxMm(ponto(sub(bordaTibiaLat, bordaFemurLat), t), mmPx)
}

/** Alargamento total: largura do planalto tibial menos largura condilar femoral. */
export function alargamentoTotal(tibMed: Vec, tibLat: Vec, femMed: Vec, femLat: Vec, mmPx: number): PxMm {
  return emPxMm(dist(tibMed, tibLat) - dist(femMed, femLat), mmPx)
}

/** Inclinação do fragmento afundado em relação ao planalto íntegro (graus, 0 a 90). */
export function inclinacaoFragmento(refA: Vec, refB: Vec, fragA: Vec, fragB: Vec): number {
  const r = sub(refB, refA)
  const f = sub(fragB, fragA)
  if (!(norma(r) > 0) || !(norma(f) > 0)) return NAO_NUM
  return anguloEntreRetas(r, f)
}

/** Desnível entre os planaltos, ao longo do eixo: positivo = lateral mais proximal (mais alto) que o medial. */
export function desnivelPlanaltos(eixo: Eixo, subcondralMedial: Vec, subcondralLateral: Vec, mmPx: number): PxMm {
  const u = direcaoDoEixo(eixo)
  if (!u) return emPxMm(NAO_NUM, mmPx)
  return emPxMm(ponto(sub(subcondralMedial, subcondralLateral), u), mmPx)
}

/**
 * MPTA: ângulo medial entre o eixo da tíbia (apontando distal) e a linha articular (lateral para medial),
 * em graus (0 a 180). Reaproveita `mMPTA` de membro.ts. NaN se o eixo ou a linha articular são degenerados.
 */
export function mpta(eixo: Eixo, planaltoMedial: Vec, planaltoLateral: Vec): number {
  if (!direcaoDoEixo(eixo) || !direcao(planaltoLateral, planaltoMedial)) return NAO_NUM
  const marcos = {
    joelhoTibia: eixo.prox,
    tornozelo: eixo.dist,
    planaltoMedial,
    planaltoLateral,
  } as unknown as MarcosMembro
  return mMPTA(marcos)
}

/**
 * Slope tibial no perfil, com o eixo no formato `Eixo`. Reaproveita `slopeTibial` de perfilJoelho.ts, que
 * lança com eixo nulo: aqui devolve NaN. Positivo = posterior mais distal (slope posterior).
 */
export function slopeNoPlanalto(eixo: Eixo, planaltoA: Vec, planaltoP: Vec): number {
  if (!direcaoDoEixo(eixo)) return NAO_NUM
  if (!direcao(planaltoA, planaltoP)) return NAO_NUM // planalto sem comprimento (ou NaN)
  return slopeTibial({ planaltoA, planaltoP, eixoProx: eixo.prox, eixoDist: eixo.dist })
}

/** Ângulo femorotibial anatômico no AP (graus): positivo = valgo, negativo = varo. NaN se algum eixo ou a interlinha é degenerado. */
export function anguloFemorotibial(femur: Eixo, tibia: Eixo, planaltoMedial: Vec, planaltoLateral: Vec): number {
  const df = direcaoDoEixo(femur)
  const dt = direcaoDoEixo(tibia)
  const L = direcao(planaltoMedial, planaltoLateral)
  if (!df || !dt || !L) return NAO_NUM
  const angulo = anguloEntre(df, dt)
  const sinal = ponto(dt, L) - ponto(df, L)
  return sinal > 0 ? angulo : sinal < 0 ? -angulo : 0
}

/**
 * Fragmento posteromedial no perfil: altura (ao longo do eixo, da superfície à ponta do traço) e ângulo sagital
 * (traço contra a linha do planalto, 0 a 90). A construção do ângulo é operacional (spec, seção 10).
 */
export function fragmentoPosteromedial(
  eixoPerfil: Eixo,
  planaltoA: Vec,
  planaltoP: Vec,
  tracoArticular: Vec,
  tracoPonta: Vec,
  mmPx: number,
): { alturaMm: number; alturaPx: number; anguloSagital: number } {
  const u = direcaoDoEixo(eixoPerfil)
  const traco = sub(tracoPonta, tracoArticular)
  const plan = sub(planaltoP, planaltoA)
  const alturaPx = u ? ponto(traco, u) : NAO_NUM
  const anguloSagital = norma(traco) > 0 && norma(plan) > 0 ? anguloEntreRetas(plan, traco) : NAO_NUM
  return { alturaMm: alturaPx * mmPx, alturaPx, anguloSagital }
}

/**
 * Distância do parafuso subcondral (entrada->ponta) à linha subcondral. Se os dois extremos ficam em lados
 * opostos da linha, o parafuso cruza: px = 0, mm = 0 (ou NaN sem escala) e `cruza` = true.
 */
export function distanciaSubcondral(
  subA: Vec,
  subB: Vec,
  entrada: Vec,
  ponta: Vec,
  mmPx: number,
): { px: number; mm: number; cruza: boolean } {
  const t = direcao(subA, subB)
  if (!t) return { px: NAO_NUM, mm: NAO_NUM, cruza: false }
  const dEntrada = cruz(t, sub(entrada, subA))
  const dPonta = cruz(t, sub(ponta, subA))
  if (dEntrada * dPonta < 0) return { px: 0, mm: 0 * mmPx, cruza: true }
  const px = Math.min(Math.abs(dEntrada), Math.abs(dPonta))
  return { px, mm: px * mmPx, cruza: false }
}

/** Ângulo agudo (0 a 90) entre o parafuso e a interlinha. */
export function anguloComInterlinha(planaltoMedial: Vec, planaltoLateral: Vec, entrada: Vec, ponta: Vec): number {
  const p = sub(planaltoLateral, planaltoMedial)
  const s = sub(ponta, entrada)
  if (!(norma(p) > 0) || !(norma(s) > 0)) return NAO_NUM
  return anguloEntreRetas(p, s)
}

/** Colunas de LUO fraturadas (true = traço cortical, null = não sei, a partir da TC). */
export function contarColunasLuo(c: {
  lateral: boolean | null
  medial: boolean | null
  posterior: boolean | null
}): { colunas: number; desconhecidos: number } {
  const itens = [c.lateral, c.medial, c.posterior]
  return { colunas: itens.filter((x) => x === true).length, desconhecidos: itens.filter((x) => x === null).length }
}

/**
 * Tipos de SCHATZKER compatíveis com as respostas (um só quando tudo foi respondido). Nunca grava sozinho.
 * Lateral sem cunha e sem afundamento, ou planalto não informado: ver abaixo. Lista vazia = respostas
 * incoerentes com fratura lateral (pedir revisão).
 * Planalto null devolve os seis tipos (nada excluído).
 */
export function sugerirSchatzker(r: {
  planalto: 'lateral' | 'medial' | 'ambos' | null
  cunha: boolean | null
  afundamento: boolean | null
  blocoPresoDiafise: boolean | null
}): string[] {
  if (r.planalto === null) return ['I', 'II', 'III', 'IV', 'V', 'VI']
  if (r.planalto === 'medial') return ['IV']
  if (r.planalto === 'ambos') {
    if (r.blocoPresoDiafise === true) return ['V']
    if (r.blocoPresoDiafise === false) return ['VI']
    return ['V', 'VI']
  }
  const { cunha, afundamento: af } = r
  if (cunha === true) return af === true ? ['II'] : af === false ? ['I'] : ['I', 'II']
  if (cunha === false) return af === true ? ['III'] : af === false ? [] : ['III']
  return af === true ? ['II', 'III'] : af === false ? ['I'] : ['I', 'II', 'III']
}

/**
 * Projeta o fundo na paralela à interlinha que passa pelo nível íntegro.
 * O côndilo femoral identifica o lado proximal, inclusive em imagem girada.
 * A referência pela largura total é uma aproximação se o rebordo se deslocou.
 */
export function projecaoPlanalto(medial: Vec, lateral: Vec, nivel: Vec, fundo: Vec, femur: Vec, mmPx: number) {
  const t = direcao(medial, lateral)
  if (!t) return null
  const alongado = ponto(sub(fundo, nivel), t)
  const alvo = { x: nivel.x + alongado * t.x, y: nivel.y + alongado * t.y }
  const altura = abaixoDaLinha({ prox: femur, dist: nivel }, nivel, { x: nivel.x + t.x, y: nivel.y + t.y }, fundo)
  if (!Number.isFinite(altura)) return null
  return { alvo, px: altura, mm: mmPx > 0 && Number.isFinite(mmPx) ? altura * mmPx : NAO_NUM }
}

/**
 * Alargamento como aparece na tela e no laudo (AB-11): é uma distância de largura, zero ou positiva. A diferença
 * negativa (a borda da tíbia não passa a do fêmur) sai como 0 com a nota "sem alargamento", nunca como "−2,4 mm".
 */
export function alargamentoExibido(mm: number): { mm: number; sem: boolean; nota?: string } {
  if (!Number.isFinite(mm)) return { mm: NAO_NUM, sem: false }
  return mm <= 0 ? { mm: 0, sem: true, nota: 'sem alargamento: a borda da tíbia não passa a do fêmur' } : { mm, sem: false, nota: '+ = a tíbia além do fêmur' }
}

/** O que é a "jangada" nos painéis do planalto (AB-11). */
export const DEFINICAO_JANGADA = 'Jangada: a fileira de parafusos logo abaixo da superfície articular (subcondrais) que sustenta o fragmento elevado. C1 é o parafuso mais proximal da cabeça da placa; o número é a menor distância dele à linha das bordas do planalto, na projeção.'
