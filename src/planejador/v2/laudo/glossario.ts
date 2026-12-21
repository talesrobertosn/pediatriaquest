/** O glossário (docs/planejador/conteudo/termos): separado dos laudos para a tela carregar só ele. */
import termosJson from '../../../../docs/planejador/conteudo/termos/termos.json'

export interface TermoGlossario { nome: string; explicacao: string; comoMedir?: string }
export const TERMOS = (termosJson as { termos: Record<string, TermoGlossario> }).termos
