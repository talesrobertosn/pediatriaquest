import { cruz, sub } from '../../nucleo/geometria'
import type { MarcosFilmeCurto } from '../../nucleo/membro'

const graus = (n: number) => n.toFixed(1).replace('.', ',') + '°'

export function direcaoHka(hka: number) {
  if (!Number.isFinite(hka)) return '—'
  const desvio = Number((hka - 180).toFixed(1))
  return desvio === 0 ? 'neutro' : `${desvio < 0 ? 'varo' : 'valgo'} de ${graus(Math.abs(desvio))}`
}

export function textoHka(hka: number) {
  return Number.isFinite(hka) ? `${graus(hka)} (${direcaoHka(hka)})` : '—'
}

// No filme curto os eixos são anatômicos. A tíbia distal em direção à
// borda medial indica varo, inclusive se a imagem estiver espelhada.
export function valgoAnatomico(m: MarcosFilmeCurto, magnitude: number) {
  const femur = sub(m.femurDiafiseDistal, m.femurDiafiseProximal)
  const tibia = sub(m.tibiaDiafiseDistal, m.tibiaDiafiseProximal)
  const medial = sub(m.planaltoMedial, m.planaltoLateral)
  const lado = cruz(femur, medial)
  if (!lado || !Number.isFinite(magnitude)) return NaN
  return -Math.sign(cruz(femur, tibia) * lado) * magnitude
}
