import type { Vec } from './geometria'

/** Só o primeiro e o último pixel e o que já saiu da imagem. Sem estimar a borda do osso. */
export function bordasTocadas(pontos: readonly Vec[], largura: number, altura: number): string[] {
  const bordas = new Set<string>()
  if (!(largura > 1 && altura > 1)) return []
  for (const p of pontos) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue
    if (p.x < 1) bordas.add('esquerda')
    if (p.x >= largura - 1) bordas.add('direita')
    if (p.y < 1) bordas.add('superior')
    if (p.y >= altura - 1) bordas.add('inferior')
  }
  return [...bordas]
}
