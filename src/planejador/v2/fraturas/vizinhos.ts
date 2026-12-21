import type { Opcoes } from './Fratura'

/**
 * Fantasma do molde pelo número de furos da placa (`chave`): um furo a menos e um a mais, dentro dos limites do
 * próprio controle; `so` limita a uma opção de implante (ex.: só quando o implante escolhido é a placa).
 */
export const vizinhosFuros = (chave: string, min: number, max: number, so?: (o: Opcoes) => boolean) => (o: Opcoes): Opcoes[] =>
  so && !so(o) ? [] : [o[chave] - 1, o[chave] + 1].filter((n) => n >= min && n <= max).map((n) => ({ ...o, [chave]: n }))
