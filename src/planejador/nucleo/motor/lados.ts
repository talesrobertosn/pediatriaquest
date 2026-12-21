/**
 * Lados da pelve no Medir sozinho (leve, sem processamento de imagem: entra no código da tela). Usado pela junção
 * com a rede de pelve (pelve.ts) e pelo botão "Lado a medir" (MedirSozinho.tsx).
 */
import type { Vec } from '../geometria'

/** Ferramenta de pelve AP em que a rede ajuda: tem cabeça e eixo da diáfise. */
export const usaRedePelve = (ids: Iterable<string>) => { const s = new Set(ids); return s.has('cabecaA') && s.has('cabecaB') && s.has('diafA') && s.has('diafB') }

/** De que lado da imagem ficam os marcos "de lá" (sem os do outro lado, terminados em C + A/B). */
export function ladoDosMarcos(marcos: Record<string, Vec>, w: number): 'esq' | 'dir' {
  const v = Object.entries(marcos).filter(([k]) => !/C[AB]$|C$/.test(k)).map(([, p]) => p.x)
  return (v.length ? v.reduce((t, x) => t + x, 0) / v.length : 0) < w / 2 ? 'esq' : 'dir'
}

/** Referências de lado para a rede (rede.ts, ladosDosConjuntos): A no lado medido, C no outro. */
export function refsDoLado(ladoA: 'esq' | 'dir', W: number, H: number): { A: Vec; C: Vec; DA: Vec; DC: Vec } {
  const A = { x: ladoA === 'esq' ? 0.25 * W : 0.75 * W, y: H / 2 }, C = { x: W - A.x, y: H / 2 }
  return { A, C, DA: A, DC: C }
}

/** O lado da maioria dos casos modelo de uma ferramenta (o "lado do atlas" do botão Lado a medir). */
export function ladoDoAtlas(atlas: { marcos: Record<string, Vec>; w: number }[]): 'esq' | 'dir' {
  const esq = atlas.filter((d) => ladoDosMarcos(d.marcos, d.w) === 'esq').length
  return esq * 2 >= atlas.length ? 'esq' : 'dir'
}
