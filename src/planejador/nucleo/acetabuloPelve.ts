/**
 * Acetábulo e anel pélvico: funções puras de medida e critérios de classificação, sem interface.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN quando não calibrado: o campo em mm
 * sai NaN e o em px continua valendo). Ângulos em graus. "Cranial" é sempre dado por um ponto marcado, nunca pela
 * orientação da imagem. Entrada degenerada devolve NaN ou null, nunca lança.
 *
 * Reaproveita `ajustarCirculo` (geometria.ts). `degrauEGap` e `compararContralateral` (radioDistal.ts) servem sem
 * mudança para o degrau/gap articular e para a comparação com o lado sadio: use-os diretamente.
 *
 * As classificações (LETOURNEL, YOUNG e BURGESS) só devolvem os tipos COMPATÍVEIS com as respostas do usuário; nunca
 * classificam sozinhas. Especificação: coordenacao/ESPECIFICACOES/acetabulo-pelve.md, seção 5.
 * Nenhum valor é decisão: ver REFERENCIAS_ACETABULO_PELVE (todos "conferir com o Tales").
 */
import { ajustarCirculo, anguloEntre, dist, distanciaComSinal, norma, ponto, sub, unit, type Vec } from './geometria'

/** Medida em px e em mm (mm = NaN sem calibração). */
export interface PxMm {
  px: number
  mm: number
}

/** Resposta do usuário: sim, não ou não sei (null). */
export type Resposta = boolean | null

const NAO_NUM = Number.NaN

// ------------------------------------------------------------------ referências (conferir com o Tales)

export interface FaixaFonte {
  valor: number | null
  faixa: readonly [number, number] | null
  fonte: string
}

/** Como em REFERENCIAS_DEFORMIDADE: fontes divergentes → `valor` null e `faixas`; sem fonte → null. */
export interface ReferenciaAcetabuloPelve {
  valor: number | null
  faixa: readonly [number, number] | null
  faixas?: readonly FaixaFonte[]
  fonte: string
  revisado: false
}

/**
 * Valores citados na especificação (RW51, RW50, HB56, MATTA 1986/1996, VRAHAS 1999). NÃO são limites de decisão:
 * o app só os mostra com a fonte e o selo "conferir".
 */
export const REFERENCIAS_ACETABULO_PELVE = {
  arcoMedialGraus: { valor: 45, faixa: null, fonte: 'RW51 (MATTA e VRAHAS: acima de 45)', revisado: false },
  arcoAnteriorGraus: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: 45, faixa: null, fonte: 'MATTA 1986; HB56' },
      { valor: 25, faixa: null, fonte: 'VRAHAS 1999 via RW51' },
    ],
    fonte: 'MATTA x VRAHAS (divergem)',
    revisado: false,
  },
  arcoPosteriorGraus: {
    valor: null,
    faixa: null,
    faixas: [
      { valor: 45, faixa: null, fonte: 'MATTA 1986; HB56' },
      { valor: 70, faixa: null, fonte: 'VRAHAS 1999 via RW51' },
    ],
    fonte: 'MATTA x VRAHAS (divergem)',
    revisado: false,
  },
  desvioCupulaMm: { valor: 2, faixa: null, fonte: 'RW51 (cirurgia descrita quando o desvio na cúpula passa de 2 mm)', revisado: false },
  reducaoAnatomicaMm: { valor: 1, faixa: null, fonte: 'MATTA 1996 via RW51 (anatômica até 1 mm)', revisado: false },
  reducaoImperfeitaMm: {
    valor: null,
    faixa: [2, 3],
    fonte: 'MATTA 1996 via RW51 (imperfeita 2 a 3 mm; a faixa de 1 a 2 mm não tem grau no resumo)',
    revisado: false,
  },
  reducaoRuimMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (o corte "ruim > 3 mm" não está no resumo)', revisado: false },
  diastaseSinfiseMm: { valor: 25, faixa: null, fonte: 'RW50 (YOUNG e BURGESS: diástase > 2,5 cm separa CAP I de CAP II)', revisado: false },
  movimentoFisiologicoSinfiseMm: { valor: 5, faixa: null, fonte: 'RW50 (até 5 mm na mulher, sobretudo após o parto)', revisado: false },
  aberturaSacroiliacaMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada (RW50 só descreve qualitativamente)', revisado: false },
  keshishyanRazao: { valor: 1, faixa: null, fonte: 'LEFAIVRE 2014 (1 no anel simétrico; cortes de normalidade sem fonte confirmada)', revisado: false },
  tornettaMattaCortesMm: {
    valor: null,
    faixa: null,
    fonte: 'sem fonte confirmada nesta sessão (4 / 10 / 20 mm de TORNETTA e MATTA 1996; só mostrar se o Tales aprovar)',
    revisado: false,
  },
} as const satisfies Record<string, ReferenciaAcetabuloPelve>

// ------------------------------------------------------------------ helpers

function finito(...vs: Vec[]): boolean {
  return vs.every((v) => Number.isFinite(v.x) && Number.isFinite(v.y))
}

function paraPxMm(px: number, mmPx: number): PxMm {
  return { px, mm: px * mmPx }
}

/** Direção unitária de a para b, ou null se coincidem ou não são finitos. */
function direcao(a: Vec, b: Vec): Vec | null {
  if (!finito(a, b)) return null
  const v = sub(b, a)
  return norma(v) > 0 ? unit(v) : null
}

// ------------------------------------------------------------------ cabeça e arco do teto

/** Centro e raio da cabeça femoral por ajuste de círculo ao contorno. Null com menos de 3 pontos ou colineares. */
export function centroDaCabeca(contorno: Vec[]): { centro: Vec; raioPx: number } | null {
  if (contorno.length < 3 || !finito(...contorno)) return null
  try {
    const c = ajustarCirculo(contorno)
    if (!finito(c.centro) || !Number.isFinite(c.raio)) return null
    return { centro: c.centro, raioPx: c.raio }
  } catch {
    return null
  }
}

/**
 * Direção cranial de referência: perpendicular à linha que une as gotas de lágrima, voltada para o ponto cranial
 * marcado. Unitária. Null se as gotas coincidem ou o ponto cranial está sobre a linha das gotas.
 */
export function direcaoCranial(gotaD: Vec, gotaE: Vec, pontoCranial: Vec): Vec | null {
  const u = direcao(gotaD, gotaE)
  if (!u || !finito(pontoCranial)) return null
  const n: Vec = { x: -u.y, y: u.x }
  const lado = ponto(sub(pontoCranial, gotaD), n)
  if (Math.abs(lado) < 1e-12) return null
  return lado > 0 ? n : { x: -n.x, y: -n.y }
}

/** Arco do teto: ângulo (0 a 180) entre a direção cranial e a linha do centro da cabeça ao ponto do traço. */
export function arcoDoTeto(centro: Vec, cranial: Vec, pontoDoTraco: Vec): number {
  const v = sub(pontoDoTraco, centro)
  if (!finito(centro, cranial, pontoDoTraco) || norma(v) === 0 || norma(cranial) === 0) return NAO_NUM
  return anguloEntre(cranial, v)
}

export type CriterioArco = 'matta45' | 'vrahas'

/** Limiares do arco do teto por critério (RW51; HB56; MATTA 1986; VRAHAS 1999). Conferir com o Tales. */
export const LIMIARES_ARCO: Record<CriterioArco, { medial: number; anterior: number; posterior: number; fonte: string }> = {
  matta45: { medial: 45, anterior: 45, posterior: 45, fonte: 'MATTA 1986; HB56 (Fig. 56.15)' },
  vrahas: { medial: 45, anterior: 25, posterior: 70, fonte: 'VRAHAS 1999 via RW51' },
}

/** Compara cada arco com o limiar do critério ("acima" = maior que, como diz a fonte). Arco ausente ou NaN: sem-medida. */
export function compararArcos(
  a: { medial?: number; anterior?: number; posterior?: number },
  criterio: CriterioArco,
): Record<'medial' | 'anterior' | 'posterior', 'acima' | 'no-limite' | 'abaixo' | 'sem-medida'> {
  const lim = LIMIARES_ARCO[criterio]
  const um = (x: number | undefined, l: number) => {
    if (x === undefined || !Number.isFinite(x)) return 'sem-medida' as const
    if (Math.abs(x - l) <= 1e-9) return 'no-limite' as const
    return x > l ? ('acima' as const) : ('abaixo' as const)
  }
  return { medial: um(a.medial, lim.medial), anterior: um(a.anterior, lim.anterior), posterior: um(a.posterior, lim.posterior) }
}

// ------------------------------------------------------------------ redução e gota de lágrima

/** Maior desvio absoluto, ignorando valores não finitos. NaN se não sobra nenhum. */
export function desvioMaximo(desviosMm: number[]): number {
  const v = desviosMm.filter((x) => Number.isFinite(x)).map((x) => Math.abs(x))
  return v.length === 0 ? NAO_NUM : Math.max(...v)
}

/**
 * Grau de MATTA 1996 pelo desvio residual: ≤ 1 mm anatômica, ≤ 3 mm imperfeita, > 3 mm ruim.
 * Os cortes entre 1 e 2 mm e "ruim > 3 mm" não estão confirmados no resumo (conferir). Null se inválido ou negativo.
 */
export function qualidadeReducaoMatta(desvioMaxMm: number): 'anatomica' | 'imperfeita' | 'ruim' | null {
  if (!Number.isFinite(desvioMaxMm) || desvioMaxMm < 0) return null
  if (desvioMaxMm <= 1) return 'anatomica'
  if (desvioMaxMm <= 3) return 'imperfeita'
  return 'ruim'
}

/** Distância do ramo medial da gota de lágrima à linha ilioisquiática (iiA-iiB). Normal: superpostas (zero). */
export function gotaIlioisquiatica(gotaMedial: Vec, iiA: Vec, iiB: Vec, mmPx: number): PxMm {
  if (!direcao(iiA, iiB) || !finito(gotaMedial)) return { px: NAO_NUM, mm: NAO_NUM }
  return paraPxMm(Math.abs(distanciaComSinal(gotaMedial, iiA, iiB)), mmPx)
}

/** Distância entre dois pontos (sínfise, sacroilíaca). */
export function distanciaMm(a: Vec, b: Vec, mmPx: number): PxMm {
  if (!finito(a, b)) return { px: NAO_NUM, mm: NAO_NUM }
  return paraPxMm(dist(a, b), mmPx)
}

// ------------------------------------------------------------------ anel pélvico

/**
 * Deslocamento vertical entre pontos homólogos, projetado no eixo crânio-caudal (eixoCranial → eixoCaudal).
 * `mm` e `px` são absolutos; `maisCranial` diz o lado que está subido.
 */
export function deslocamentoVertical(
  eixoCranial: Vec,
  eixoCaudal: Vec,
  pontoD: Vec,
  pontoE: Vec,
  mmPx: number,
): { mm: number; px: number; maisCranial: 'D' | 'E' | 'iguais' | null } {
  const u = direcao(eixoCranial, eixoCaudal)
  if (!u || !finito(pontoD, pontoE)) return { mm: NAO_NUM, px: NAO_NUM, maisCranial: null }
  const proj = ponto(sub(pontoD, pontoE), u)
  const px = Math.abs(proj)
  return { mm: px * mmPx, px, maisCranial: px <= 1e-9 ? 'iguais' : proj < 0 ? 'D' : 'E' }
}

/**
 * Deslocamento horizontal: diferença das distâncias dos pontos homólogos à linha média (eixoCranial-eixoCaudal).
 * `mm` é o módulo de |dist E| − |dist D|; `maisAfastado` diz o lado mais longe da linha média.
 */
export function deslocamentoHorizontal(
  eixoCranial: Vec,
  eixoCaudal: Vec,
  pontoD: Vec,
  pontoE: Vec,
  mmPx: number,
): { mm: number; maisAfastado: 'D' | 'E' | 'iguais' | null } {
  if (!direcao(eixoCranial, eixoCaudal) || !finito(pontoD, pontoE)) return { mm: NAO_NUM, maisAfastado: null }
  const dif = Math.abs(distanciaComSinal(pontoE, eixoCranial, eixoCaudal)) - Math.abs(distanciaComSinal(pontoD, eixoCranial, eixoCaudal))
  return { mm: Math.abs(dif) * mmPx, maisAfastado: Math.abs(dif) <= 1e-9 ? 'iguais' : dif > 0 ? 'E' : 'D' }
}

/**
 * Medida cruzada de KESHISHYAN (via LEFAIVRE 2014): diagonais da sacroilíaca à gota de lágrima contralateral
 * (D = siD → gotaE; E = siE → gotaD), razão D/E (1 = simétrico) e diferença em mm. Diagonais em px.
 */
export function keshishyan(
  siD: Vec,
  siE: Vec,
  gotaD: Vec,
  gotaE: Vec,
  mmPx: number,
): { diagonalD: number; diagonalE: number; razao: number; diferencaMm: number } {
  if (!finito(siD, siE, gotaD, gotaE)) return { diagonalD: NAO_NUM, diagonalE: NAO_NUM, razao: NAO_NUM, diferencaMm: NAO_NUM }
  const diagonalD = dist(siD, gotaE)
  const diagonalE = dist(siE, gotaD)
  return {
    diagonalD,
    diagonalE,
    razao: diagonalE > 0 ? diagonalD / diagonalE : NAO_NUM,
    diferencaMm: (diagonalD - diagonalE) * mmPx,
  }
}

/**
 * Grau de TORNETTA e MATTA: ≤ 4 excelente, ≤ 10 bom, ≤ 20 regular, > 20 ruim. Cortes SEM FONTE CONFIRMADA nesta
 * sessão: só deve aparecer na tela se o Tales aprovar. Null se inválido ou negativo.
 */
export function grauTornettaMatta(desvioMaxMm: number): 'excelente' | 'bom' | 'regular' | 'ruim' | null {
  if (!Number.isFinite(desvioMaxMm) || desvioMaxMm < 0) return null
  if (desvioMaxMm <= 4) return 'excelente'
  if (desvioMaxMm <= 10) return 'bom'
  if (desvioMaxMm <= 20) return 'regular'
  return 'ruim'
}

// ------------------------------------------------------------------ classificações (só critérios)

export interface RespostasLetournel {
  iliopectinea: Resposta
  ilioisquiatica: Resposta
  paredePosterior: Resposta
  ramoIsquiopubico: Resposta
  tetoLigadoAoIlio: Resposta
  hemitransversoPosterior: Resposta
}

/** Os dez rótulos de conteudo/classificacoes/letournel.json, na ordem do arquivo. */
export const TIPOS_LETOURNEL: readonly string[] = [
  'Parede posterior',
  'Coluna posterior',
  'Parede anterior',
  'Coluna anterior',
  'Transversa',
  'Coluna e parede posteriores',
  'Transversa e parede posterior',
  'Em T',
  'Anterior e hemitransversa posterior',
  'Ambas as colunas',
]

type RegraLetournel = Partial<Record<keyof RespostasLetournel, boolean>>

/** Critérios de cada tipo (RW51); campo ausente = livre. Mesma ordem de TIPOS_LETOURNEL. */
const REGRAS_LETOURNEL: readonly RegraLetournel[] = [
  { iliopectinea: false, ilioisquiatica: false, paredePosterior: true },
  { iliopectinea: false, ilioisquiatica: true, paredePosterior: false },
  { iliopectinea: true, ilioisquiatica: false, ramoIsquiopubico: false },
  { iliopectinea: true, ilioisquiatica: false, ramoIsquiopubico: true },
  { iliopectinea: true, ilioisquiatica: true, paredePosterior: false, ramoIsquiopubico: false, tetoLigadoAoIlio: true, hemitransversoPosterior: false },
  { iliopectinea: false, ilioisquiatica: true, paredePosterior: true },
  { iliopectinea: true, ilioisquiatica: true, paredePosterior: true, ramoIsquiopubico: false, tetoLigadoAoIlio: true, hemitransversoPosterior: false },
  { iliopectinea: true, ilioisquiatica: true, ramoIsquiopubico: true, tetoLigadoAoIlio: true, hemitransversoPosterior: false },
  { iliopectinea: true, ilioisquiatica: true, tetoLigadoAoIlio: true, hemitransversoPosterior: true },
  { iliopectinea: true, ilioisquiatica: true, tetoLigadoAoIlio: false },
]

/** Tipos de LETOURNEL compatíveis com as respostas (resposta null casa com qualquer exigência). Nunca classifica sozinho. */
export function letournelCompativeis(r: RespostasLetournel): string[] {
  const chaves = Object.keys(r) as (keyof RespostasLetournel)[]
  return TIPOS_LETOURNEL.filter((_, i) =>
    chaves.every((k) => {
      const exigido = REGRAS_LETOURNEL[i][k]
      return exigido === undefined || r[k] === null || r[k] === exigido
    }),
  )
}

export interface RespostasYoungBurgess {
  impaccaoSacro: Resposta
  crescente: Resposta
  livroAbertoContralateral: Resposta
  diastaseMm: number | null
  siAnteriorAberta: Resposta
  siPosteriorRota: Resposta
  hemipelveSubida: Resposta
}

/**
 * Tipos de YOUNG e BURGESS compatíveis com as respostas (RW50). Hemipelve subida = só CV. Diástase > 25 mm separa
 * CAP II de CAP I (limiar do RW50, conferir). Com resposta null, devolve todos os tipos que ela não exclui.
 * `siAnteriorAberta` é informativa: as regras da especificação não a usam.
 */
export function youngBurgessCompativeis(r: RespostasYoungBurgess): string[] {
  if (r.hemipelveSubida === true) return ['CV']
  const diastase = r.diastaseMm !== null && Number.isFinite(r.diastaseMm) ? r.diastaseMm : null
  const saida: string[] = []
  if (r.impaccaoSacro !== false && r.crescente !== true) saida.push('CL I')
  if (r.crescente !== false) saida.push('CL II')
  if (r.livroAbertoContralateral !== false) saida.push('CL III')
  if (r.siPosteriorRota !== true && (diastase === null || diastase <= 25)) saida.push('CAP I')
  if (r.siPosteriorRota !== true && (diastase === null || diastase > 25)) saida.push('CAP II')
  if (r.siPosteriorRota !== false) saida.push('CAP III')
  if (r.hemipelveSubida !== false) saida.push('CV')
  return saida
}
