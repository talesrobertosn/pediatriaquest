/**
 * Coluna: ângulo de COBB, equilíbrio coronal e sagital, parâmetros espinopélvicos, deslizamento e critérios:
 * funções puras de medida (sem interface). Não planeja implante de coluna.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN quando não calibrado: o campo em mm
 * sai NaN e o em px continua valendo). Ângulos em graus. Cada platô é orientado da esquerda para a direita da
 * imagem (x crescente; vertical: de baixo para cima). A vertical da imagem é a gravidade (radiografia em pé, sem
 * rotação): SVA, PT, SS, T1SPI e o equilíbrio coronal dependem dela; COBB, PI, TPA, porcentagem de deslizamento e
 * ângulo de escorregamento não. Lado do paciente nunca é inferido: a convexidade sai como lado da imagem. Entrada
 * degenerada devolve NaN ou null, nunca lança.
 *
 * Reaproveita `PxMm` (radioDistal.ts) e o formato `ReferenciaDeformidade` (deformidade.ts). As classificações
 * (MEYERDING, LENKE, SCHWAB, RISSER) só sugerem ou listam o compatível: o usuário confirma.
 *
 * Especificação: coordenacao/ESPECIFICACOES/coluna.md, seção 5.
 * Nenhum valor de referência é limite de decisão: ver REFERENCIAS_COLUNA (todos "conferir com o Tales").
 */
import { anguloEntre, anguloEntreRetas, graus, intersecao, medio, norma, ponto, sub, type Vec } from './geometria'
import type { ReferenciaDeformidade } from './deformidade'
import type { PxMm } from './radioDistal'

/** Platô vertebral: dois pontos nas bordas. */
export interface Plato {
  a: Vec
  b: Vec
}

/** Platô sacral: canto posterossuperior e anterossuperior de S1. */
export interface PlatoSacral {
  posteroSup: Vec
  anteroSup: Vec
}

const NAO_NUM = Number.NaN

// ------------------------------------------------------------------ auxiliares seguros (geometria.ts lança)

function finito(...vs: Vec[]): boolean {
  return vs.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
}

function emPxMm(px: number, mmPx: number): PxMm {
  return { px, mm: px * mmPx }
}

/** Direção do platô orientada da esquerda para a direita (vertical: de baixo para cima); null se degenerado. */
function direcaoPlato(p: Plato): Vec | null {
  if (!finito(p.a, p.b)) return null
  let d = sub(p.b, p.a)
  if (!(norma(d) > 0)) return null
  if (d.x < 0 || (d.x === 0 && d.y > 0)) d = { x: -d.x, y: -d.y }
  return d
}

/** Distância com sinal de p à reta a→b; NaN se degenerada. */
function distanciaSinalSegura(p: Vec, a: Vec, b: Vec): number {
  if (!finito(p, a, b)) return NAO_NUM
  const d = sub(b, a)
  const n = norma(d)
  if (!(n > 0)) return NAO_NUM
  return (d.x * (p.y - a.y) - d.y * (p.x - a.x)) / n
}

/** Interseção das retas dos dois platôs e centro dos quatro pontos; null se paralelos ou degenerados. */
function cruzamento(sup: Plato, inf: Plato): { X: Vec; C: Vec } | null {
  const d1 = direcaoPlato(sup)
  const d2 = direcaoPlato(inf)
  if (!d1 || !d2) return null
  if (anguloEntre(d1, d2) < 1e-9) return null
  const X = intersecao(sup.a, d1, inf.a, d2)
  if (!X) return null
  const C = {
    x: (sup.a.x + sup.b.x + inf.a.x + inf.b.x) / 4,
    y: (sup.a.y + sup.b.y + inf.a.y + inf.b.y) / 4,
  }
  return { X, C }
}

// ------------------------------------------------------------------ referências (conferir com o Tales)

/**
 * Valores citados na especificação. NÃO são limites de decisão: o app só os mostra ao lado da medida, com a fonte
 * e o selo "conferir". Quando as fontes divergem, `valor` fica null e cada fonte aparece em `faixas`;
 * `valor: null` sem `faixas` = sem fonte confirmada. Siglas: CB40, CB41, CB42, CB46, CB47 (Campbell 15), TC9 e
 * TC11 (Tachdjian 6) e os artigos citados na especificação.
 */
export const REFERENCIAS_COLUNA = {
  escolioseCobbMinimoGraus: { valor: 10, faixa: null, fonte: 'Tachdjian, 6ª ed., p. 132 (curva coronal acima de 10°, conferir)', revisado: false },
  progressaoCobbGraus: { valor: 5, faixa: null, fonte: 'CB40; TC9 (aumento de 5 ou mais, de preferência confirmado em mais de uma consulta)', revisado: false },
  erroMedidaCobbGraus: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: null, faixa: [5, 7], fonte: 'CB40' },
      { valor: 7.2, faixa: null, fonte: 'TC9 p. 144 (média entre observadores; 6,3 com terminais pré-escolhidas; 10 para 95% de certeza)' },
    ],
    fonte: 'CB40; TC9 p. 144; MORRISSY 1990 (valores do original não lidos)',
    revisado: false,
  },
  equilibrioCoronalCriancaMm: { valor: 20, faixa: null, fonte: 'TC9 p. 145 (acima de 2 cm indica descompensação)', revisado: false },
  equilibrioCoronalAdultoMm: { valor: 40, faixa: null, fonte: 'CB47 (desalinhamento coronal acima de 4 cm piora a qualidade de vida)', revisado: false },
  cifoseToracicaGraus: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: null, faixa: [20, 45], fonte: 'TC9 p. 145' },
      { valor: null, faixa: [30, 40], fonte: 'CB40 p. 1544 (adolescentes)' },
    ],
    fonte: 'TC9 p. 145; CB40 p. 1544 (divergem)',
    revisado: false,
  },
  cifoseT1T5AdultoGraus: { valor: 14, faixa: null, fonte: 'CB40 p. 1544 (14 +- 8)', revisado: false },
  lordoseMenosCifoseGraus: { valor: null, faixa: [20, 30], fonte: 'CB40 p. 1544; TC9 p. 145 (a lordose deve superar a cifose em 20 a 30)', revisado: false },
  lenkeCifoseHipoAbaixoGraus: { valor: 10, faixa: null, fonte: 'CB40 p. 1546 e 1547 (modificador sagital); níveis de medida na fonte original (T5 a T12) sem fonte confirmada', revisado: false },
  lenkeCifoseHiperAcimaGraus: { valor: 40, faixa: null, fonte: 'CB40 p. 1546 e 1547 (modificador sagital); níveis de medida na fonte original (T5 a T12) sem fonte confirmada', revisado: false },
  scheuermannCifoseAcimaGraus: { valor: 50, faixa: null, fonte: 'CB41 (critério atribuído a SORENSEN)', revisado: false },
  scheuermannAcunhamentoGraus: { valor: 5, faixa: null, fonte: 'CB41 (acima de 5 em três vértebras adjacentes no ápice)', revisado: false },
  cifoseSegmentarCervicalGraus: { valor: 11, faixa: null, fonte: 'RW48, pelo resumo campbell15-imagem-coluna (acima de 11 sugere lesão ligamentar)', revisado: false },
  desvioApicalMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada no acervo', revisado: false },
  svaNormalMenorQueMm: { valor: 40, faixa: null, fonte: 'CB47, Tab. 47.1 e 47.2 (menos de 4 cm)', revisado: false },
  svaAcentuadoAcimaMm: { valor: 95, faixa: null, fonte: 'CB47, Tab. 47.1 e 47.2 (acima de 9,5 cm; de 4 a 9,5 moderado)', revisado: false },
  svaMetaSchwabMm: { valor: 50, faixa: null, fonte: 'CB47; SCHWAB 2012 (meta abaixo de 50 mm)', revisado: false },
  incidenciaPelvicaGraus: { valor: 52, faixa: null, fonte: 'CB47 (52 +- 10 no adulto)', revisado: false },
  versaoPelvicaNormalAbaixoGraus: { valor: 20, faixa: null, fonte: 'CB47 (abaixo de 20 normal; 20 a 30 moderada)', revisado: false },
  versaoPelvicaAcentuadaAcimaGraus: { valor: 30, faixa: null, fonte: 'CB47 (acima de 30 acentuada)', revisado: false },
  inclinacaoSacralGraus: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: 30, faixa: null, fonte: 'CB42 (normal abaixo de 30, no contexto da listese)' },
      { valor: 35, faixa: null, fonte: 'CB40 p. 1544 (abaixo de 35 com PI baixa: lordose plana e curta)' },
      { valor: 45, faixa: null, fonte: 'CB40 p. 1544 (acima de 45 com PI alta: lordose longa e curva)' },
    ],
    fonte: 'CB42; CB40 p. 1544 (conflito aparente, a conferir)',
    revisado: false,
  },
  piMenosLlNormalAteGraus: { valor: 10, faixa: null, fonte: 'CB47 (até 10 normal; 10 a 20 moderada)', revisado: false },
  piMenosLlAcentuadaAcimaGraus: { valor: 20, faixa: null, fonte: 'CB47 (acima de 20 acentuada)', revisado: false },
  piMenosLlMetaSchwabGraus: { valor: 9, faixa: null, fonte: 'CB47; SCHWAB 2012 (meta abaixo de 9)', revisado: false },
  t1spiMetaSchwabGraus: { valor: 0, faixa: null, fonte: 'CB47 (meta de SCHWAB com T1SPI abaixo de 0)', revisado: false },
  tpaNormalGraus: { valor: null, faixa: null, fonte: 'sem fonte confirmada no acervo', revisado: false },
  meyerdingLimitesPorcento: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: 25, faixa: null, fonte: 'CB42 (I até 25%; II 25 a 50%; III 50 a 75%; IV acima de 75%; V espondiloptose)' },
      { valor: 25, faixa: [0, 25], fonte: 'CB46, Tab. 46.7 (0 a 25 e 26 a 50): limite inclusivo a confirmar' },
    ],
    fonte: 'CB42; CB46; TC11 (baixo grau abaixo de 50%, alto grau 50% ou mais)',
    revisado: false,
  },
  anguloEscorregamentoGraus: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: 20, faixa: null, fonte: 'TC11 p. 285 (acima de 20: cifose lombossacra do alto grau)' },
      { valor: 30, faixa: null, fonte: 'CB46 p. 1828 (acima de 30, valor preditivo de progressão)' },
      { valor: 45, faixa: null, fonte: 'CB42 p. 1675 (acima de 45: maior risco de cauda equina após fusão in situ)' },
      { valor: 55, faixa: null, fonte: 'CB42 p. 1670; BOXALL 1979 (acima de 55 correlacionado com progressão)' },
    ],
    fonte: 'TC11; CB46; CB42 (cortes diferentes por fonte; TC11 p. 279 não achou valor preditivo no ângulo inicial)',
    revisado: false,
  },
  instabilidadeTranslacaoMm: { valor: 4, faixa: null, fonte: 'CB46 p. 1816 (translação de 4 mm ou mais em flexão e extensão)', revisado: false },
  instabilidadeRotacaoGraus: { valor: null, faixa: [10, 15], fonte: 'CB46 p. 1816 (rotação acima de 10 a 15)', revisado: false },
} as const satisfies Record<string, ReferenciaDeformidade>

// ------------------------------------------------------------------ COBB

/** Inclinação do platô contra a horizontal (graus, -90 a 90): positivo = borda direita da imagem mais alta. */
export function inclinacaoPlato(p: Plato): number {
  const d = direcaoPlato(p)
  if (!d) return NAO_NUM
  return graus(Math.atan2(-d.y, d.x))
}

/** Ângulo de COBB (0 a 180) entre o platô superior da terminal superior e o inferior da terminal inferior. */
export function anguloCobb(sup: Plato, inf: Plato): number {
  const d1 = direcaoPlato(sup)
  const d2 = direcaoPlato(inf)
  if (!d1 || !d2) return NAO_NUM
  return anguloEntre(d1, d2)
}

/** Lado da imagem em que fica a convexidade (oposto à interseção das retas); null se paralelos ou degenerados. */
export function ladoConvexoNaImagem(sup: Plato, inf: Plato): 'direita' | 'esquerda' | null {
  const k = cruzamento(sup, inf)
  if (!k) return null
  return k.X.x < k.C.x ? 'direita' : 'esquerda'
}

/**
 * COBB sagital com sinal: interseção à frente do centro dos quatro pontos (no sentido de `anterior`) = cifose (+);
 * atrás = lordose (-); retas paralelas = 0. NaN se algum platô é degenerado ou `anterior` é nulo.
 */
export function cobbSagital(sup: Plato, inf: Plato, anterior: Vec): number {
  const cobb = anguloCobb(sup, inf)
  if (!Number.isFinite(cobb) || !finito(anterior) || !(norma(anterior) > 0)) return NAO_NUM
  const k = cruzamento(sup, inf)
  if (!k) return 0
  return ponto(sub(k.X, k.C), anterior) >= 0 ? cobb : -cobb
}

/**
 * Sugere as vértebras terminais (índices em `inclSup` e `inclInf`, de cima para baixo): o par i <= j com o maior
 * |inclSup[i] - inclInf[j]|; empate fica com o par mais curto. Só sugere. null se vazio, de tamanhos diferentes
 * ou com valor não finito.
 */
export function sugerirTerminais(
  inclSup: number[],
  inclInf: number[],
): { sup: number; inf: number; cobb: number } | null {
  const n = inclSup.length
  if (n < 1 || inclInf.length !== n) return null
  if (![...inclSup, ...inclInf].every(Number.isFinite)) return null
  let melhor: { sup: number; inf: number; cobb: number } | null = null
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      const c = Math.abs(inclSup[i] - inclInf[j])
      if (melhor === null || c > melhor.cobb + 1e-12 || (Math.abs(c - melhor.cobb) <= 1e-12 && j - i < melhor.inf - melhor.sup)) {
        melhor = { sup: i, inf: j, cobb: c }
      }
    }
  }
  return melhor
}

// ------------------------------------------------------------------ apical e equilíbrio

/** Vértebra apical: a de centro mais distante da reta de referência (empate: a mais alta). null se vazio ou referência degenerada. */
export function vertebraApical(
  centros: Vec[],
  refA: Vec,
  refB: Vec,
  mmPx: number,
): { indice: number; desvio: PxMm } | null {
  if (centros.length === 0) return null
  let indice = -1
  let maior = -1
  for (let i = 0; i < centros.length; i++) {
    const d = Math.abs(distanciaSinalSegura(centros[i], refA, refB))
    if (!Number.isFinite(d)) return null
    if (d > maior + 1e-12) {
      maior = d
      indice = i
    }
  }
  return { indice, desvio: emPxMm(maior, mmPx) }
}

/** Equilíbrio coronal: desvio horizontal de C7 em relação ao centro do sacro e o lado da imagem (lado null se não finito). */
export function equilibrioCoronal(
  c7: Vec,
  sacroCentro: Vec,
  mmPx: number,
): { desvio: PxMm; lado: 'direita' | 'esquerda' | 'centro' | null } {
  if (!finito(c7, sacroCentro)) return { desvio: emPxMm(NAO_NUM, mmPx), lado: null }
  const dx = c7.x - sacroCentro.x
  const lado = Math.abs(dx) < 1e-9 ? 'centro' : dx > 0 ? 'direita' : 'esquerda'
  return { desvio: emPxMm(Math.abs(dx), mmPx), lado }
}

// ------------------------------------------------------------------ sagital e pelve

/** Sinal do sentido anterior no perfil (+1 se o canto anterior está à direita), 0 se o platô é vertical ou degenerado. */
function sinalAnterior(s1: PlatoSacral): number {
  if (!finito(s1.posteroSup, s1.anteroSup)) return 0
  return Math.sign(s1.anteroSup.x - s1.posteroSup.x)
}

/** SVA: distância horizontal do centro de C7 ao canto posterossuperior de S1; positivo = à frente. */
export function sva(c7: Vec, s1: PlatoSacral, mmPx: number): PxMm {
  const sinal = sinalAnterior(s1)
  if (sinal === 0 || !finito(c7)) return emPxMm(NAO_NUM, mmPx)
  return emPxMm((c7.x - s1.posteroSup.x) * sinal, mmPx)
}

/** Geometria pélvica comum: ponto médio do platô (M), ponto médio das cabeças (H), vetor do platô e sentido anterior. */
function geometriaPelvica(s1: PlatoSacral, cabeca1: Vec, cabeca2: Vec): { M: Vec; H: Vec; e: Vec; sinal: number } | null {
  if (!finito(s1.posteroSup, s1.anteroSup, cabeca1, cabeca2)) return null
  const e = sub(s1.anteroSup, s1.posteroSup)
  const sinal = sinalAnterior(s1)
  if (!(norma(e) > 0) || sinal === 0) return null
  return { M: medio(s1.posteroSup, s1.anteroSup), H: medio(cabeca1, cabeca2), e, sinal }
}

/**
 * Parâmetros pélvicos: incidência (PI), versão (PT, positivo = retroversão), inclinação sacral (SS) e `residuo` =
 * PI - PT - SS (conferência da marcação; zero quando H está à frente da perpendicular ao platô). H e M são o ponto
 * médio das cabeças e do platô. Tudo NaN se o platô é degenerado ou vertical.
 */
export function parametrosPelvicos(
  s1: PlatoSacral,
  cabeca1: Vec,
  cabeca2: Vec,
): { PI: number; PT: number; SS: number; residuo: number; H: Vec; M: Vec } {
  const g = geometriaPelvica(s1, cabeca1, cabeca2)
  if (!g) {
    return { PI: NAO_NUM, PT: NAO_NUM, SS: NAO_NUM, residuo: NAO_NUM, H: { x: NAO_NUM, y: NAO_NUM }, M: { x: NAO_NUM, y: NAO_NUM } }
  }
  const { M, H, e, sinal } = g
  const SS = anguloEntreRetas(e, { x: 1, y: 0 })
  const v = sub(M, H)
  const PT = graus(Math.atan2(-sinal * v.x, -v.y))
  const hm = sub(H, M)
  // normal ao platô orientada para o lado de H: PI (0 a 90) não depende da rotação da imagem nem da vertical
  let n: Vec = { x: -e.y, y: e.x }
  if (ponto(n, hm) < 0) n = { x: -n.x, y: -n.y }
  const PI = norma(hm) > 0 ? anguloEntre(n, hm) : NAO_NUM
  return { PI, PT, SS, residuo: PI - PT - SS, H, M }
}

/** Leva um ângulo em graus para (-180, 180]. */
function enrolar180(a: number): number {
  if (!Number.isFinite(a)) return a
  const r = ((((a + 180) % 360) + 360) % 360) - 180
  return r === -180 ? 180 : r
}

/** T1SPI (positivo = T1 à frente de H) e TPA (ângulo pélvico de T1); TPA = T1SPI + PT. Nenhum depende de calibração. */
export function t1spiETpa(t1: Vec, s1: PlatoSacral, cabeca1: Vec, cabeca2: Vec): { T1SPI: number; TPA: number } {
  const g = geometriaPelvica(s1, cabeca1, cabeca2)
  if (!g || !finito(t1)) return { T1SPI: NAO_NUM, TPA: NAO_NUM }
  const { M, H, sinal } = g
  const T1SPI = graus(Math.atan2(sinal * (t1.x - H.x), -(t1.y - H.y)))
  // TPA = T1SPI + PT, com sinal (T1 atrás de H e PT pequeno dão TPA negativo)
  const v = sub(M, H)
  const PT = graus(Math.atan2(-sinal * v.x, -v.y))
  const a = sub(t1, H)
  const TPA = norma(a) > 0 && norma(v) > 0 ? enrolar180(T1SPI + PT) : NAO_NUM
  return { T1SPI, TPA }
}

/** Desarmonia lombopélvica: PI menos o módulo da lordose. */
export function piMenosLl(PI: number, LL: number): number {
  return PI - Math.abs(LL)
}

// ------------------------------------------------------------------ espondilolistese

/**
 * Porcentagem de deslizamento de L5 sobre S1 (ao longo do platô, a partir do canto posterossuperior) e o grau de
 * MEYERDING sugerido: 0 se até 0% (retrolistese aparece como número negativo), I até 25, II até 50, III até 75, IV
 * até 100, V acima (limites inclusivos, a confirmar). O usuário confirma. Grau null se a entrada é degenerada.
 */
export function deslizamento(
  s1: PlatoSacral,
  l5PosteroInf: Vec,
): { porcentagem: number; grauMeyerding: 0 | 1 | 2 | 3 | 4 | 5 | null } {
  if (!finito(s1.posteroSup, s1.anteroSup, l5PosteroInf)) return { porcentagem: NAO_NUM, grauMeyerding: null }
  const e = sub(s1.anteroSup, s1.posteroSup)
  const comp = norma(e)
  if (!(comp > 0)) return { porcentagem: NAO_NUM, grauMeyerding: null }
  const porcentagem = (100 * ponto(sub(l5PosteroInf, s1.posteroSup), e)) / (comp * comp)
  const eps = 1e-9
  const grauMeyerding =
    porcentagem <= eps ? 0 : porcentagem <= 25 + eps ? 1 : porcentagem <= 50 + eps ? 2 : porcentagem <= 75 + eps ? 3 : porcentagem <= 100 + eps ? 4 : 5
  return { porcentagem, grauMeyerding }
}

/**
 * Ângulo de escorregamento: platô de L5 (borda superior ou inferior, quem marca diz) contra a perpendicular à
 * face posterior do sacro; positivo = cifose lombossacra, negativo = lordótico. NaN se alguma linha é degenerada.
 */
export function anguloEscorregamento(l5: { post: Vec; ant: Vec }, sacroPostSup: Vec, sacroPostInf: Vec): number {
  if (!finito(l5.post, l5.ant, sacroPostSup, sacroPostInf)) return NAO_NUM
  const s = sub(sacroPostInf, sacroPostSup)
  const ns = norma(s)
  const d = sub(l5.ant, l5.post)
  if (!(ns > 0) || !(norma(d) > 0)) return NAO_NUM
  const sh = { x: s.x / ns, y: s.y / ns }
  let p: Vec = { x: -sh.y, y: sh.x }
  if (ponto(d, p) < 0) p = { x: -p.x, y: -p.y }
  return graus(Math.atan2(ponto(d, sh), ponto(d, p)))
}

// ------------------------------------------------------------------ rotação, critérios e classes

/** Posição do pedículo convexo entre a borda convexa e a côncava: 0 = junto à borda convexa, 1 = linha média, acima de 1 = além. Com sinal; NaN se a largura é zero. */
export function posicaoPediculo(bordaConvexa: Vec, bordaConcava: Vec, pediculoConvexo: Vec): number {
  if (!finito(bordaConvexa, bordaConcava, pediculoConvexo)) return NAO_NUM
  const eixo = sub(bordaConcava, bordaConvexa)
  const largura = norma(eixo)
  if (!(largura > 0)) return NAO_NUM
  return ponto(sub(pediculoConvexo, bordaConvexa), eixo) / largura / (largura / 2)
}

/**
 * Graus de RISSER compatíveis com as respostas: sem ossificação, 0; quadrantes 1 a 4 (o 4 pode ser também 5, pois
 * a apófise completa antes de fundir); fundida, 5. O RISSER 1 começa depois do pico de crescimento.
 */
export function criteriosRisser(c: {
  ossificacao: boolean | null
  quadrantes: 0 | 1 | 2 | 3 | 4 | null
  fundida: boolean | null
}): { possiveis: (0 | 1 | 2 | 3 | 4 | 5)[] } {
  type G = 0 | 1 | 2 | 3 | 4 | 5
  let cand: G[] = [0, 1, 2, 3, 4, 5]
  if (c.ossificacao === false) cand = cand.filter((g) => g === 0)
  if (c.ossificacao === true) cand = cand.filter((g) => g >= 1)
  if (c.quadrantes !== null) {
    const q = c.quadrantes
    cand = cand.filter((g) => g === q || (q === 4 && g === 5))
  }
  if (c.fundida === true) cand = cand.filter((g) => g === 5)
  if (c.fundida === false) cand = cand.filter((g) => g !== 5)
  return { possiveis: cand }
}

/** Modificador sagital de LENKE pela cifose torácica: abaixo de 10 '-', de 10 a 40 'N', acima de 40 '+'; null se não finito. */
export function modificadorSagitalLenke(cifoseT5T12: number): '-' | 'N' | '+' | null {
  if (!Number.isFinite(cifoseT5T12)) return null
  return cifoseT5T12 < 10 ? '-' : cifoseT5T12 <= 40 ? 'N' : '+'
}

/** Classe SCHWAB de um modificador: até o 1o corte '0', até o 2o '+', acima '++' (limites inclusivos, a confirmar); null se não finito. */
export function classeSchwab(valor: number, cortes: readonly [number, number]): '0' | '+' | '++' | null {
  if (!Number.isFinite(valor) || !Number.isFinite(cortes[0]) || !Number.isFinite(cortes[1])) return null
  return valor <= cortes[0] ? '0' : valor <= cortes[1] ? '+' : '++'
}
