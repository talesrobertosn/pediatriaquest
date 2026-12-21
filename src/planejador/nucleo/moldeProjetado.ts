import { dist, esc, medio, soma, sub, type Vec } from './geometria'

/** Contorno pela marca intermediária. Amostragem gráfica, sem parâmetro clínico.
 * A mesma polilinha dá a medida em projeção e o traçado na tela. */
export function contornoProjetado(a: Vec, b: Vec, meio?: Vec): Vec[] {
  if (!meio) return [a, b]
  const controle = sub(esc(meio, 2), medio(a, b))
  return Array.from({ length: 65 }, (_, i) => {
    const t = i / 64
    return soma(soma(esc(a, (1 - t) ** 2), esc(controle, 2 * t * (1 - t))), esc(b, t ** 2))
  })
}

export function comprimentoProjetado(contorno: Vec[], mmPx: number): number {
  if (!(mmPx > 0) || !Number.isFinite(mmPx) || contorno.length < 2) return NaN
  let px = 0
  for (let i = 1; i < contorno.length; i++) px += dist(contorno[i - 1], contorno[i])
  return px * mmPx
}
