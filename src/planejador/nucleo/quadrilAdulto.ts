/**
 * Quadril adulto na AP da bacia (displasia e impacto): cobertura da cabeça e inclinação do teto. Funções puras,
 * definidas só pelos pontos marcados. O centro-borda (Wiberg) e o Sharp NÃO são recalculados aqui: vêm de
 * `avaliar()` (plano.ts), o mesmo cálculo da ATQ; este arquivo só monta o plano com os marcos e lê o resultado.
 *
 * Convenções: pontos em px da imagem (y para baixo). Ângulos em graus. Entrada degenerada devolve NaN, nunca lança.
 * "Horizontal" é a linha das lágrimas (pontos inferiores); "cranial" é o lado dela em que está a cabeça (ou o teto),
 * então a imagem pode estar espelhada.
 *
 * Fontes (todas a conferir; nenhum valor é conduta):
 * - WI39: Wiberg G. Studies on dysplastic acetabula and congenital subluxation of the hip joint. Acta Chir Scand
 *   1939;83(Suppl 58) (centro-borda: abaixo de 20° displasia, 20 a 25° limítrofe).
 * - SH61: Sharp IK. Acetabular dysplasia: the acetabular angle. J Bone Joint Surg Br 1961;43:268-272 (acima de 45°).
 * - TO76: Tönnis D. Normal values of the hip joint for the evaluation of X-rays in children and adults. Clin Orthop
 *   1976;119:39-47 (índice do teto: 0 a 10° normal; acima de 10° displasia; abaixo de 0° sobrecobertura).
 * - HH84: Heyman CH, Herndon CH. Legg-Perthes disease: a method for the measurement of the roentgenographic result.
 *   J Bone Joint Surg Am 1950;32:767 (índice de extrusão); no adulto, abaixo de 25% citado por Clohisy et al.,
 *   J Bone Joint Surg Am 2008;90(Suppl 4):47 (a conferir).
 * - NO02: Nötzli HP et al. The contour of the femoral head-neck junction as a predictor for the risk of anterior
 *   impingement. J Bone Joint Surg Br 2002;84:556-560 (método original em ressonância. Para o corte, ver van Klij 2020).
 * - RE99: Reynolds D, Lucas J, Klaue K. Retroversion of the acetabulum. J Bone Joint Surg Br 1999;81:281-288 (sinal
 *   do cruzamento).
 */
import { ajustarCirculo, anguloEntre, cruz, norma, ponto, sub, type Vec } from './geometria'
import { avaliar, planoVazio } from './plano'

const NAO_NUM = Number.NaN

/** Referências citadas (a conferir). */
export const REFERENCIAS_QUADRIL_ADULTO = {
  wibergGraus: { displasia: 20, limitrofe: 25, fonte: 'Campbell 15ª ed., p. 359–361, até o fim do teto de carga', revisado: false },
  sharpGraus: { max: 45, fonte: 'Sharp 1961, p. 268–272. Campbell 15ª ed., p. 2205, cita 42°. Confira a borda óssea', revisado: false },
  tonnisGraus: { min: 0, max: 10, fonte: 'Campbell 15ª ed., p. 361, 0 a 10°', revisado: false },
  extrusaoPct: { max: 25, fonte: 'Boel et al. 2024, fig. 2G e tab. 3 (extrusão óssea a partir de 25%)', revisado: false },
  alfaGraus: { minCame: 60, fonte: 'van Klij et al., 2020, p. 1. A partir de 60°, morfologia tipo came', revisado: false },
} as const

function unitario(v: Vec): Vec | null {
  const n = norma(v)
  return n > 0 && Number.isFinite(n) ? { x: v.x / n, y: v.y / n } : null
}

// Três pontos repetidos ou colineares podem deixar um resíduo numérico no ajuste.
// Verificar a área antes do ajuste evita devolver um centro espúrio.
export function arcoFemoralValido(pts: Vec[]): boolean {
  if (pts.length < 3 || !pts.every(p => p && Number.isFinite(p.x) && Number.isFinite(p.y))) return false
  const a = pts[0], b = pts.find(p => p.x !== a.x || p.y !== a.y)
  return !!b && pts.some(p => cruz(sub(b, a), sub(p, a)) !== 0)
}

export interface MarcosCobertura {
  /** ponto inferior de cada lágrima (direita e esquerda do paciente) */
  lagrimaD: Vec
  lagrimaE: Vec
  /** três ou mais pontos na borda de cada cabeça femoral */
  cabecaD: Vec[]
  cabecaE: Vec[]
  /** borda lateral do teto (sourcil) de cada lado */
  bordaD: Vec
  bordaE: Vec
  /** Extremos ósseos para Sharp, independentes do fim da zona de carga. */
  ossoD?: Vec
  ossoE?: Vec
}

/**
 * Centro-borda de Wiberg e ângulo de Sharp dos dois lados, lidos de `avaliar()` (plano.ts): o mesmo cálculo da ATQ.
 * Wiberg positivo = a borda está lateral à vertical pelo centro. NaN onde a avaliação não sai.
 */
export function wibergESharp(m: MarcosCobertura): { D: { wiberg: number; sharp: number }; E: { wiberg: number; sharp: number } } {
  const p = planoVazio()
  p.marcos = {
    lagrimaD: m.lagrimaD, lagrimaE: m.lagrimaE,
    D: { bordaCabeca: m.cabecaD, bordaLateralAcetabulo: m.bordaD },
    E: { bordaCabeca: m.cabecaE, bordaLateralAcetabulo: m.bordaE },
  }
  const a = avaliar(p)
  // Preserva a convenção anterior para chamadores sem pontos ósseos independentes.
  if (m.ossoD) p.marcos.D.bordaLateralAcetabulo = m.ossoD
  if (m.ossoE) p.marcos.E.bordaLateralAcetabulo = m.ossoE
  const osseo = m.ossoD || m.ossoE ? avaliar(p) : a
  const ler = (l: 'D' | 'E') => ({ wiberg: arcoFemoralValido(l === 'D' ? m.cabecaD : m.cabecaE) ? a.pre[l].wibergGraus ?? NAO_NUM : NAO_NUM, sharp: osseo.pre[l].sharpGraus ?? NAO_NUM })
  return { D: ler('D'), E: ler('E') }
}

/**
 * Índice do teto de Tönnis: ângulo entre a horizontal (paralela à linha das lágrimas) e a reta do ponto medial da
 * zona esclerótica do teto (sourcil) à sua borda lateral. Positivo = a borda lateral está mais cranial que o ponto
 * medial (teto subindo para fora, displasia); negativo = descendo (sobrecobertura). Cranial = o lado da linha das
 * lágrimas em que está o ponto medial do teto. NaN se a linha ou a reta são nulas ou o teto está sobre a linha.
 */
export function indiceTonnis(sourcilMedial: Vec, bordaLateral: Vec, lagrimaA: Vec, lagrimaB: Vec): number {
  const h = unitario(sub(lagrimaB, lagrimaA))
  const r = sub(bordaLateral, sourcilMedial)
  if (!h || !(norma(r) > 0)) return NAO_NUM
  const ladoTeto = cruz(h, sub(sourcilMedial, lagrimaA))
  if (!(Math.abs(ladoTeto) > 0) || !Number.isFinite(ladoTeto)) return NAO_NUM
  // componente "para cima" (para o lado do teto) e componente horizontal da reta
  const subida = Math.sign(ladoTeto) * cruz(h, r)
  const lateral = Math.abs(ponto(h, r))
  return (Math.atan2(subida, lateral) * 180) / Math.PI
}

/**
 * Índice de extrusão da cabeça (%): parte da largura da cabeça lateral à borda lateral do teto ÷ largura da cabeça,
 * medidas ao longo da linha das lágrimas. 0 = coberta; 100 = toda descoberta. O lado lateral é o da borda lateral da
 * cabeça. NaN se a cabeça tem largura nula na horizontal.
 */
export function indiceExtrusao(cabecaMedial: Vec, cabecaLateral: Vec, bordaLateral: Vec, lagrimaA: Vec, lagrimaB: Vec): number {
  const h = unitario(sub(lagrimaB, lagrimaA))
  if (!h) return NAO_NUM
  const larg = ponto(sub(cabecaLateral, cabecaMedial), h)
  if (!(Math.abs(larg) > 0) || !Number.isFinite(larg)) return NAO_NUM
  const lat = larg > 0 ? h : { x: -h.x, y: -h.y }
  const fora = ponto(sub(cabecaLateral, bordaLateral), lat)
  return Math.min(100, Math.max(0, (fora / Math.abs(larg)) * 100))
}

/**
 * Ângulo alfa de Nötzli: no centro da cabeça (círculo ajustado a três ou mais pontos da borda), entre o eixo do colo
 * (centro ao meio do colo, na parte mais estreita) e a reta ao ponto onde o contorno da cabeça e do colo sai do
 * círculo. 0 a 180. NaN com menos de três pontos, círculo degenerado ou reta nula.
 */
export function anguloAlfa(bordaCabeca: Vec[], meioColo: Vec, saidaDoCirculo: Vec): number {
  if (!arcoFemoralValido(bordaCabeca)) return NAO_NUM
  let c: Vec
  try {
    c = ajustarCirculo(bordaCabeca).centro
  } catch {
    return NAO_NUM
  }
  const a = sub(meioColo, c)
  const b = sub(saidaDoCirculo, c)
  if (!(norma(a) > 0) || !(norma(b) > 0) || ![c.x, c.y].every(Number.isFinite)) return NAO_NUM
  return anguloEntre(a, b)
}

/**
 * Índice de extrusão a partir dos pontos da borda da cabeça (o mesmo círculo do Wiberg): as bordas medial e lateral
 * são o centro ± o raio ao longo da linha das lágrimas; lateral = para longe da lágrima do mesmo lado. NaN com menos
 * de três pontos, círculo degenerado ou linha nula.
 */
export function indiceExtrusaoCirculo(bordaCabeca: Vec[], bordaLateral: Vec, lagrimaMesmoLado: Vec, lagrimaOutroLado: Vec): number {
  const h = unitario(sub(lagrimaOutroLado, lagrimaMesmoLado))
  if (!h || !bordaLateral || !arcoFemoralValido(bordaCabeca)) return NAO_NUM
  let c: Vec, r: number
  try {
    const k = ajustarCirculo(bordaCabeca)
    c = k.centro
    r = k.raio
  } catch {
    return NAO_NUM
  }
  if (!(r > 0) || !Number.isFinite(r)) return NAO_NUM
  const s = ponto(sub(c, lagrimaMesmoLado), h) >= 0 ? 1 : -1
  const lat = { x: h.x * s, y: h.y * s }
  return indiceExtrusao({ x: c.x - lat.x * r, y: c.y - lat.y * r }, { x: c.x + lat.x * r, y: c.y + lat.y * r }, bordaLateral, lagrimaMesmoLado, lagrimaOutroLado)
}
