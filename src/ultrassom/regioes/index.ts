import { comPatologia } from './patologias'
import { ABDOME } from './abdome'
import { COTOVELO } from './cotovelo'
import { COXA } from './coxa'
import { EFAST, regiaoEfast } from './efast'
import { JOELHO } from './joelho'
import { MAO } from './mao'
import { OBSTETRICIA, regiaoObstetrica } from './obstetricia'
import { OMBRO } from './ombro'
import { PE } from './pe'
import { PELVE } from './pelve'
import { PERNA } from './perna'
import { PESCOCO } from './pescoco'
import { PUNHO } from './punho'
import { QUADRIL } from './quadril'
import { QUADRIL_BEBE, regiaoQuadrilBebe } from './quadril-bebe'
import type { Regiao } from './tipos'
import { TORNOZELO } from './tornozelo'

/** As regiões do simulador, na ordem do menu (04/12/2026). */
export const REGIOES: Regiao[] = [OMBRO, COTOVELO, PUNHO, MAO, QUADRIL, COXA, JOELHO, PERNA, TORNOZELO, PE, QUADRIL_BEBE, PESCOCO, ABDOME, PELVE, EFAST, OBSTETRICIA]

/**
 * A região da rota (#/ultrassom/<id>); sem id ou com id desconhecido, o ombro. Na obstetrícia, o terceiro pedaço é a
 * semana (#/ultrassom/obstetricia/24); no quadril do bebê, o tipo de Graf (#/ultrassom/quadril-bebe/IIc).
 */
export function regiaoPorId(id?: string, semanas?: string): Regiao {
  if (id === 'obstetricia') return regiaoObstetrica(semanas)
  if (id === 'quadril-bebe') return regiaoQuadrilBebe(semanas)
  if (id === 'efast') return regiaoEfast(semanas)
  return comPatologia(REGIOES.find((r) => r.id === id) ?? OMBRO, semanas)
}
