/**
 * Regra "todo número desenhado na radiografia tem cartão no painel" (Tales, 15/12/2026).
 * A varredura no navegador (scripts/planejador/conferir-rotulos.mjs) usa a mesma regra: cada valor com unidade
 * (mm, °, %) de um rótulo do desenho precisa aparecer, com o mesmo número, no texto do painel lateral.
 */
const normaliza = (s: string) => s.replace(/[−–]/g, '-').replace(/\s+/g, '').replace(/,/g, '.')

/** Os valores com unidade de um rótulo do desenho ("≈ Haste 360 × Ø 14 mm" → ["14 mm"]). */
export function valoresDoRotulo(rotulo: string): string[] {
  return [...rotulo.matchAll(/[-−+]?\d+(?:[.,]\d+)?\s?(?:mm|°|%)/g)].map((m) => m[0])
}

/** Rótulos do desenho cujo número não aparece no painel (lista vazia = tudo tem cartão). */
export function valorSemCartao(rotulos: string[], painel: string): string[] {
  const pn = normaliza(painel)
  const falta: string[] = []
  for (const r of rotulos) for (const v of valoresDoRotulo(r)) {
    const num = normaliza(v).replace(/(mm|°|%)$/, '')
    if (!pn.includes(num)) falta.push(r.trim())
  }
  return [...new Set(falta)]
}
