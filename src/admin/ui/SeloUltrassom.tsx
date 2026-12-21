import { ultrassomEmDestaque } from '../../componentes/admin/sinais'
import { haQuanto } from './formato'

export function SeloUltrassom({ ultima }: { ultima?: string | null }) {
  if (!ultrassomEmDestaque(ultima)) return null
  return <span className="a3-tag a3-tag--ultrassom">Viu o ultrassom · {haQuanto(ultima)}</span>
}
