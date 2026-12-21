/**
 * Fratura supracondiliana do úmero na criança: funções puras de medida (sem interface), definidas só pelos
 * pontos marcados.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN quando não calibrado: o campo
 * em mm sai NaN e o em px continua valendo). Ângulos em graus. O eixo do úmero é orientado de `prox` para
 * `dist`. Entrada degenerada (eixo de comprimento zero, pontos coincidentes, menos de 3 pontos do capítulo)
 * devolve NaN ou null, nunca lança.
 *
 * Especificação: coordenacao/ESPECIFICACOES/supracondiliana-infantil.md, seção 5.
 * Nenhum valor clínico é limite de decisão: ver REFERENCIAS_SUPRACONDILIANA (todos "conferir com o Tales").
 */
import { ajustarCirculo, anguloEntre, anguloEntreRetas, cruz, dist, intersecao, norma, ponto, sub, type Vec } from './geometria'
import { compararContralateral, type Eixo } from './radioDistal'

export type { Eixo } from './radioDistal'

/** Fio de Kirschner: ponto de entrada e ponta. */
export interface Fio {
  entrada: Vec
  ponta: Vec
}

/** Posição da linha umeral anterior em relação ao capítulo. */
export type ZonaLUA =
  | 'linha_atras_do_capitulo'
  | 'terco_posterior'
  | 'terco_medio'
  | 'terco_anterior'
  | 'linha_a_frente_do_capitulo'

/**
 * Valores de referência citados na especificação. NÃO são limites de decisão: o app só os mostra ao lado da
 * medida, com a fonte e o selo "conferir". `valor: null` = sem valor único ou sem fonte confirmada.
 */
export const REFERENCIAS_SUPRACONDILIANA = {
  baumannContraPerpendicularGraus: { valor: null, faixa: [9, 26], fonte: 'RWC14 (9 a 26, regra prática de pelo menos 10); TACH p. 1198 (8 a 28)', revisado: false },
  baumannContraEixoGraus: { valor: null, faixa: [64, 81], fonte: 'Williamson et al., 1992, p. 636 a 639. 95% dos cotovelos de 114 crianças entre 2 e 13 anos.', revisado: false },
  anguloCarregamentoClinicoGraus: { valor: null, faixa: [5, 10], fonte: 'TACH p. 1214 (Fig. 29.55); varia entre pessoas, comparar com o outro lado', revisado: false },
  anguloUmeroUlnarExtensaoGraus: { valor: null, faixa: [10, 17], fonte: 'RWC13 / resumo do Campbell (valgo em extensão)', revisado: false },
  luaTercoMedio: { valor: null, faixa: [1 / 3, 2 / 3], fonte: 'RWC13 (Fig. 13-18C): a linha umeral anterior cruza o capítulo, normalmente no terço médio', revisado: false },
  anguloDiafiseCondiloGraus: { valor: 40, faixa: null, fonte: 'RWC13 (Fig. 13-18B)', revisado: false },
  lhcaMediaGraus: { valor: 51, faixa: null, fonte: 'RWC13 (SHANK, medida digital); definição exata das retas sem fonte confirmada', revisado: false },
  lhcaReservaAcimaGraus: { valor: 69, faixa: null, fonte: 'RWC13 (três desvios-padrão acima da média)', revisado: false },
  anguloMetafisoDiafisarioGraus: { valor: null, faixa: null, fonte: 'sem fonte confirmada (RWC13 só diz que é o menos preciso)', revisado: false },
  limiarRadiocapitelarRazaoRaio: { valor: null, faixa: null, fonte: 'sem fonte confirmada (RWC13: deve alinhar com o capítulo, sem número)', revisado: false },
  lrpMaximoAceitavelPercentual: { valor: null, faixa: null, fonte: 'sem fonte confirmada: 26,5% visto só em resumo de artigo de 2024', revisado: false },
  rotacaoLivermoreMm: { valor: null, faixa: null, fonte: 'sem fonte confirmada: diferença de 5 mm ou mais vista só em citações', revisado: false },
  pennockSeparacaoMm: { valor: 13, faixa: null, fonte: 'PENNOCK 2014 (citado no RWC14): pelo menos 13 mm', revisado: false },
  pennockSeparacaoFracaoLargura: { valor: 1 / 3, faixa: null, fonte: 'PENNOCK 2014 (citado no RWC14): ou um terço da largura do úmero no foco', revisado: false },
  sankarSeparacaoMm: { valor: 2, faixa: null, fonte: 'SANKAR 2007 (RWC14, Fig. 13-54): separação de 2 mm ou menos no foco é um dos três erros', revisado: false },
  diametroFioMm: { valor: 1.6, faixa: null, fonte: 'RWC14 (0,062 polegada)', revisado: false },
  lesaoUlnarFioMedialPercentual: { valor: null, faixa: [1, 15], fonte: 'RWC14 (1% a 15%; 10ª ed.: 0,4% a 15%)', revisado: false },
  diferencaBaumannAceitavelGraus: { valor: null, faixa: null, fonte: 'sem fonte confirmada (TACH p. 1198: quase não difere entre os lados)', revisado: false },
  cruzamentoFiosEmRelacaoAoTraco: { valor: null, faixa: null, fonte: 'sem fonte confirmada: o app só mede', revisado: false },
} as const

const NAO_NUM = Number.NaN

/** Vetor unitário do eixo (prox para dist) ou null se o eixo é degenerado. */
function dirDoEixo(e: Eixo): Vec | null {
  const v = sub(e.dist, e.prox)
  const n = norma(v)
  if (!(n > 0) || !Number.isFinite(n)) return null
  return { x: v.x / n, y: v.y / n }
}

/** Círculo ajustado a 3 ou mais pontos; null se faltam pontos, são colineares ou o raio não é positivo. */
function circuloOuNull(pts: Vec[]): { centro: Vec; raio: number } | null {
  if (pts.length < 3) return null
  try {
    const c = ajustarCirculo(pts)
    if (!(c.raio > 0) || !Number.isFinite(c.raio)) return null
    return { centro: c.centro, raio: c.raio }
  } catch {
    return null
  }
}

/**
 * Ângulo de BAUMANN no AP: linha da fise do côndilo lateral contra o eixo do úmero (`comEixo`) e contra a
 * perpendicular ao eixo (`comPerpendicular` = 90 - `comEixo`). As duas convenções são complementares.
 */
export function anguloBaumann(eixo: Eixo, fiseA: Vec, fiseB: Vec): { comEixo: number; comPerpendicular: number } {
  const u = dirDoEixo(eixo)
  const f = sub(fiseB, fiseA)
  if (!u || !(norma(f) > 0)) return { comEixo: NAO_NUM, comPerpendicular: NAO_NUM }
  const comEixo = anguloEntreRetas(u, f)
  return { comEixo, comPerpendicular: 90 - comEixo }
}

/**
 * Ângulo úmero-ulnar no AP, em graus: positivo valgo, negativo varo. O sinal vem do ponto `lateral`
 * (qualquer ponto do lado lateral), nunca do lado da tela. 0 se os eixos são colineares; NaN se `lateral`
 * está sobre o eixo do úmero e há ângulo.
 */
export function anguloUmeroUlnar(eixoUmero: Eixo, eixoUlna: Eixo, lateral: Vec): number {
  const u = dirDoEixo(eixoUmero)
  const w = dirDoEixo(eixoUlna)
  if (!u || !w) return NAO_NUM
  const teta = anguloEntre(u, w)
  const c = cruz(u, w)
  if (Math.abs(c) < 1e-12) return teta < 90 ? 0 : NAO_NUM
  const l = cruz(u, sub(lateral, eixoUmero.dist))
  if (l === 0 || !Number.isFinite(l)) return NAO_NUM
  return Math.sign(c) === Math.sign(l) ? teta : -teta
}

/** Ângulo agudo (0 a 90) entre o eixo e a linha a-b (metáfiso-diafisário, diáfise-côndilo, LHCA). */
export function anguloEntreEixoELinha(eixo: Eixo, a: Vec, b: Vec): number {
  const u = dirDoEixo(eixo)
  const l = sub(b, a)
  if (!u || !(norma(l) > 0)) return NAO_NUM
  return anguloEntreRetas(u, l)
}

/**
 * Linha umeral anterior no perfil: reta pela cortical anterior (`corticalA`-`corticalB`); `posterior` orienta
 * o lado de trás. `fracao` = posição da reta ao longo do diâmetro anteroposterior do capítulo, a partir da
 * borda posterior; `centroAFrentePx` = distância do centro do capítulo à reta, positiva se o centro está à
 * frente dela. null: menos de 3 pontos do capítulo, pontos colineares, cortical degenerada ou `posterior`
 * sobre a reta.
 */
export function linhaUmeralAnterior(
  corticalA: Vec,
  corticalB: Vec,
  posterior: Vec,
  capitulo: Vec[],
  mmPx: number,
): { fracao: number; zona: ZonaLUA; centroAFrenteMm: number; centroAFrentePx: number } | null {
  const circ = circuloOuNull(capitulo)
  const t = sub(corticalB, corticalA)
  const nt = norma(t)
  if (!circ || !(nt > 0)) return null
  let n: Vec = { x: -t.y / nt, y: t.x / nt }
  const lado = ponto(sub(posterior, corticalA), n)
  if (Math.abs(lado) < 1e-12 || !Number.isFinite(lado)) return null
  if (lado > 0) n = { x: -n.x, y: -n.y }
  const d = ponto(sub(circ.centro, corticalA), n)
  const f = (circ.raio - d) / (2 * circ.raio)
  const zona: ZonaLUA =
    f < 0 ? 'linha_atras_do_capitulo' : f < 1 / 3 ? 'terco_posterior' : f <= 2 / 3 ? 'terco_medio' : f <= 1 ? 'terco_anterior' : 'linha_a_frente_do_capitulo'
  return { fracao: f, zona, centroAFrenteMm: d * mmPx, centroAFrentePx: d }
}

/**
 * Linha radiocapitelar: distância do centro do capítulo ao eixo do colo e da cabeça do rádio, em px, mm e
 * fração do raio; `cruzaCapitulo` = distância menor ou igual ao raio (só comparação, sem limiar clínico).
 * null: menos de 3 pontos, pontos colineares ou eixo do rádio degenerado.
 */
export function linhaRadiocapitelar(
  radioA: Vec,
  radioB: Vec,
  capitulo: Vec[],
  mmPx: number,
): { distanciaPx: number; distanciaMm: number; razaoRaio: number; cruzaCapitulo: boolean } | null {
  const circ = circuloOuNull(capitulo)
  const r = sub(radioB, radioA)
  const nr = norma(r)
  if (!circ || !(nr > 0)) return null
  const d = Math.abs(cruz(r, sub(circ.centro, radioA))) / nr
  return { distanciaPx: d, distanciaMm: d * mmPx, razaoRaio: d / circ.raio, cruzaCapitulo: d <= circ.raio }
}

/**
 * Porcentagem de rotação lateral (LRP): degrau da cortical anterior entre os fragmentos, projetado na direção
 * da largura anteroposterior, dividido por essa largura, vezes 100. NaN se a largura é zero.
 */
export function percentualRotacaoLateral(
  corticalAntProx: Vec,
  corticalAntDist: Vec,
  larguraA: Vec,
  larguraB: Vec,
  mmPx: number,
): { degrauPx: number; degrauMm: number; percentual: number } {
  const w = sub(larguraB, larguraA)
  const nw = norma(w)
  if (!(nw > 0)) return { degrauPx: NAO_NUM, degrauMm: NAO_NUM, percentual: NAO_NUM }
  const degrauPx = Math.abs(ponto(sub(corticalAntProx, corticalAntDist), { x: w.x / nw, y: w.y / nw }))
  return { degrauPx, degrauMm: degrauPx * mmPx, percentual: (100 * degrauPx) / nw }
}

/** Interseção do segmento do fio com a reta do traço; null se o fio não chega à reta ou é paralelo a ela. */
function fioNoTraco(fio: Fio, focoA: Vec, foco: Vec): Vec | null {
  const d = sub(fio.ponta, fio.entrada)
  const den = cruz(d, foco)
  if (!(norma(d) > 0) || Math.abs(den) < 1e-12 * norma(d) * norma(foco)) return null
  const t = cruz(sub(focoA, fio.entrada), foco) / den
  if (!(t >= 0 && t <= 1)) return null
  return { x: fio.entrada.x + t * d.x, y: fio.entrada.y + t * d.y }
}

/**
 * Fios no foco, no AP: onde cada fio cruza a linha do traço (null se não chega), separação máxima entre as
 * interseções (NaN com menos de 2), fração da largura do úmero no foco, maior divergência entre os fios que
 * cruzam o foco (graus) e a comparação com os números de PENNOCK 2014 (comparação, não juízo: `porMm` é null
 * sem escala). `porMm`: separação >= 13 mm; `porFracao`: separação >= 1/3 da largura do úmero no foco (limites
 * inclusivos). Valores e fonte em REFERENCIAS_SUPRACONDILIANA (PENNOCK 2014, citado no RWC14); não revisados.
 */
export function fiosNoFoco(
  focoA: Vec,
  focoB: Vec,
  larguraA: Vec,
  larguraB: Vec,
  fios: Fio[],
  mmPx: number,
): {
  intersecoes: (Vec | null)[]
  cruzamFoco: number
  separacaoPx: number
  separacaoMm: number
  fracaoLargura: number
  divergenciaMaxGraus: number
  pennock: { porMm: boolean | null; porFracao: boolean | null }
} {
  const foco = sub(focoB, focoA)
  const nf = norma(foco)
  const valido = nf > 0
  const intersecoes = fios.map((f) => (valido ? fioNoTraco(f, focoA, foco) : null))
  const cruzam = fios.filter((_, i) => intersecoes[i] !== null)
  const pos = intersecoes.filter((p): p is Vec => p !== null).map((p) => ponto(sub(p, focoA), foco) / nf)
  const separacaoPx = valido && pos.length >= 2 ? Math.max(...pos) - Math.min(...pos) : NAO_NUM
  const largura = dist(larguraA, larguraB)
  const fracaoLargura = largura > 0 ? separacaoPx / largura : NAO_NUM
  let divergenciaMaxGraus = NAO_NUM
  for (let i = 0; i < cruzam.length; i++) {
    for (let j = i + 1; j < cruzam.length; j++) {
      const a = anguloEntreRetas(sub(cruzam[i].ponta, cruzam[i].entrada), sub(cruzam[j].ponta, cruzam[j].entrada))
      if (!(divergenciaMaxGraus >= a)) divergenciaMaxGraus = a
    }
  }
  const separacaoMm = separacaoPx * mmPx
  return {
    intersecoes,
    cruzamFoco: cruzam.length,
    separacaoPx,
    separacaoMm,
    fracaoLargura,
    divergenciaMaxGraus,
    pennock: {
      porMm: mmPx > 0 && Number.isFinite(separacaoMm) ? separacaoMm >= REFERENCIAS_SUPRACONDILIANA.pennockSeparacaoMm.valor : null,
      porFracao: Number.isFinite(fracaoLargura) ? fracaoLargura >= REFERENCIAS_SUPRACONDILIANA.pennockSeparacaoFracaoLargura.valor : null,
    },
  }
}

/** Os três erros de SANKAR 2007 (contagem, sem juízo). `separacaoAte2mm` é null sem separação medida. */
export function contarErrosSankar(c: { fiosQueCruzamFoco: number; fiosBicorticais: number; separacaoMm: number }): {
  menosDeDoisCruzam: boolean
  menosDeDoisBicorticais: boolean
  separacaoAte2mm: boolean | null
  total: number
} {
  const menosDeDoisCruzam = c.fiosQueCruzamFoco < 2
  const menosDeDoisBicorticais = c.fiosBicorticais < 2
  const separacaoAte2mm = Number.isNaN(c.separacaoMm) ? null : c.separacaoMm <= 2
  const total = [menosDeDoisCruzam, menosDeDoisBicorticais, separacaoAte2mm].filter((x) => x === true).length
  return { menosDeDoisCruzam, menosDeDoisBicorticais, separacaoAte2mm, total }
}

/**
 * Cruzamento dos fios medial e lateral: interseção das retas dos fios e distância dela à linha do traço ao
 * longo do eixo (positivo = cruzamento proximal ao traço). null: fios paralelos, eixo ou traço degenerados,
 * ou traço paralelo ao eixo.
 */
export function cruzamentoDosFios(
  medial: Fio,
  lateral: Fio,
  focoA: Vec,
  focoB: Vec,
  eixo: Eixo,
  mmPx: number,
): { ponto: Vec; proximalAoFocoPx: number; proximalAoFocoMm: number } | null {
  const u = dirDoEixo(eixo)
  const dm = sub(medial.ponta, medial.entrada)
  const dl = sub(lateral.ponta, lateral.entrada)
  const foco = sub(focoB, focoA)
  if (!u || !(norma(dm) > 0) || !(norma(dl) > 0) || !(norma(foco) > 0)) return null
  const p = intersecao(medial.entrada, dm, lateral.entrada, dl)
  if (!p) return null
  const q = intersecao(p, u, focoA, foco)
  if (!q) return null
  const px = ponto(sub(q, p), u)
  return { ponto: p, proximalAoFocoPx: px, proximalAoFocoMm: px * mmPx }
}

/** Diferença lesado - sadio (mesma convenção do rádio distal, via `compararContralateral`). */
export function diferencaContralateral(lesado: number, sadio: number): number {
  return compararContralateral({ v: lesado }, { v: sadio }).v
}
