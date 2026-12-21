export type CoresLegenda = Partial<Record<string, string>>

/** O rótulo mais específico precede um prefixo comum, como "HKA depois" e "HKA". */
export function corDaLinha(texto: string, cores: CoresLegenda) {
  const inicio = texto.replace(/^Planejado × realizado · /i, '').toLowerCase()
  const rot = Object.keys(cores).sort((a, b) => b.length - a.length)
    .find(r => r && inicio.startsWith(r.toLowerCase()) && /^[\s:,(]|^$/.test(inicio.slice(r.length)))
  return rot ? cores[rot] : undefined
}
