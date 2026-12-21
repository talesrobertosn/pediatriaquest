import type { Vec } from '../../nucleo/geometria'

/** Escolhe um segmento que caiba no visor. O comprimento resulta só da calibração e do zoom atual. */
export function reguaDoVisor(mmPx: number, zoom: number) {
  if (![mmPx, zoom].every(v => Number.isFinite(v) && v > 0)) return
  const max = 100 * mmPx / zoom
  const base = 10 ** Math.floor(Math.log10(max))
  const mm = (max >= 5 * base ? 5 : max >= 2 * base ? 2 : 1) * base
  return { mm, largura: mm * zoom / mmPx }
}

/** Ordena na vertical em cada lado e preserva uma linha-guia até a ponta de cada parafuso. */
export function posicionarRotulos(pontas: { id: string; mm: number; p: Vec; esquerda: boolean }[], k: number, largura: number, altura: number) {
  return [false, true].flatMap(esquerda => {
    const itens = pontas.filter(t => t.esquerda === esquerda).sort((a, b) => a.p.y - b.p.y)
    if (!itens.length) return []
    const margem = 10 * k
    const espaco = Math.min(20 * k, (altura - 2 * margem) / Math.max(1, itens.length - 1))
    const x = esquerda
      ? Math.max(94 * k, Math.min(...itens.map(t => t.p.x)) - 18 * k)
      : Math.min(largura - 94 * k, Math.max(...itens.map(t => t.p.x)) + 18 * k)
    let ultimo = margem - espaco
    return itens.map((t, i) => {
      const y = Math.min(altura - margem - espaco * (itens.length - i - 1), Math.max(t.p.y, ultimo + espaco))
      ultimo = y
      return { ...t, x, y }
    })
  })
}
