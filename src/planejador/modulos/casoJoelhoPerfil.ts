import { vec } from '../nucleo/geometria'
import type { MarcosPerfil } from '../nucleo/perfilJoelho'

/** Caso do joelho em perfil (radiografia real CC0): tamanho, crédito e marcos de partida lidos na imagem. */
export const L_PERFIL = 526, A_PERFIL = 900
export const CREDITO_PERFIL = 'Radiografia real: joelho direito normal em perfil, autoexame de Mikael Häggström, Wikimedia Commons, CC0.'
export const f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2).replace('.', ',') : '—')

export type ChPerfil = keyof MarcosPerfil
type Ch = ChPerfil
// posições lidas na própria radiografia (conferidas com grade); o usuário corrige arrastando
export const INICIAL_PERFIL: MarcosPerfil = {
  patelaSup: vec(100, 252), patelaInf: vec(95, 412),
  articularSup: vec(122, 268), articularInf: vec(112, 392),
  tuberosidade: vec(206, 540), cantoTibia: vec(203, 458),
  planaltoA: vec(214, 452), planaltoP: vec(392, 424),
  eixoProx: vec(295, 600), eixoDist: vec(360, 860),
}
export const ROT_PERFIL: Record<Ch, string> = {
  patelaSup: 'polo superior', patelaInf: 'polo inferior', articularSup: 'articular sup.', articularInf: 'articular inf.',
  tuberosidade: 'tuberosidade', cantoTibia: 'canto tibial', planaltoA: 'planalto A', planaltoP: 'planalto P',
  eixoProx: 'eixo prox.', eixoDist: 'eixo dist.',
}
export const COR_PERFIL: Record<Ch, string> = {
  patelaSup: 'var(--ouro)', patelaInf: 'var(--ouro)', articularSup: 'var(--erro)', articularInf: 'var(--erro)',
  tuberosidade: '#ffb347', cantoTibia: '#ffb347', planaltoA: 'var(--verdete-claro)', planaltoP: 'var(--verdete-claro)',
  eixoProx: '#7fd3ff', eixoDist: '#7fd3ff',
}

