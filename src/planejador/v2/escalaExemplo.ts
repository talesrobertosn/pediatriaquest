/**
 * Escala de exemplo (AB-16, 15/12/2026): sem calibração, os milímetros de implante não são medida. Os números
 * continuam (o desenho precisa deles), mas sempre com "≈" e o aviso de uso didático, no painel e no desenho.
 */
export const PREFIXO_APROX = '≈'
export const AVISO_ESCALA_EXEMPLO = 'Escala de exemplo, não medida: os milímetros de implante são aproximados (≈), só para uso didático. Calibre para medir.'

/** "≈" na frente de um valor em mm (uma vez só; "—" fica como está). */
export function aproximar(val: string): string {
  if (!val || val === '—' || val.startsWith(PREFIXO_APROX)) return val
  return `${PREFIXO_APROX}${val}`
}

/** Os cartões em mm ganham "≈" quando a escala é de exemplo; os outros (graus, %, furos) ficam iguais. */
export function aproximarMm<T extends { val: string; un?: string; tamanho?: string }>(itens: T[], exemplo: boolean): T[] {
  if (!exemplo) return itens
  return itens.map((m) => (m.un === 'mm' && m.tamanho !== 'larguras-sao' ? { ...m, val: aproximar(m.val) } : m))
}

/** O texto de um rótulo do desenho com milímetros ("Haste 380 × Ø 14 mm") ganha "≈" na escala de exemplo. */
export function aproximarTexto(texto: string, exemplo: boolean): string {
  if (!exemplo || texto.startsWith(PREFIXO_APROX) || !/\d\s*mm\b/.test(texto)) return texto
  return `${PREFIXO_APROX} ${texto}`
}
