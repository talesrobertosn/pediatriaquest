/**
 * Marcos que ficam SOBRE uma linha (eixo de diáfise, cortical): a posição ao longo da linha é livre (quem marca
 * escolhe "um ponto alto" e "um ponto baixo" da diáfise), só a posição perpendicular à linha conta para a medida.
 * O motor trata esses marcos de outro jeito (encaixe só na direção perpendicular, ver atlas.ts) e a avaliação mede
 * o erro deles perpendicular à linha.
 *
 * Cada entrada: marco -> par de marcos que dá a direção da linha. Pares de eixo (os dois pontos no meio da
 * diáfise) apontam para si mesmos; a cortical lateral usa a direção do eixo da diáfise.
 */
const PARES_DE_EIXO: [string, string][] = [
  ['diafA', 'diafB'], ['diafCA', 'diafCB'], ['eixoA', 'eixoB'], ['eixoLA', 'eixoLB'], ['proxA', 'proxB'], ['distA', 'distB'],
  ['diaA', 'diaB'], ['oDiaA', 'oDiaB'], ['ulA', 'ulB'], ['fA', 'fB'], ['tA', 'tB'],
  ['m1A', 'm1B'], ['m2A', 'm2B'], ['m4A', 'm4B'], ['m5A', 'm5B'], ['f1A', 'f1B'], ['f2A', 'f2B'], ['q5A', 'q5B'],
]
const PARALELOS: [string, [string, string]][] = [['cortLat', ['diafA', 'diafB']]]

export function linhaDoMarco(id: string, ids: Iterable<string>): [string, string] | null {
  const tem = new Set(ids)
  for (const [a, b] of PARES_DE_EIXO) if ((id === a || id === b) && tem.has(a) && tem.has(b)) return [a, b]
  for (const [m, par] of PARALELOS) if (id === m && tem.has(par[0]) && tem.has(par[1])) return par
  return null
}

/** Distância de p à linha que passa por q na direção (b − a). */
export function distPerpendicular(p: { x: number; y: number }, q: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy) || 1
  return Math.abs((p.x - q.x) * dy - (p.y - q.y) * dx) / n
}
