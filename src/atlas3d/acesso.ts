import type { Nivel } from '../treino/niveis'
import type { Grupo } from './tipos'

export const permiteCamada = (nivel: Nivel, grupo: Grupo) =>
  nivel === 'assinante' || grupo === 'osso' || (nivel === 'conta' && grupo === 'musculo')

/** Os parâmetros de um link nunca habilitam diretamente uma camada fechada. */
export function camadasIniciais(nivel: Nivel, solicitadas: Grupo[]) {
  const livres = solicitadas.filter(g => permiteCamada(nivel, g))
  const fechada = solicitadas.find(g => !permiteCamada(nivel, g))
  return { livres: livres.length ? livres : ['osso' as const], fechada }
}
