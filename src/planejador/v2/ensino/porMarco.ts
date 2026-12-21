/**
 * Ideia 4 da inspiração (rodada 2): correção por ponto anatômico, não só pelo número final. Para cada marco que a
 * pessoa moveu em relação a uma referência (os pontos do exemplo), devolve quanto ESSE marco, sozinho, mudou cada
 * medida: recalcula as mesmas medidas com só aquele marco de volta na referência. Nenhuma fórmula nova: usa a função
 * de medidas do próprio módulo.
 */
import { dist, type Vec } from '../../nucleo/geometria'
import type { Medida } from '../Tela'

export interface Mudanca { rot: string; delta: number; un: string }
export interface PorMarco { marco: string; deslocPx: number; mudancas: Mudanca[] }

/** número de um valor exibido ("+21,2", "65,8", "−3,1"); NaN quando há mais de um número ("107 · 113") ou nenhum */
export function numeroDe(val: string): number {
  if (val.includes('·')) return NaN
  const m = val.replace('−', '-').match(/[-+]?\d+(?:,\d+)?/)
  return m ? Number(m[0].replace(',', '.')) : NaN
}

export function contribuicoesPorMarco(atual: Record<string, Vec>, referencia: Record<string, Vec>, calcular: (p: Record<string, Vec>) => Medida[],
  limiarPx = 3, minimo = 0.5): PorMarco[] {
  const ler = (ms: Medida[]) => new Map(ms.filter((m) => typeof m.rot === 'string').map((m) => [m.rot as string, { v: numeroDe(m.val), un: m.un ?? '' }]))
  const agora = ler(calcular(atual))
  const saida: PorMarco[] = []
  for (const k of Object.keys(referencia)) {
    if (!atual[k]) continue
    const d = dist(atual[k], referencia[k])
    if (!(d > limiarPx)) continue
    const sem = ler(calcular({ ...atual, [k]: referencia[k] }))
    const mudancas: Mudanca[] = []
    for (const [rot, x] of agora) {
      const y = sem.get(rot)
      if (!y || !Number.isFinite(x.v) || !Number.isFinite(y.v)) continue
      const delta = x.v - y.v
      if (Math.abs(delta) >= minimo) mudancas.push({ rot, delta, un: x.un })
    }
    if (mudancas.length) saida.push({ marco: k, deslocPx: d, mudancas: mudancas.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)) })
  }
  return saida.sort((a, b) => Math.abs(b.mudancas[0].delta) - Math.abs(a.mudancas[0].delta))
}

/**
 * Modo prova (ideia 8 da inspiração, rodada 2): a pessoa marca sozinha e depois compara com os pontos do exemplo.
 * O "gabarito" é a marcação do exemplo, não uma verdade validada. Só distâncias e diferenças: nenhuma nota.
 */
export interface DistMarco { marco: string; dist: number }
export interface DifMedida { medida: Medida; rot: string; sua: number; gabarito: number; delta: number; un: string }

/** distância de cada marco do gabarito ao mesmo marco marcado pela pessoa, na unidade de `porPx` (mm por px); sem o marco, NaN */
export function distanciasAoGabarito(atual: Record<string, Vec | undefined>, gabarito: Record<string, Vec | undefined>, porPx: number): DistMarco[] {
  return Object.keys(gabarito).filter((k) => gabarito[k]).map((k) => {
    const a = atual[k], g = gabarito[k]!
    return { marco: k, dist: a ? dist(a, g) * porPx : NaN }
  })
}

/** quantos marcos ficaram a menos de `limite` (na mesma unidade das distâncias) */
export function dentroDoLimite(d: DistMarco[], limite: number): number {
  return d.filter((x) => Number.isFinite(x.dist) && x.dist < limite).length
}

/** diferença de cada medida (sua − gabarito), pelos números exibidos; medidas sem número nos dois lados ficam de fora */
export function diferencasMedidas(suas: Medida[], gabarito: Medida[]): DifMedida[] {
  const g = new Map(gabarito.filter((m) => typeof m.rot === 'string').map((m) => [m.rot as string, numeroDe(m.val)]))
  const out: DifMedida[] = []
  for (const m of suas) {
    if (typeof m.rot !== 'string') continue
    const s = numeroDe(m.val), y = g.get(m.rot)
    if (y === undefined || !Number.isFinite(s) || !Number.isFinite(y)) continue
    out.push({ medida: m, rot: m.rot, sua: s, gabarito: y, delta: s - y, un: m.un ?? '' })
  }
  return out
}
