import { dist, ponto, sub, unit, vec, type Vec } from './geometria'

/**
 * Forma do canal femoral proximal na AP: Canal Flare Index (Noble 1988) e razão canal-calcar
 * (Dorr 1993). Funções puras; recebem pontos em px e devolvem razões sem unidade (não dependem
 * de calibração) mais larguras em px. A largura é a projeção da corda (borda medial → borda
 * lateral do endósteo) sobre a perpendicular ao eixo femoral, então não depende de a pessoa ter
 * marcado os dois pontos exatamente no mesmo nível.
 *
 * Fontes:
 *  - Noble PC, Alexander JW, Lindahl LJ, et al. The anatomic basis of femoral component design.
 *    Clin Orthop Relat Res 1988;235:148-165. CFI = largura do canal 20 mm acima do centro do
 *    trocânter menor ÷ largura no istmo. Fêmur normal: 3,0 a 4,7; "cano de chaminé" < 3,0;
 *    "taça de champanhe" > 4,7.
 *  - Dorr LD, Faugere MC, Mackel AM, et al. Structural and cellular assessment of bone quality
 *    of proximal femur. Bone 1993;14:231-242. Razão canal-calcar = largura do canal 10 cm abaixo
 *    do meio do trocânter menor ÷ largura no meio do trocânter menor.
 */

export const NIVEL_NOBLE_MM = 20 // acima do centro do trocânter menor
export const NIVEL_DORR_MM = 100 // abaixo do centro do trocânter menor

export const FAIXA_NOBLE = { chamineAte: 3.0, champanheDe: 4.7 } as const
/**
 * Pontos de corte da razão canal-calcar, como são reproduzidos na literatura (A < 0,5; B 0,5-0,75;
 * C > 0,75). ATENÇÃO: não foi possível conferir estes números no texto de Dorr 1993 durante o
 * desenvolvimento; tratar como referência educacional até a conferência na fonte primária.
 */
export const FAIXA_DORR = { aAte: 0.5, cDe: 0.75 } as const

export type ClasseNoble = 'chamine' | 'normal' | 'champanhe'
export type TipoDorr = 'A' | 'B' | 'C'

export interface ParCanal {
  medial?: Vec
  lateral?: Vec
}

/** Largura (px) do canal entre dois pontos do endósteo, perpendicular ao eixo. */
export function larguraCanalPx(a: Vec, b: Vec, eixoDir: Vec): number {
  const u = unit(eixoDir)
  const n = vec(-u.y, u.x)
  return Math.abs(ponto(sub(b, a), n))
}

/** Posição (px) do ponto médio do par ao longo do eixo, a partir de `ref`; + = distal. */
export function nivelAoLongoDoEixoPx(a: Vec, b: Vec, ref: Vec, eixoDir: Vec): number {
  const u = unit(eixoDir)
  const meio = vec((a.x + b.x) / 2, (a.y + b.y) / 2)
  return ponto(sub(meio, ref), u)
}

export function canalFlareIndex(larguraAcima: number, larguraIstmo: number): number {
  if (!(larguraIstmo > 0)) throw new Error('Largura do istmo deve ser positiva')
  return larguraAcima / larguraIstmo
}

export function razaoCanalCalcar(larguraAbaixo: number, larguraTm: number): number {
  if (!(larguraTm > 0)) throw new Error('Largura no trocânter menor deve ser positiva')
  return larguraAbaixo / larguraTm
}

export function classificarNoble(cfi: number): ClasseNoble {
  return cfi < FAIXA_NOBLE.chamineAte ? 'chamine' : cfi > FAIXA_NOBLE.champanheDe ? 'champanhe' : 'normal'
}

export function classificarDorr(razao: number): TipoDorr {
  return razao < FAIXA_DORR.aAte ? 'A' : razao > FAIXA_DORR.cDe ? 'C' : 'B'
}

export const NOME_NOBLE: Record<ClasseNoble, string> = {
  chamine: 'cano de chaminé (< 3,0)',
  normal: 'normal (3,0 a 4,7)',
  champanhe: 'taça de champanhe (> 4,7)',
}

export interface MarcosCanal {
  trocanterMenor?: Vec
  eixoProximal?: Vec
  eixoDistal?: Vec
  canalAcimaM?: Vec
  canalAcimaL?: Vec
  canalTmM?: Vec
  canalTmL?: Vec
  canalIstmoM?: Vec
  canalIstmoL?: Vec
  canalAbaixoM?: Vec
  canalAbaixoL?: Vec
}

export interface ResultadoCanal {
  /** larguras em mm (calibrada) ou px; a unidade vem de `mmPorPx` (1 = px) */
  larguraAcima?: number
  larguraTm?: number
  larguraIstmo?: number
  larguraAbaixo?: number
  /** nível (mm, ou px) do ponto médio de cada par em relação ao centro do trocânter menor; + = distal */
  nivelAcima?: number
  nivelAbaixo?: number
  cfi?: number
  noble?: ClasseNoble
  razaoCanalCalcar?: number
  dorr?: TipoDorr
  alertas: string[]
}

/** Calcula CFI e razão canal-calcar com o que estiver marcado. `mmPorPx` = 1 trata tudo em px. */
export function avaliarCanal(m: MarcosCanal, mmPorPx: number, calibrada: boolean): ResultadoCanal {
  const r: ResultadoCanal = { alertas: [] }
  if (!m.eixoProximal || !m.eixoDistal) return r
  const eixo = sub(m.eixoDistal, m.eixoProximal)
  if (dist(m.eixoDistal, m.eixoProximal) === 0) return r
  const larg = (a?: Vec, b?: Vec) => (a && b ? larguraCanalPx(a, b, eixo) * mmPorPx : undefined)
  const nivel = (a?: Vec, b?: Vec) => (a && b && m.trocanterMenor ? nivelAoLongoDoEixoPx(a, b, m.trocanterMenor, eixo) * mmPorPx : undefined)
  r.larguraAcima = larg(m.canalAcimaM, m.canalAcimaL)
  r.larguraTm = larg(m.canalTmM, m.canalTmL)
  r.larguraIstmo = larg(m.canalIstmoM, m.canalIstmoL)
  r.larguraAbaixo = larg(m.canalAbaixoM, m.canalAbaixoL)
  r.nivelAcima = nivel(m.canalAcimaM, m.canalAcimaL)
  r.nivelAbaixo = nivel(m.canalAbaixoM, m.canalAbaixoL)
  if (r.larguraAcima !== undefined && r.larguraIstmo) {
    r.cfi = canalFlareIndex(r.larguraAcima, r.larguraIstmo)
    r.noble = classificarNoble(r.cfi)
  }
  if (r.larguraAbaixo !== undefined && r.larguraTm) {
    r.razaoCanalCalcar = razaoCanalCalcar(r.larguraAbaixo, r.larguraTm)
    r.dorr = classificarDorr(r.razaoCanalCalcar)
  }
  if (calibrada) {
    if (r.nivelAcima !== undefined && Math.abs(r.nivelAcima + NIVEL_NOBLE_MM) > 5)
      r.alertas.push(`Largura "acima" medida ${Math.abs(r.nivelAcima).toFixed(0)} mm ${r.nivelAcima < 0 ? 'acima' : 'abaixo'} do trocânter menor; Noble usa 20 mm acima.`)
    if (r.nivelAbaixo !== undefined && Math.abs(r.nivelAbaixo - NIVEL_DORR_MM) > 10)
      r.alertas.push(`Largura "abaixo" medida ${r.nivelAbaixo.toFixed(0)} mm abaixo do trocânter menor; Dorr usa 100 mm (10 cm). A razão fica superestimada se o nível for mais proximal.`)
  }
  return r
}
