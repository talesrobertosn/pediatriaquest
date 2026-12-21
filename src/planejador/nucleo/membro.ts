/**
 * Alinhamento do membro inferior em AP panorâmica (ortostatismo).
 *
 * Tudo em px da imagem; distâncias convertidas por mmPorPx. O lado medial é
 * definido pelos próprios pontos marcados (borda medial e lateral do planalto),
 * e não por uma suposição de orientação da imagem: funciona com a imagem
 * espelhada, girada ou com o membro de qualquer lado.
 *
 * Convenções (Paley, "Principles of Deformity Correction", e MacDessi 2021 para
 * aHKA/JLO/CPAK). Todas as funções devolvem graus e documentam o sinal:
 *  - mLDFA: ângulo LATERAL entre o eixo mecânico do fêmur e a linha articular
 *    femoral distal. Normal ≈ 87° (85–90).
 *  - mMPTA: ângulo MEDIAL entre o eixo mecânico da tíbia e a linha articular
 *    tibial proximal. Normal ≈ 87° (85–90).
 *  - aLDFA: igual ao mLDFA, com o eixo ANATÔMICO do fêmur. Normal ≈ 81°.
 *  - JLCA: ângulo entre as linhas articulares femoral e tibial. Sinal: POSITIVO
 *    quando as linhas convergem para o lado MEDIAL (padrão do varo com perda
 *    de cartilagem medial). Nejima et al. (2022), métodos.
 *  - HKA: ângulo entre os eixos mecânicos do fêmur e da tíbia, em duas formas:
 *      hka180 → 180° neutro, < 180° varo, > 180° valgo;
 *      desvioHka → 0 neutro, NEGATIVO varo, positivo valgo.
 *  - MAD: distância do centro do joelho ao eixo mecânico do membro (quadril →
 *    tornozelo). POSITIVO quando o eixo passa MEDIAL ao centro do joelho.
 *  - aHKA = mMPTA − mLDFA (negativo = varo constitucional).
 *  - JLO = mMPTA + mLDFA (< 180 ápice distal, > 180 ápice proximal).
 *  - CPAK: aHKA em 3 faixas (varo < −2; neutro −2..2; valgo > 2) × JLO em 3
 *    faixas (ápice distal < 177; neutro 177..183; ápice proximal > 183) = tipos I–IX.
 *  - Razão da linha de carga (WBL): ponto onde o eixo mecânico cruza a linha do
 *    planalto, em % da largura medida a partir da borda MEDIAL (0% medial, 100% lateral).
 */
import { anguloEntre, cruz, dist, intersecao, ponto, sub, unit, type Vec } from './geometria'

export interface MarcosMembro {
  /** Centro da cabeça femoral. */
  quadril: Vec
  /** Centro do joelho no fêmur (meio da incisura / centro dos côndilos). */
  joelhoFemur: Vec
  /** Centro do joelho na tíbia (meio das espinhas). Se ausente, usa joelhoFemur. */
  joelhoTibia?: Vec
  /** Centro do tornozelo (meio do pilão / do tálus). */
  tornozelo: Vec
  /** Pontos mais distais dos côndilos femorais (linha articular femoral). */
  condiloMedial: Vec
  condiloLateral: Vec
  /** Bordas do planalto tibial (linha articular tibial). */
  planaltoMedial: Vec
  planaltoLateral: Vec
  /** Eixo anatômico do fêmur (2 pontos no meio da diáfise), opcional. */
  femurAnatomicoProximal?: Vec
  femurAnatomicoDistal?: Vec
}

export interface Alinhamento {
  mLDFA: number
  mMPTA: number
  aLDFA?: number
  JLCA: number
  hka180: number
  desvioHka: number
  madPx: number
  madMm?: number
  aHKA: number
  JLO: number
  cpak: { tipo: number; faixaAHKA: 'varo' | 'neutro' | 'valgo'; faixaJLO: 'apice-distal' | 'neutro' | 'apice-proximal' }
  wblPct: number
}

/** Direção medial do joelho, tirada dos marcos do planalto. */
export function direcaoMedial(m: MarcosMembro): Vec {
  return unit(sub(m.planaltoMedial, m.planaltoLateral))
}

export function mLDFA(m: MarcosMembro): number {
  // eixo mecânico do fêmur apontando proximal × linha articular apontando lateral
  return anguloEntre(sub(m.quadril, m.joelhoFemur), sub(m.condiloLateral, m.condiloMedial))
}

export function aLDFA(m: MarcosMembro): number | undefined {
  if (!m.femurAnatomicoProximal || !m.femurAnatomicoDistal) return undefined
  return anguloEntre(sub(m.femurAnatomicoProximal, m.femurAnatomicoDistal), sub(m.condiloLateral, m.condiloMedial))
}

export function mMPTA(m: MarcosMembro, tornozelo = m.tornozelo): number {
  const kt = m.joelhoTibia ?? m.joelhoFemur
  // eixo mecânico da tíbia apontando distal × linha articular apontando medial
  return anguloEntre(sub(tornozelo, kt), sub(m.planaltoMedial, m.planaltoLateral))
}

/** JLCA com sinal: positivo se as linhas convergem para o lado medial. */
export function JLCA(m: MarcosMembro): number {
  const f = unit(sub(m.condiloMedial, m.condiloLateral))
  const t = unit(sub(m.planaltoMedial, m.planaltoLateral))
  const g = anguloEntre(f, t)
  // A abertura é angular. A distância entre os pontos de cada lado também
  // varia com a largura dos ossos e com a translação entre as articulações.
  const distal = sub(m.tornozelo, m.joelhoTibia ?? m.joelhoFemur)
  return cruz(f, t) * cruz(f, distal) > 0 ? -g : g
}

/** Posição do joelho em relação ao eixo mecânico: + se o eixo passa medial ao joelho. */
export function madPx(m: MarcosMembro, tornozelo = m.tornozelo): number {
  const centro = m.joelhoTibia ?? m.joelhoFemur
  const d = unit(sub(tornozelo, m.quadril))
  const rel = sub(centro, m.quadril)
  // Módulo da perpendicular à reta quadril–tornozelo. O planalto apenas
  // orienta o sinal, pois projetar a distância nele encurta o MAD se for oblíquo.
  return -cruz(d, rel) * Math.sign(cruz(d, direcaoMedial(m))) + 0
}

export function hka(m: MarcosMembro, tornozelo = m.tornozelo): { hka180: number; desvio: number } {
  const kt = m.joelhoTibia ?? m.joelhoFemur
  // ângulo de desvio entre o prolongamento do eixo femoral e o eixo tibial
  const desvioAbs = anguloEntre(sub(m.joelhoFemur, m.quadril), sub(tornozelo, kt))
  // O HKA depende só da orientação dos dois eixos mecânicos. O MAD
  // pode mudar de lado por translação quando os centros não coincidem.
  const femur = sub(m.joelhoFemur, m.quadril)
  const varo = cruz(femur, sub(tornozelo, kt)) * cruz(femur, direcaoMedial(m)) > 0
  const desvio = varo ? -desvioAbs : desvioAbs
  return { hka180: 180 + desvio, desvio }
}

/** Interseção do eixo mecânico com a linha do planalto, em % a partir da borda medial. */
export function wblPct(m: MarcosMembro, tornozelo = m.tornozelo): number {
  const u = sub(tornozelo, m.quadril)
  const v = sub(m.planaltoLateral, m.planaltoMedial)
  const x = intersecao(m.quadril, u, m.planaltoMedial, v)
  if (!x) return NaN
  return (ponto(sub(x, m.planaltoMedial), unit(v)) / dist(m.planaltoMedial, m.planaltoLateral)) * 100
}

export function classificarCPAK(aHKA: number, JLO: number): Alinhamento['cpak'] {
  const faixaAHKA = aHKA < -2 ? 'varo' : aHKA > 2 ? 'valgo' : 'neutro'
  const faixaJLO = JLO < 177 ? 'apice-distal' : JLO > 183 ? 'apice-proximal' : 'neutro'
  const coluna = { varo: 0, neutro: 1, valgo: 2 }[faixaAHKA]
  const linha = { 'apice-distal': 0, neutro: 1, 'apice-proximal': 2 }[faixaJLO]
  return { tipo: linha * 3 + coluna + 1, faixaAHKA, faixaJLO }
}

export function avaliarAlinhamento(m: MarcosMembro, mmPorPx?: number, tornozelo = m.tornozelo): Alinhamento {
  const ldfa = mLDFA(m)
  const mpta = mMPTA(m, tornozelo)
  const h = hka(m, tornozelo)
  const mad = madPx(m, tornozelo)
  const aHKA = mpta - ldfa
  const JLO = mpta + ldfa
  return {
    mLDFA: ldfa,
    mMPTA: mpta,
    aLDFA: aLDFA(m),
    JLCA: JLCA(m),
    hka180: h.hka180,
    desvioHka: h.desvio,
    madPx: mad,
    madMm: mmPorPx ? mad * mmPorPx : undefined,
    aHKA,
    JLO,
    cpak: classificarCPAK(aHKA, JLO),
    wblPct: wblPct(m, tornozelo),
  }
}

// ------------------------------------------------------------------ filme curto (AP de joelho)

export interface MarcosFilmeCurto {
  femurDiafiseProximal: Vec
  femurDiafiseDistal: Vec
  tibiaDiafiseProximal: Vec
  tibiaDiafiseDistal: Vec
  joelhoFemur: Vec
  joelhoTibia: Vec
  condiloMedial: Vec
  condiloLateral: Vec
  planaltoMedial: Vec
  planaltoLateral: Vec
}

/**
 * AP curta de joelho: quadril e tornozelo não aparecem. Converte para
 * MarcosMembro com o eixo mecânico do FÊMUR ESTIMADO girando o eixo anatômico
 * `anguloValgoGraus` para medial (VCA: ângulo entre eixo anatômico e mecânico
 * do fêmur, parâmetro do usuário; costuma-se usar 5–7° [CONFERIR nota 12]) e o
 * eixo mecânico da TÍBIA aproximado pelo eixo anatômico (no filme curto é a
 * melhor aproximação disponível). Os pontos "quadril" e "tornozelo" devolvidos
 * são VIRTUAIS, a 450/380 unidades, só para direção. HKA e MAD derivados disso
 * são estimativas e não substituem a panorâmica em carga.
 */
export function marcosDeFilmeCurto(f: MarcosFilmeCurto, anguloValgoGraus: number): MarcosMembro & { aLDFA: number; aFTA: number } {
  const medial = unit(sub(f.planaltoMedial, f.planaltoLateral))
  const sobe = unit(sub(f.femurDiafiseProximal, f.femurDiafiseDistal))
  const desce = unit(sub(f.tibiaDiafiseDistal, f.tibiaDiafiseProximal))
  const g = (anguloValgoGraus * Math.PI) / 180
  const c1 = { x: sobe.x * Math.cos(g) - sobe.y * Math.sin(g), y: sobe.x * Math.sin(g) + sobe.y * Math.cos(g) }
  const c2 = { x: sobe.x * Math.cos(-g) - sobe.y * Math.sin(-g), y: sobe.x * Math.sin(-g) + sobe.y * Math.cos(-g) }
  const mec = ponto(c1, medial) > ponto(c2, medial) ? c1 : c2
  const escalaRef = dist(f.condiloMedial, f.condiloLateral)
  const m: MarcosMembro = {
    quadril: { x: f.joelhoFemur.x + mec.x * escalaRef * 6, y: f.joelhoFemur.y + mec.y * escalaRef * 6 },
    joelhoFemur: f.joelhoFemur,
    joelhoTibia: f.joelhoTibia,
    tornozelo: { x: f.joelhoTibia.x + desce.x * escalaRef * 5, y: f.joelhoTibia.y + desce.y * escalaRef * 5 },
    condiloMedial: f.condiloMedial,
    condiloLateral: f.condiloLateral,
    planaltoMedial: f.planaltoMedial,
    planaltoLateral: f.planaltoLateral,
    femurAnatomicoProximal: f.femurDiafiseProximal,
    femurAnatomicoDistal: f.femurDiafiseDistal,
  }
  const aFTA = 180 - anguloEntre(sobe, desce) // ângulo femorotibial anatômico, 180 = alinhado
  return { ...m, aLDFA: aLDFA(m)!, aFTA }
}
