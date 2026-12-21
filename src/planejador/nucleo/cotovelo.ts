/**
 * Cotovelo (cabeça do rádio, coronoide, Monteggia): funções puras de medida na AP e no perfil, definidas só pelos
 * pontos marcados. Degrau e afastamento articular reaproveitam `degrauEGap` do rádio distal (sem recalcular).
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPx` em mm por px (NaN sem calibração). Entrada degenerada
 * devolve NaN (ou null), nunca lança.
 *
 * Fontes (todas a conferir; nenhum valor é conduta):
 * - ST59: Storen G. Traumatic dislocation of the radial head as an isolated lesion in children. Acta Chir Scand
 *   1959;116:144-147 (alinhamento a conferir nas duas incidências).
 * - MA54: Mason ML. Some observations on fractures of the head of the radius with a review of one hundred cases. Br J
 *   Surg 1954;42:123-132 (tipos I a III); a modificação com "mais de 2 mm e mais de 30% da cabeça" no tipo II é a
 *   de Broberg e Morrey (Rockwood e Green, cap. da cabeça do rádio).
 * - RM89: Regan W, Morrey B. Fractures of the coronoid process of the ulna. J Bone Joint Surg Am 1989;71:1348-1354
 *   (tipo I: ponta; II: até 50% da altura; III: mais de 50%).
 * - RG: Rockwood and Green's Fractures in Adults, cap. da cabeça do rádio (degrau de 2 mm como limite citado).
 */
import { ajustarCirculo, distanciaComSinal, dist, norma, sub, type Vec } from './geometria'
import { degrauEGap } from './radioDistal'

export { degrauEGap }

const NAO_NUM = Number.NaN

/** Referências citadas (a conferir com o Tales). */
export const REFERENCIAS_COTOVELO = {
  radiocapitelar: { fonte: 'Kunkel et al. 2011, p. 628–632 · em crianças sem lesão, 5% das linhas ficaram fora do capítulo (κ 0,40 a 0,75). Confira o perfil e a rotação', revisado: false },
  degrauCabecaRadioMm: { valor: 2, fonte: 'Mason modificado por Broberg e Morrey (Rockwood e Green): desvio acima de 2 mm', revisado: false },
  superficieCabecaRadioPct: { valor: 30, fonte: 'Mason modificado por Broberg e Morrey (Rockwood e Green): fragmento acima de 30% da cabeça', revisado: false },
  coronoideReganMorreyPct: { valor: 50, fonte: 'Regan e Morrey 1989 (II até 50% da altura; III acima de 50%)', revisado: false },
} as const

/**
 * Linha radiocapitelar: a reta pelo eixo do colo e da diáfise proximal do rádio (dois pontos) contra o centro do
 * capítulo (círculo pelos pontos da borda). `desvioMm`: distância do centro do capítulo à reta; `fracaoRaio`: a mesma
 * distância em raios do capítulo (até 1 = a reta ainda cruza o capítulo). null se o eixo é nulo ou o círculo falha.
 */
export function linhaRadiocapitelar(
  eixoProx: Vec,
  eixoDist: Vec,
  bordaCapitulo: Vec[],
  mmPx: number,
): { centro: Vec; raio: number; desvioPx: number; desvioMm: number; fracaoRaio: number; cruza: boolean } | null {
  if (!(norma(sub(eixoDist, eixoProx)) > 0) || bordaCapitulo.length < 3) return null
  let c
  try {
    c = ajustarCirculo(bordaCapitulo)
  } catch {
    return null
  }
  if (!(c.raio > 0) || !Number.isFinite(c.raio)) return null
  const d = Math.abs(distanciaComSinal(c.centro, eixoProx, eixoDist))
  return { centro: c.centro, raio: c.raio, desvioPx: d, desvioMm: d * mmPx, fracaoRaio: d / c.raio, cruza: d <= c.raio }
}

/** Razão linear projetada, sem estimar a área da superfície articular (largura do fragmento ÷ diâmetro da cabeça). */
export function fracaoSuperficie(fragA: Vec, fragB: Vec, cabecaA: Vec, cabecaB: Vec): number {
  const d = dist(cabecaA, cabecaB)
  return d > 0 ? (100 * dist(fragA, fragB)) / d : NAO_NUM
}

/**
 * Altura do fragmento do coronoide em % da altura do coronoide (Regan e Morrey): as alturas são as distâncias à reta
 * da base do coronoide (dois pontos). Altura do coronoide = da ponta à base; o fragmento vai da ponta ao traço.
 */
export function alturaCoronoide(
  baseA: Vec,
  baseB: Vec,
  ponta: Vec,
  traco: Vec,
  mmPx: number,
): { alturaMm: number; fragmentoMm: number; pct: number } {
  if (!(norma(sub(baseB, baseA)) > 0)) return { alturaMm: NAO_NUM, fragmentoMm: NAO_NUM, pct: NAO_NUM }
  const hp = distanciaComSinal(ponta, baseA, baseB)
  const h = Math.abs(hp)
  const ht = Math.sign(hp) * distanciaComSinal(traco, baseA, baseB)
  // O traço precisa estar entre a ponta e a base. Espelhar ou truncar mascararia o erro.
  const frag = h > 0 && ht >= 0 && ht <= h ? h - ht : NAO_NUM
  return { alturaMm: h * mmPx, fragmentoMm: frag * mmPx, pct: h > 0 ? (100 * frag) / h : NAO_NUM }
}
