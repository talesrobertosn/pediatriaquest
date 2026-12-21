/**
 * Os números do ultrassom para a capa e a página de vendas (04/12/2026), escritos aqui para essas páginas não
 * baixarem as regiões inteiras. O teste (fixtures/testar_ultrassom.mjs) confere cada um contra as regiões: se
 * entrar corte, patologia, procedimento ou manobra, o teste avisa e o número muda aqui. A página do ultrassom
 * (paginas/UltrassomHub.tsx) conta direto das regiões.
 */
export const NUMEROS_ULTRASSOM = {
  regioes: 16,
  cortes: 118,
  patologias: 22,
  procedimentos: 17,
  manobras: 5,
} as const
