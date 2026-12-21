import type { ReactNode } from 'react'
import { linhaMedidas, textoDe } from './exportar'
import { textoReferencia, type EntradaReferencia } from './laudo/referencias'

type Valor = EntradaReferencia & { rot: ReactNode; val: string }

/** O PDF divide a lista em “ · ”. A referência acompanha a medida mesmo na troca de coluna. */
export function comReferencia(texto: string, chave: string, medida: EntradaReferencia = {}, exemplo = false) {
  const ref = textoReferencia(chave, medida, exemplo)
  return [texto, ref].map(s => s.replace(/ · /g, ', ')).join(' — ')
}

export function linhasReferencia(chave: string, medidas: Valor[], exemplo = false): string[] {
  return medidas.flatMap(m => {
    const valor = linhaMedidas([m])
    return valor ? [comReferencia(valor, chave, { ...m, rot: textoDe(m.rot) }, exemplo)] : []
  })
}
