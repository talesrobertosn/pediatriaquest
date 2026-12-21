import { rotuloPagina } from '../../componentes/admin/formatos'
import { videosEmDestaque, type SinalUsuario } from '../../componentes/admin/sinais'
import { haQuanto } from './formato'

export function SeloVideo({ sinal }: { sinal?: SinalUsuario }) {
  if (!sinal || !videosEmDestaque(sinal.videos_ultima)) return null
  return <span className="a3-tag a3-tag--videos" title={rotuloPagina(sinal.videos_pagina)}>
    Assistiu a um vídeo · {haQuanto(sinal.videos_ultima)}
  </span>
}
