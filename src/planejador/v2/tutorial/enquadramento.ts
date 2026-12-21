import type { Vec } from '../../nucleo/geometria'
import type { Regiao } from '../VisorSvg'
import { regiaoComFolga, vistaDe } from './fontes'
import type { FonteTutorial, PontoTut } from './tipos'

/** Começa pela incidência inteira. O detalhe é opcional e não inclui a vista vizinha. */
export function enquadrar(f: FonteTutorial, p: Vec, detalhe: boolean): Regiao {
  const vista = vistaDe(f.imagens, p, f.altura)
  return detalhe ? regiaoComFolga([p], vista, undefined, 0.45) : vista
}

export function dentroDaVista(p: Vec, r: Regiao) {
  return p.x >= r.x && p.y >= r.y && p.x <= r.x + r.w && p.y <= r.y + r.h
}

export function nomeDaVista(f: FonteTutorial, pt: PontoTut) {
  if (!pt.vista) return 'Radiografia de exemplo'
  const nome = pt.vista.charAt(0).toUpperCase() + pt.vista.slice(1)
  if (f.ferramenta.split(':')[0] === 'radio-distal') return nome + ' do punho'
  if (['transtrocanterica', 'transtrocanterica:esquerda'].includes(f.ferramenta) && nome === 'AP') return 'AP da pelve'
  return nome
}
