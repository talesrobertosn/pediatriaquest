import { classificacoesEmDestaque } from '../../componentes/admin/sinais'
import { haQuanto } from './formato'

export function SeloClassificacoes({ ultima }: { ultima?: string | null }) {
  if (!classificacoesEmDestaque(ultima)) return null
  return <span className="a3-tag a3-tag--classificacoes">Viu Classificações · {haQuanto(ultima)}</span>
}
