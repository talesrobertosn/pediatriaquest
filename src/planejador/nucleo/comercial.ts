/**
 * Comprimentos comerciais de parafuso: UMA função para todo o planejador (auditoria AB-07, 15/12/2026).
 *
 * Antes, cada módulo arredondava do seu jeito (a 2 mm sem teto, a 1 mm, sem arredondar) e a lista de materiais saía
 * com tamanhos que ninguém consegue pedir (47, 64, 68, 73,5, 107, 113 mm). Agora todo comprimento de parafuso passa
 * por `comprimentoComercial`, com a família do parafuso:
 *
 * - `usual` (cortical, bloqueado, esponjoso de 2,4 a 5,0 mm): de 2 em 2 mm de 10 a 60 mm e de 5 em 5 mm de 65 a
 *   100 mm (o catálogo genérico que o app já usava em placas.ts);
 * - `canulado` (canulados longos de 6,5 a 7,3 mm): de 5 em 5 mm, de 30 a 150 mm;
 * - `cefalico` (parafuso deslizante da DHS e elemento cefálico da haste): de 5 em 5 mm, de 70 a 130 mm.
 *
 * Catálogo genérico, sem marca: os passos e as faixas são regra do modelo, sem fonte, a conferir no catálogo do
 * implante (selo "conferir").
 */

export type FamiliaParafuso = 'usual' | 'canulado' | 'cefalico'
/** `baixo`: o maior que não passa da medida (subcondral, dorsal); `cima`: o menor que cobre a medida (bicortical); `perto`: o mais próximo. */
export type ModoArredondar = 'baixo' | 'cima' | 'perto'

export const ROTULO_COMERCIAL = 'comprimento comercial: regra do modelo, sem fonte (conferir no catálogo)'

const faixa = (de: number, ate: number, passo: number) => Array.from({ length: Math.round((ate - de) / passo) + 1 }, (_, i) => de + i * passo)

/** As listas de cada família (mm, crescentes). */
export const CATALOGO_COMERCIAL: Record<FamiliaParafuso, readonly number[]> = {
  usual: [...faixa(10, 60, 2), ...faixa(65, 100, 5)],
  canulado: faixa(30, 150, 5),
  cefalico: faixa(70, 130, 5),
}

/**
 * O comprimento comercial da família para a medida `mm`. Fora da faixa, o extremo da lista (quem chama avisa com
 * `foraDaFaixaComercial`). NaN ou medida não positiva devolve NaN.
 */
export function comprimentoComercial(mm: number, familia: FamiliaParafuso | readonly number[] = 'usual', modo: ModoArredondar = 'perto'): number {
  if (!Number.isFinite(mm) || mm <= 0) return Number.NaN
  // Uma lista do fabricante prevalece sobre a família genérica. Nunca forçar o extremo de uma lista real.
  const L = typeof familia === 'string' ? CATALOGO_COMERCIAL[familia] : familia
  if (typeof familia !== 'string' && (!L.length || mm < L[0] - 1e-9 || mm > L[L.length - 1] + 1e-9)) return Number.NaN
  if (mm <= L[0]) return L[0]
  if (mm >= L[L.length - 1]) return L[L.length - 1]
  let i = 0
  while (i < L.length - 1 && L[i + 1] <= mm + 1e-9) i++
  const abaixo = L[i], acima = L[Math.min(i + 1, L.length - 1)]
  if (Math.abs(abaixo - mm) < 1e-9) return abaixo
  if (modo === 'baixo') return abaixo
  if (modo === 'cima') return acima
  // empate: o de baixo (não passar da medida)
  return mm - abaixo <= acima - mm ? abaixo : acima
}

/** A medida cai fora da lista da família (o comercial foi travado no extremo). */
export function foraDaFaixaComercial(mm: number, familia: FamiliaParafuso = 'usual'): boolean {
  const L = CATALOGO_COMERCIAL[familia]
  return Number.isFinite(mm) && (mm < L[0] - 1e-9 || mm > L[L.length - 1] + 1e-9)
}

/** O comprimento já é um tamanho da lista da família. */
export function eComercial(mm: number, familia: FamiliaParafuso = 'usual'): boolean {
  return CATALOGO_COMERCIAL[familia].some((v) => Math.abs(v - mm) < 1e-9)
}
