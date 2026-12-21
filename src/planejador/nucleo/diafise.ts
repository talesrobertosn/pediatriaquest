/**
 * Diáfises (haste intramedular de fêmur e tíbia): funções puras de medida, definidas só pelos pontos marcados.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPorPx` em mm por px (deve ser > 0 e finito).
 * `refPositiva` é um vetor que o usuário informa (lateral no AP, anterior no perfil); o lado nunca é
 * inferido. Entrada degenerada (eixo de comprimento zero, escala inválida, largura zero) devolve NaN,
 * null ou resultado vazio, nunca lança.
 *
 * Especificação: coordenacao/ESPECIFICACOES/diafises-haste.md, seção 5.
 * Nenhum valor clínico é decisão aqui: ver REFERENCIAS_DIAFISE (todos "conferir com o Tales").
 */
import { larguraCanalPx } from './canalFemoral'
import { anguloEntreRetas, cruz, dist, norma, ponto, sub, type Vec } from './geometria'

/**
 * Valores de referência citados na especificação. NÃO são limites de decisão: o app só os mostra
 * ao lado da medida, com a fonte e o selo "conferir". `valor: null` = sem fonte confirmada.
 */
export const REFERENCIAS_DIAFISE = {
  desvioAngularFemurGraus: { valor: 5, faixa: null, fonte: 'Ricci et al. 2001, J Orthop Trauma 15(2):90-95 (desvio após haste: mais de 5 graus em qualquer plano); conferir', revisado: false },
  desvioAngularTibiaAPGraus: { valor: 5, faixa: null, fonte: 'Freedman e Johnson 1995, CORR 315:25–33 (desvio a partir de 5 graus após haste); conferir', revisado: false },
  desvioAngularTibiaPerfilGraus: { valor: 10, faixa: null, fonte: 'AO Surgery Reference, tibial shaft (menos de 10 graus de angulação anterior/posterior); conferir', revisado: false },
  encurtamentoTibiaMm: { valor: 10, faixa: null, fonte: 'Sarmiento, citado em Patel et al. 2022, Medicina 58:389, seção 1 (mais de 1 cm); conferir', revisado: false },
  encurtamentoFemurMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (Rockwood: conferir)', revisado: false },
  rotacaoGraus: { valor: 15, faixa: null, fonte: 'Jaarsma et al. 2004, J Orthop Trauma 18:403–409 (fêmur, diferença de 15 graus ou mais na TC comparativa); conferir', revisado: false },
  contatoCorticalPct: { valor: null, faixa: null, fonte: 'sem fonte confirmada para converter o contato aparente na AP em indicação de tratamento', revisado: false },
  folgaFresagemMm: { valor: null, faixa: [1, 1.5], fonte: 'Campbell 15ª ed., cap. 59, PDF p. 3402 e 3358 (diferença entre a última fresa e a haste); conferir', revisado: false },
  istmoMenosHasteMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (regra "haste = istmo menos X mm" na radiografia)', revisado: false },
  zonaSeguraTibiaLateralMm: { valor: 9.1, faixa: null, fonte: 'Tornetta et al. 1999, J Orthop Trauma 13:247–251 (9,1 +- 5 mm lateral à linha média do platô; largura média 22,9 mm); conferir', revisado: false },
  diferencaComprimentoHasteMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada', revisado: false },
  distanciaBloqueioTracoMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada', revisado: false },
} as const

const NAO_NUM = Number.NaN

function escalaOk(mmPorPx: number): boolean {
  return Number.isFinite(mmPorPx) && mmPorPx > 0
}

/** Vetor unitário de a para b, ou null se coincidem ou há valor não finito. */
function dirSegura(a: Vec, b: Vec): Vec | null {
  const v = sub(b, a)
  const n = norma(v)
  if (!(n > 0) || !Number.isFinite(n)) return null
  return { x: v.x / n, y: v.y / n }
}

/** Comprimento ao longo de uma poligonal (entrada -> ... -> alvo), em mm. NaN com menos de 2 pontos. */
export function comprimentoHasteMm(caminho: Vec[], mmPorPx: number): number {
  if (!escalaOk(mmPorPx) || caminho.length < 2) return NAO_NUM
  let s = 0
  for (let i = 1; i < caminho.length; i++) s += dist(caminho[i - 1], caminho[i])
  return s * mmPorPx
}

/** Tamanhos vizinhos numa lista de comprimentos ou diâmetros (qualquer ordem). Igual ao medido: abaixo = acima. */
export function tamanhosVizinhos(medido: number, lista: number[]): { abaixo?: number; acima?: number } {
  if (!Number.isFinite(medido)) return {}
  const v = lista.filter(Number.isFinite)
  const abaixo = v.filter((x) => x <= medido)
  const acima = v.filter((x) => x >= medido)
  const r: { abaixo?: number; acima?: number } = {}
  if (abaixo.length) r.abaixo = Math.max(...abaixo)
  if (acima.length) r.acima = Math.min(...acima)
  return r
}

/** Menor largura endosteal entre pares (usa `larguraCanalPx`). `indice` = -1 e mm NaN se não há par válido. */
export function diametroIstmoMm(pares: [Vec, Vec][], eixoA: Vec, eixoB: Vec, mmPorPx: number): { mm: number; indice: number } {
  const u = dirSegura(eixoA, eixoB)
  if (!u || !escalaOk(mmPorPx)) return { mm: NAO_NUM, indice: -1 }
  let melhor = Infinity
  let indice = -1
  pares.forEach(([a, b], i) => {
    const w = larguraCanalPx(a, b, u)
    if (Number.isFinite(w) && w > 0 && w < melhor) {
      melhor = w
      indice = i
    }
  })
  return indice < 0 ? { mm: NAO_NUM, indice: -1 } : { mm: melhor * mmPorPx, indice }
}

/** Folga da fresagem (mm): última fresa menos o diâmetro da haste. Negativo = haste maior que a fresa (alerta). */
export function folgaFresagemMm(diametroHasteMm: number, ultimaFresaMm: number): number {
  return ultimaFresaMm - diametroHasteMm
}

/**
 * Desvio angular entre os eixos dos fragmentos. `apice`: 'positivo' = ápice para o lado de `refPositiva`
 * (a componente de `refPositiva` perpendicular ao eixo proximal); 'nenhum' se não há desvio ou a referência
 * é paralela ao eixo. Graus NaN se algum eixo é degenerado.
 */
export function desvioAngular(
  proxA: Vec,
  proxB: Vec,
  distA: Vec,
  distB: Vec,
  refPositiva: Vec,
): { graus: number; apice: 'positivo' | 'negativo' | 'nenhum' } {
  const p = dirSegura(proxA, proxB)
  let d = dirSegura(distA, distB)
  if (!p || !d) return { graus: NAO_NUM, apice: 'nenhum' }
  if (ponto(p, d) < 0) d = { x: -d.x, y: -d.y }
  const graus = anguloEntreRetas(p, d)
  const rp = sub(refPositiva, { x: p.x * ponto(refPositiva, p), y: p.y * ponto(refPositiva, p) })
  const lado = ponto(d, rp) // distal inclinado para o lado de ref => ápice para o lado oposto
  if (!Number.isFinite(lado)) return { graus, apice: 'nenhum' }
  if (graus < 1e-9 || Math.abs(lado) < 1e-12) return { graus, apice: 'nenhum' }
  return { graus, apice: lado > 0 ? 'negativo' : 'positivo' }
}

/** Encurtamento (mm): contralateral - fraturado (positivo = mais curto). */
export function encurtamentoMm(comprimentoFraturadoMm: number, comprimentoContralateralMm: number): number {
  return comprimentoContralateralMm - comprimentoFraturadoMm
}

/** Translação e contato cortical em % da largura da diáfise; o contato nunca é negativo. NaN com largura inválida. */
export function translacaoPct(deslocamentoMm: number, larguraDiafiseMm: number): { translacao: number; contato: number } {
  if (!(larguraDiafiseMm > 0) || !Number.isFinite(larguraDiafiseMm) || !Number.isFinite(deslocamentoMm)) {
    return { translacao: NAO_NUM, contato: NAO_NUM }
  }
  const translacao = (Math.abs(deslocamentoMm) / larguraDiafiseMm) * 100
  return { translacao, contato: Math.max(0, 100 - translacao) }
}

/** Ponto de entrada femoral: distância perpendicular (mm) ao eixo do canal prolongado; + = lado de `refPositiva`. */
export function desvioEntradaFemurMm(entrada: Vec, eixoA: Vec, eixoB: Vec, mmPorPx: number, refPositiva: Vec): number {
  const u = dirSegura(eixoA, eixoB)
  if (!u || !escalaOk(mmPorPx)) return NAO_NUM
  const n = { x: -u.y, y: u.x }
  const s = ponto(n, refPositiva)
  if (!(Math.abs(s) > 0)) return NAO_NUM
  return Math.sign(s) * ponto(sub(entrada, eixoA), n) * mmPorPx + 0
}

/**
 * Ponto de entrada tibial no AP: % da largura do platô a partir da borda lateral e distância (mm) à linha
 * média do platô (positivo = lateral).
 */
export function entradaTibiaAP(
  entrada: Vec,
  bordaLateral: Vec,
  bordaMedial: Vec,
  mmPorPx: number,
): { pctDoLateral: number; mmLateralAMedia: number } {
  const u = dirSegura(bordaLateral, bordaMedial)
  if (!u || !escalaOk(mmPorPx)) return { pctDoLateral: NAO_NUM, mmLateralAMedia: NAO_NUM }
  const largura = dist(bordaLateral, bordaMedial)
  const t = ponto(sub(entrada, bordaLateral), u)
  return { pctDoLateral: (t / largura) * 100, mmLateralAMedia: (largura / 2 - t) * mmPorPx + 0 }
}

/** Distância (mm) do parafuso à reta do traço de fratura. */
export function distanciaAoTracoMm(parafuso: Vec, tracoA: Vec, tracoB: Vec, mmPorPx: number): number {
  const u = dirSegura(tracoA, tracoB)
  if (!u || !escalaOk(mmPorPx)) return NAO_NUM
  return Math.abs(cruz(u, sub(parafuso, tracoA))) * mmPorPx
}

/** Ângulo do traço com a perpendicular ao eixo (0 = transverso; para A2 x A3 do AO/OTA), em graus. */
export function anguloTracoComPerpendicular(tracoA: Vec, tracoB: Vec, eixoA: Vec, eixoB: Vec): number {
  const t = dirSegura(tracoA, tracoB)
  const e = dirSegura(eixoA, eixoB)
  if (!t || !e) return NAO_NUM
  return 90 - anguloEntreRetas(t, e)
}
