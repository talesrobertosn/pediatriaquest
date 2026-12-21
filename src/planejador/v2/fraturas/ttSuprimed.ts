/**
 * Caso do autor: fratura transtrocantérica ESQUERDA, pré e pós-operatório (haste cefalomedular 11 × 170 mm com
 * parafuso cefálico de 85 mm). Só dados e contas puras; a tela está em Fratura.tsx.
 *
 * CADA RADIOGRAFIA TEM A SUA ESCALA. O pós é calibrado pela própria haste; o pré herda a escala pela cabeça femoral
 * DIREITA (a sã), medida nas duas imagens: o diâmetro dela em milímetros é o mesmo, o que muda é o número de pixels.
 * Nunca aplicar a escala do pós a distâncias medidas em pixels do pré (o primeiro erro do caso da ATQ).
 */
import { cruz, dist, esc, soma, sub, vec, type Vec } from '../../nucleo/geometria'
import { anguloColoDiafise, REFERENCIAS_FEMUR_PROXIMAL } from '../../nucleo/femurProximal'

/* ---------------- imagens (px da própria imagem, sem borda preta) ---------------- */
/** Pré: AP da bacia (983×729) e, ao lado, o AP do quadril esquerdo (588×704). */
export const TTS_PRE = { ap: { w: 983, h: 729 }, qd: { x: 1023, w: 588, h: 704 } }
/** Pós: AP da bacia (771×708) e, ao lado, o AP do quadril esquerdo (420×686). */
export const TTS_POS = { ap: { w: 771, h: 708 }, qd: { x: 811, w: 420, h: 686 } }

/* ---------------- dados do implante informados pelo autor (descrição cirúrgica, sem nomes) ---------------- */
export const TTS_IMPLANTE = {
  marca: 'Suprimed', hasteDiamMm: 11, hasteCompMm: 170, parafusoCefalicoMm: 85, bloqueioDistalMm: 30,
  /** o ângulo do implante não foi informado: medido no pós (parafuso × haste, ≈ 130–133°) */
  fresaMm: 11,
}

/* ---------------- escala do pós: três estimativas pela própria haste ---------------- */
/** Marcos no PÓS (px do pós): bordas da haste na parte distal, extremidades da haste e do parafuso cefálico. */
export const POS_MARCOS: Record<string, Vec> = {
  // diâmetro distal (bordas esquerda e direita da haste, y = 620, onde ela é cilíndrica)
  hasteDistA: vec(635.7, 620), hasteDistB: vec(664.4, 620),
  // comprimento: centro do topo e da ponta da haste
  hasteTopo: vec(671, 243), hastePonta: vec(650, 698),
  // eixo do segmento distal da haste (eixo da diáfise operada)
  diafOpA: vec(650, 600), diafOpB: vec(649.5, 660),
  // parafuso cefálico: ponta e extremidade lateral, sobre o eixo dele
  parafusoPonta: vec(538.8, 257.4), parafusoFim: vec(692.7, 400.9),
  // lado esquerdo (operado): cabeça (círculo ajustado, diâmetro horizontal)
  cabecaOpA: vec(499.5, 290), cabecaOpB: vec(602.5, 290),
  // lado direito (são, contralateral): cabeça, colo e diáfise
  cabecaSaoA: vec(125.5, 264), cabecaSaoB: vec(228.5, 264),
  coloSaoA: vec(118, 268), coloSaoB: vec(143, 352), diafSaoA: vec(89, 440), diafSaoB: vec(91, 540),
}
/** Pré: o diâmetro da cabeça direita (horizontal) nas duas radiografias, em pixels de CADA UMA. */
export const PRE_CABECA_SAO = { a: vec(190, 401), b: vec(312, 401) }

export interface EstimativaEscala { rot: string; nominalMm: number; px: number; mmPx: number; nota: string }
export function estimativasEscalaPos(m: Record<string, Vec> = POS_MARCOS) {
  // largura medida PERPENDICULAR ao eixo da haste distal (não na horizontal da imagem)
  const dEixo = sub(m.diafOpB, m.diafOpA), uD = esc(dEixo, 1 / Math.hypot(dEixo.x, dEixo.y))
  const larguraPx = Math.abs(cruz(uD, sub(m.hasteDistB, m.hasteDistA)))
  const compPx = dist(m.hasteTopo, m.hastePonta), parafPx = dist(m.parafusoPonta, m.parafusoFim)
  const diametro: EstimativaEscala = { rot: 'Diâmetro distal da haste', nominalMm: TTS_IMPLANTE.hasteDiamMm, px: larguraPx, mmPx: TTS_IMPLANTE.hasteDiamMm / larguraPx,
    nota: 'bordas medidas na parte cilíndrica; erro de ±1 px nas duas bordas ≈ ±3,5%' }
  const comprimento: EstimativaEscala = { rot: 'Comprimento da haste', nominalMm: TTS_IMPLANTE.hasteCompMm, px: compPx, mmPx: TTS_IMPLANTE.hasteCompMm / compPx,
    nota: 'topo a ponta; a haste está no plano da imagem, mas a ponta cônica e o topo têm ±2 px' }
  const parafuso: EstimativaEscala = { rot: 'Parafuso cefálico', nominalMm: TTS_IMPLANTE.parafusoCefalicoMm, px: parafPx, mmPx: TTS_IMPLANTE.parafusoCefalicoMm / parafPx,
    nota: 'o parafuso sai do plano da imagem (anteversão do colo): a projeção o encurta, então esta escala só pode sair MAIOR que a verdadeira' }
  const adotada = diametro
  const div = (x: EstimativaEscala) => (x.mmPx / adotada.mmPx - 1) * 100
  return { diametro, comprimento, parafuso, adotada, divergenciasPct: { comprimento: div(comprimento), parafuso: div(parafuso) },
    /** o que cobre a escolha: o erro de borda (±3,5%) e a divergência do comprimento (≈ −2,8%) */
    incertezaRelativa: 0.04 }
}

/** Pré (px do pré): marcos de partida do caso, conferidos sobre a imagem; revisão de cirurgião pendente. */
export const PRE_MARCOS: Record<string, Vec> = {
  // escala: diâmetro horizontal da cabeça direita (sã)
  calA: PRE_CABECA_SAO.a, calB: PRE_CABECA_SAO.b,
  // lado fraturado (esquerdo, à direita da imagem): cabeça (círculo de centro 735,400 e raio 63), colo, diáfise, trocânter
  cabecaA: vec(758.8, 341.7), cabecaB: vec(711.2, 458.3), coloA: vec(806, 378), coloB: vec(772, 466), diafA: vec(852, 600), diafB: vec(874, 700),
  tuber: vec(884, 430), pontaTroc: vec(840, 352), cortLat: vec(891, 600), calcarA: vec(770, 472), calcarB: vec(800, 548), tracoA: vec(806, 380), tracoB: vec(782, 480),
  // lado são (direito, à esquerda da imagem): cabeça (centro 251,401, raio 61), colo, diáfise, ponta do trocânter e cortical lateral
  cabecaCA: vec(211.5, 354.6), cabecaCB: vec(290.5, 447.4), coloCA: vec(168, 418), coloCB: vec(207, 492), diafCA: vec(126, 620), diafCB: vec(113, 700),
  pontaTrocC: vec(128, 400), cortLatC: vec(80, 480),
}

/**
 * Conferências independentes da escala do pré (cada uma é uma medida da MESMA anatomia nas duas imagens, em pixels de
 * cada uma): largura da diáfise direita a ≈ 35 mm do trocânter menor (74 px no pré, 60 px no pós, bordas pelo gradiente)
 * e a distância entre os centros das duas cabeças (sensível à rotação da bacia).
 */
export const CONFERENCIAS_PRE = { diafiseSaoPx: { pre: 74, pos: 60 }, preCentros: { dir: vec(251, 401), esq: vec(735, 400) }, posCentros: { dir: vec(177, 264), esq: vec(551, 290) } }

/** Diâmetro da cabeça direita medido em cada imagem (px) → milímetros no pós → escala do pré. */
export function escalaDoPre(posMmPx: number, posMarcos: Record<string, Vec> = POS_MARCOS, pre = PRE_CABECA_SAO) {
  const cabecaPosPx = dist(posMarcos.cabecaSaoA, posMarcos.cabecaSaoB), cabecaPrePx = dist(pre.a, pre.b)
  const cabecaMm = cabecaPosPx * posMmPx
  const mmPx = cabecaMm / cabecaPrePx
  // erros: escala do pós (4%), diâmetro no pós (±3 px) e no pré (±3 px), somados em quadratura
  const quadratura = Math.hypot(0.04, 3 / cabecaPosPx, 3 / cabecaPrePx)
  const C = CONFERENCIAS_PRE
  const diafise = (C.diafiseSaoPx.pos * posMmPx) / C.diafiseSaoPx.pre
  const centros = (dist(C.posCentros.dir, C.posCentros.esq) * posMmPx) / dist(C.preCentros.dir, C.preCentros.esq)
  const conferencias = [
    { rot: 'Largura da diáfise direita', mmPx: diafise, divergenciaPct: (diafise / mmPx - 1) * 100 },
    { rot: 'Distância entre os centros das cabeças', mmPx: centros, divergenciaPct: (centros / mmPx - 1) * 100 },
  ]
  // a incerteza cobre também a maior divergência das conferências
  const incertezaRelativa = Math.max(quadratura, ...conferencias.map((c) => Math.abs(c.divergenciaPct) / 100))
  return { cabecaPosPx, cabecaPrePx, cabecaMm, mmPx, quadraturaRelativa: quadratura, incertezaRelativa, razaoPrePos: mmPx / posMmPx, conferencias }
}

/* ---------------- medidas no pós ---------------- */
const ang = (a: Vec, b: Vec) => (Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y))))) * 180) / Math.PI
const centro = (a: Vec, b: Vec) => vec((a.x + b.x) / 2, (a.y + b.y) / 2)

export interface MedidasPos {
  mmPx: number
  parafusoProjetadoMm: number
  /** contorno projetado: onde o eixo do parafuso, prolongado além da ponta, sai da cabeça (círculo ajustado) */
  contorno: Vec
  distanciaContornoMm: number
  /** distância do eixo do parafuso ao centro da cabeça (+ = o parafuso passa ACIMA do centro) */
  desvioDoCentroMm: number
  cabecaDiamMm: number
  zonaAp: 'inferior' | 'central' | 'superior'
  /** ângulo parafuso × haste distal e o do outro lado (colo × diáfise) */
  anguloParafusoHasteGraus: number
  ccdContraGraus: number
  hasteDiamMm: number
  hasteCompMm: number
}
export function medirPos(m: Record<string, Vec> = POS_MARCOS, mmPx = estimativasEscalaPos(m).adotada.mmPx): MedidasPos {
  const cc = centro(m.cabecaOpA, m.cabecaOpB), r = dist(m.cabecaOpA, m.cabecaOpB) / 2
  const dir = sub(m.parafusoPonta, m.parafusoFim), u = esc(dir, 1 / Math.hypot(dir.x, dir.y)) // do fim lateral para a ponta
  // reta ponta + t·u com |ponto − cc| = r (t > 0: além da ponta)
  const w = sub(m.parafusoPonta, cc), b = w.x * u.x + w.y * u.y, c0 = w.x * w.x + w.y * w.y - r * r
  const t = -b + Math.sqrt(Math.max(0, b * b - c0)), contorno = soma(m.parafusoPonta, esc(u, t))
  const desvioPx = cruz(u, sub(cc, m.parafusoPonta)) // + : o centro fica à direita do sentido ponta (imagem: abaixo) → eixo ACIMA
  const lado = Math.sign(cruz(u, vec(0, 1))) || 1 // sentido do "abaixo" da imagem
  const desvioDoCentroMm = lado * desvioPx * mmPx
  const dia = 2 * r * mmPx, terco = dia / 6
  const hasteDir = sub(m.diafOpB, m.diafOpA), sao = anguloColoDiafise(centro(m.cabecaSaoA, m.cabecaSaoB), centro(m.coloSaoA, m.coloSaoB), m.diafSaoA, m.diafSaoB)
  // ângulo entre o eixo do parafuso (para a cabeça) e a haste (para baixo): o complemento a 180° do ângulo agudo medido
  const anguloImplante = 180 - ang(sub(m.parafusoFim, m.parafusoPonta), hasteDir) // fim→ponta aponta para a cabeça
  return {
    mmPx, parafusoProjetadoMm: dist(m.parafusoPonta, m.parafusoFim) * mmPx, contorno,
    distanciaContornoMm: dist(m.parafusoPonta, contorno) * mmPx, desvioDoCentroMm, cabecaDiamMm: dia,
    zonaAp: Math.abs(desvioDoCentroMm) <= terco ? 'central' : desvioDoCentroMm > 0 ? 'superior' : 'inferior',
    anguloParafusoHasteGraus: anguloImplante, ccdContraGraus: sao,
    hasteDiamMm: dist(m.hasteDistA, m.hasteDistB) * mmPx, hasteCompMm: dist(m.hasteTopo, m.hastePonta) * mmPx,
  }
}

/* ---------------- planejado × realizado ---------------- */
export interface LinhaTT { rot: string; plano: string; pos: string; nota?: string; /** a conta vem de fonte no código (senão, conferir) */ fonte?: string; conferir?: boolean }
export interface PlanoNumeros {
  /** do plano feito no pré (lado são como molde) */
  hasteDiamMm: number; hasteCompMm: number; anguloGraus: number
  cefMedidoMm: number; cefPlanoMm: number
  pontaApiceApMm: number; tadPlanoMm: number
  ccdSaoGraus: number; ccdFraturaGraus: number
}
const n1 = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d).replace('.', ',').replace('-', '−') : '—')

export function compararTT(pl: PlanoNumeros, pos: MedidasPos): LinhaTT[] {
  const zonaTxt = { superior: 'superior', central: 'central', inferior: 'inferior' }[pos.zonaAp]
  return [
    { rot: 'Haste (Ø × comprimento)', plano: `${pl.hasteDiamMm} × ${pl.hasteCompMm} mm`, pos: `${pl.hasteDiamMm} × ${pl.hasteCompMm} mm (informado)`,
      nota: `medido na imagem: Ø ${n1(pos.hasteDiamMm)} × ${n1(pos.hasteCompMm, 0)} mm (a escala vem da própria haste: confere por construção)` },
    { rot: 'Parafuso cefálico', plano: `${pl.cefPlanoMm} mm (do caso); medido no pré: ${n1(pl.cefMedidoMm, 0)} mm da cortical lateral à ponta alvo`, pos: `85 mm (informado); projeção de ${n1(pos.parafusoProjetadoMm)} mm`,
      nota: 'a AP encurta o parafuso: a projeção é menor que o comprimento real', conferir: true },
    { rot: 'Ponta ao contorno na AP', plano: `${n1(pl.pontaApiceApMm)} mm até o ápice anatômico`, pos: `${n1(pos.distanciaContornoMm)} mm no eixo do parafuso`,
      nota: 'O ponto de saída do eixo do parafuso pode diferir do ápice no eixo do colo. São referências diferentes.', conferir: true },
    { rot: 'TAD simulada', plano: `${n1(pl.tadPlanoMm, 0)} mm simulados (perfil suposto igual à AP)`, pos: 'Indisponível. Faltam o perfil e o ápice anatômico na AP.',
      nota: 'Baumgaertner 1995, p. 1058. Sem comparação com o corte neste caso.', fonte: 'Baumgaertner 1995', conferir: true },
    { rot: 'Posição na cabeça (AP, Cleveland)', plano: 'central (alvo centro-centro)', pos: `${zonaTxt}; eixo ${n1(Math.abs(pos.desvioDoCentroMm))} mm ${pos.desvioDoCentroMm >= 0 ? 'acima' : 'abaixo'} do centro`,
      nota: 'terços da cabeça pela distância do eixo ao centro (Cleveland e Bosworth); o perfil não existe aqui', conferir: true },
    { rot: 'Ângulo do implante', plano: `${pl.anguloGraus}°`, pos: `${n1(pos.anguloParafusoHasteGraus)}° entre parafuso e haste`,
      nota: 'Ângulo projetado na AP. A rotação interfere na leitura.', conferir: true },
    { rot: 'Ângulo cervicodiafisário', plano: `${n1(pl.ccdSaoGraus)}° no lado são e ${n1(pl.ccdFraturaGraus)}° no fraturado`, pos: `${n1(pos.ccdContraGraus)}° no lado são. Faltam os marcos do colo operado.`,
      nota: 'Compare apenas projeções equivalentes. Wilson et al. (2011, p. 375) encontraram limites de concordância de ±6° entre observadores.', conferir: true },
    { rot: 'Qualidade da redução (AP)', plano: 'Referência do colo no lado são', pos: 'Sem classificação da redução.',
      nota: 'Faltam o eixo do colo operado, a leitura do contato medial e o perfil (Mao et al., 2019, tabelas I e II).', conferir: true },
  ]
}

/** Apenas o caso do autor tem padrão pertrocantérico conhecido. Não classificar uma imagem nova pela medida. */
export function sugestaoAO(lwtMm: number | null) {
  const limite = REFERENCIAS_FEMUR_PROXIMAL.paredeLateralHsuMm.valor
  const fonte = 'AO/OTA 2018, Ratanakornphan et al. (2024), figuras 1 e 3 e tabela 1'
  const fim = ' Confira o perfil e a direção do traço. O padrão A3 é intertrocantérico, por exemplo reverso ou transverso. Cruzar a parede lateral por si só não o define.'
  if (lwtMm === null || !Number.isFinite(lwtMm) || lwtMm <= 0) {
    return { codigo: null, selo: 'conferir', fonte, porque: 'Sem espessura válida para distinguir A1 de A2. Confira a calibração da AP e a marcação do traço.' + fim }
  }
  const fina = lwtMm <= limite
  const parede = fina
    ? 'Parede de 20,5 mm ou menos, compatível com A2 neste padrão pertrocantérico multifragmentar.'
    : 'Parede acima de 20,5 mm, compatível com A1 se estiver íntegra. O fragmento do trocânter menor também pode ocorrer em A1.3.'
  return { codigo: fina ? '31-A2' : '31-A1', selo: 'conferir', fonte, porque: parede + fim }
}
