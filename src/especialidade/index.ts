import { PED } from './ped'
import type { Especialidade, Recurso } from './tipos'

export type { Especialidade, GrandeArea, ProvaDaEspecialidade, Recurso } from './tipos'

/**
 * A especialidade deste build. Esta cópia só tem o Ped; quando o Orto e o Ped saírem do mesmo código,
 * a escolha passa a ser por `VITE_ESPECIALIDADE` aqui, e só aqui.
 */
export const ESPECIALIDADE: Especialidade = PED

/** O recurso está ligado nesta especialidade? */
export const temRecurso = (recurso: Recurso): boolean => ESPECIALIDADE.recursos[recurso]

/**
 * A rota pertence a um recurso desligado? O App responde 404 e os menus escondem o link.
 * Recebe o caminho da rota ("/videos", "/flashcards/cripta") ou um endereço estático ("/blog/").
 */
const RECURSO_DA_ROTA: Readonly<Record<string, Recurso>> = {
  atlas: 'atlas3d',
  ultrassom: 'ultrassom',
  classificacoes: 'classificacoes',
  videos: 'videoaulas',
  shorts: 'shorts',
  'conectar-chatgpt': 'chatgpt',
  blog: 'blog',
  'cronograma-mao': 'cronogramaMao',
  bichos: 'salaDosBichos',
  flashcards: 'flashcards',
  conquistas: 'conquistas',
  'simulado-nacional': 'simuladoNacional',
  ligas: 'ligas',
  indicar: 'indicacao',
  convite: 'indicacao',
  assinatura: 'planos',
  'condicoes-assinatura': 'planos',
  admin: 'admin',
  emails: 'admin',
  calculadoras: 'calculadoras',
}

export function rotaDisponivel(destino: string): boolean {
  const primeiro = destino.replace(/^[#/]+/, '').split(/[/?]/)[0] ?? ''
  const recurso = RECURSO_DA_ROTA[primeiro]
  if (recurso && !temRecurso(recurso)) return false
  // A assinatura dentro da conta também é parte dos planos.
  if (/^\/?conta\/assinatura/.test(destino.replace(/^#/, '')) && !temRecurso('planos')) return false
  return true
}

/** Rótulo, nome curto e descrição de cada categoria de prova, pelo id. */
export const PROVAS = ESPECIALIDADE.provas
export const provaPorId = (id: string) => PROVAS.find((p) => p.id === id)
