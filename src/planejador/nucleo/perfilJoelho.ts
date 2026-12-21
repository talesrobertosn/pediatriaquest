/**
 * Joelho em perfil: altura patelar (Insall-Salvati, Caton-Deschamps, Blackburne-Peel) e slope tibial
 * posterior. Funções puras sobre pontos em pixels. Os três índices são RAZÕES entre comprimentos da
 * mesma imagem: não dependem de calibração nem de ampliação. O slope é um ângulo.
 *
 * Fontes das faixas de referência (primárias):
 *  - Insall J, Salvati E. Patella position in the normal knee joint. Radiology 1971;101:101-104: 0,8 a 1,2.
 *  - Caton J, Deschamps G, Chambat P, Lerat JL, Dejour H. Les rotules basses. Rev Chir Orthop
 *    1982;68:317-325: 0,6 a 1,2.
 *  - Blackburne JS, Peel TE. A new method of measuring patellar height. J Bone Joint Surg Br
 *    1977;59:241-242: 0,54 a 1,06.
 *  - Slope tibial posterior: sem faixa de normalidade citada aqui (varia com método, eixo e população).
 */
import { cruz, dist, graus, ponto, sub, unit, vec, type Vec } from './geometria'

export const FAIXAS_ALTURA_PATELAR = {
  insallSalvati: { min: 0.8, max: 1.2, fonte: 'Insall e Salvati, 1971, p. 101–104' },
  catonDeschamps: { min: 0.6, max: 1.2, fonte: 'Caton et al., 1982, p. 317–325' },
  blackburnePeel: { min: 0.54, max: 1.06, fonte: 'Blackburne e Peel, 1977, p. 241–242' },
} as const

export interface MarcosPerfil {
  /** polos da maior diagonal da patela (comprimento patelar de Insall-Salvati) */
  patelaSup: Vec
  patelaInf: Vec
  /** extremos da superfície articular da patela (Caton-Deschamps e Blackburne-Peel) */
  articularSup: Vec
  articularInf: Vec
  /** inserção do tendão patelar na tuberosidade da tíbia */
  tuberosidade: Vec
  /** canto anterossuperior da tíbia (Caton-Deschamps) */
  cantoTibia: Vec
  /** linha do planalto tibial, da borda anterior (A) à posterior (P) */
  planaltoA: Vec
  planaltoP: Vec
  /** dois pontos médios da diáfise proximal da tíbia, o primeiro mais proximal */
  eixoProx: Vec
  eixoDist: Vec
}

export interface MedidasPerfil {
  comprimentoTendao: number
  comprimentoPatela: number
  comprimentoArticular: number
  insallSalvati: number
  catonDeschamps: number
  /** positivo = polo inferior acima (proximal) da linha do planalto */
  blackburnePeel: number
  /** graus; positivo = planalto desce para trás em relação à perpendicular ao eixo */
  slopeGraus: number
}

/** Razão a/b; NaN se b for ~0 (marcos coincidentes). */
const razao = (a: number, b: number) => (b < 1e-9 ? NaN : a / b)

/** Insall-Salvati: comprimento do tendão patelar (polo inferior → tuberosidade) / maior diagonal da patela. */
export function insallSalvati(m: Pick<MarcosPerfil, 'patelaSup' | 'patelaInf' | 'tuberosidade'>): number {
  return razao(dist(m.patelaInf, m.tuberosidade), dist(m.patelaSup, m.patelaInf))
}

/** Caton-Deschamps: (polo inferior da superfície articular → canto anterossuperior da tíbia) / superfície articular. */
export function catonDeschamps(m: Pick<MarcosPerfil, 'articularSup' | 'articularInf' | 'cantoTibia'>): number {
  return razao(dist(m.articularInf, m.cantoTibia), dist(m.articularSup, m.articularInf))
}

/**
 * Blackburne-Peel: altura perpendicular do polo inferior da superfície articular acima da linha do planalto
 * (prolongada para a frente) / comprimento da superfície articular. "Acima" é o lado proximal, dado pelo
 * eixo da tíbia; negativo se o polo ficar abaixo da linha.
 */
export function blackburnePeel(m: Pick<MarcosPerfil, 'articularSup' | 'articularInf' | 'planaltoA' | 'planaltoP' | 'eixoProx' | 'eixoDist'>): number {
  if (dist(m.planaltoA, m.planaltoP) < 1e-9 || dist(m.eixoProx, m.eixoDist) < 1e-9) return NaN
  const d = unit(sub(m.planaltoP, m.planaltoA))
  let n = vec(-d.y, d.x)
  if (ponto(n, sub(m.eixoDist, m.eixoProx)) > 0) n = vec(-n.x, -n.y) // n aponta para proximal
  const altura = ponto(sub(m.articularInf, m.planaltoA), n)
  return razao(altura, dist(m.articularSup, m.articularInf))
}

/**
 * Slope tibial posterior: ângulo entre a tangente ao planalto (A→P, anterior→posterior) e a perpendicular
 * ao eixo proximal da tíbia. Positivo quando o planalto desce para trás (P mais distal que A).
 */
export function slopeTibial(m: Pick<MarcosPerfil, 'planaltoA' | 'planaltoP' | 'eixoProx' | 'eixoDist'>): number {
  if (dist(m.planaltoA, m.planaltoP) < 1e-9 || dist(m.eixoProx, m.eixoDist) < 1e-9) return NaN
  const u = unit(sub(m.eixoDist, m.eixoProx))
  const v = sub(m.planaltoP, m.planaltoA)
  return graus(Math.atan2(ponto(v, u), Math.abs(cruz(v, u))))
}

export function medirPerfil(m: MarcosPerfil): MedidasPerfil {
  return {
    comprimentoTendao: dist(m.patelaInf, m.tuberosidade),
    comprimentoPatela: dist(m.patelaSup, m.patelaInf),
    comprimentoArticular: dist(m.articularSup, m.articularInf),
    insallSalvati: insallSalvati(m),
    catonDeschamps: catonDeschamps(m),
    blackburnePeel: blackburnePeel(m),
    slopeGraus: slopeTibial(m),
  }
}

/** Situação do valor frente à faixa publicada (só para os três índices). */
export function situacaoFaixa(v: number, f: { min: number; max: number }): 'dentro' | 'baixa' | 'alta' | 'indefinida' {
  if (!Number.isFinite(v)) return 'indefinida'
  return v < f.min ? 'baixa' : v > f.max ? 'alta' : 'dentro'
}
