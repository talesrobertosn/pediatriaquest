import { CASOS, FERRAMENTAS, OUTRAS_TELAS, REGIOES, casoDe, regiao, type Caso } from './catalogo/casos'

/**
 * Compatibilidade: as rotas e as "áreas" agora saem do catálogo único (`catalogo/casos.ts`). Nada de lista de
 * casos aqui: Início, busca, "Subir radiografia" e a troca de caso leem o catálogo.
 */
export type CasoV2 = Caso

/** As áreas antigas viraram as regiões do corpo (mesma forma, para quem ainda lê `AREAS`). */
export const AREAS = REGIOES.map((r) => ({ id: r.id, area: r.nome, titulo: r.nome, rx: r.rx, pos: r.pos, tam: r.tam, casos: CASOS.filter((c) => c.regiao === r.id) }))

/** Todas as telas de trabalho da v2, com a região (ou "Ensino") a que pertencem. */
export const ROTAS: Record<string, { titulo: string; area: string }> = Object.fromEntries([
  ...FERRAMENTAS.map((f) => [f.rota, { titulo: f.titulo, area: regiao(f.regiao).nome }] as const),
  ...OUTRAS_TELAS.filter((o) => !FERRAMENTAS.some((f) => f.rota === o.rota)).map((o) => [o.rota, { titulo: o.titulo, area: 'Ensino' }] as const),
])

/** Rotas do app anterior com outro nome na v2. */
export const ROTA_ANTIGA: Record<string, string> = { alinhamento: 'joelho', hto: 'osteotomia' }

/**
 * Troca um endereço antigo pelo da v2. Tudo o que existia no app anterior já tem tela na v2; um endereço
 * desconhecido abre o início. Nunca sai da página (a versão anterior só abre pelo próprio endereço).
 */
export function redirecionarRotaAntiga(): false {
  const [rota, q] = location.hash.replace(/^#\/?/, '').split('?')
  if (!rota || ROTAS[rota] || rota === 'moldes') return false
  const nova = ROTA_ANTIGA[rota]
  history.replaceState(null, '', nova ? `#/${nova}${q ? `?${q}` : ''}` : '#/')
  return false
}

/** O nome da área (região do corpo) de uma rota, para o topo da tela de trabalho. */
export const areaDaRota = (rota: string) => (ROTAS[rota] ? { area: ROTAS[rota].area } : undefined)
export { casoDe }
