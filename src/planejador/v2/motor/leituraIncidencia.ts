import { composta, type Incidencia, type Vista } from '../catalogo/entrega'

/** Sugestões não podem contradizer uma incidência informada pela pessoa. */
export function atlasParaLeitura<T extends { extra?: boolean; ferramenta: string; incidencia?: Vista }>(todos: T[], incidencia: Incidencia): T[] {
  if (composta(incidencia)) return [] // composta exige divisão explícita das vistas
  const um = new Map<string, T>()
  for (const d of todos) {
    if (d.extra || incidencia !== 'nao-sei' && d.incidencia !== incidencia) continue
    if (!um.has(d.ferramenta)) um.set(d.ferramenta, d)
  }
  return [...um.values()]
}
