import type { PlanoATJ } from '../../nucleo/atj'
import { textoReferencia } from '../laudo/referencias'
import { f1 } from './comum'

/** O eixo previsto é o ângulo interno. As ressecções são medidas do plano. */
export function cortesProntuario(plano: PlanoATJ, filosofia: string, panoramica: boolean): string[] {
  const linha = (rot: string, valor: number, un: string, faixa?: string) => {
    const val = f1(valor)
    return `${rot}: ${val}${un === '°' ? un : ' ' + un} · ${textoReferencia('joelho-eixo', { rot, val, un, faixa })}`
  }
  return [
    `Plano de ressecção (${filosofia.toLowerCase()})`,
    ...(panoramica ? [linha('Eixo previsto', plano.hkaPrevisto, '°', 'hka-interno')] : []),
    linha('Fêmur medial', plano.femur.ressecaoMedialMm, 'mm'),
    linha('Fêmur lateral', plano.femur.ressecaoLateralMm, 'mm'),
    linha('Tíbia medial', plano.tibia.ressecaoMedialMm, 'mm'),
    linha('Tíbia lateral', plano.tibia.ressecaoLateralMm, 'mm'),
  ]
}
