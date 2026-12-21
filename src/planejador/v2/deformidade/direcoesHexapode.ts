import type { Deformidade } from '../../nucleo/hexapode'

// Tíbia direita em atlasParaHexapode: +X medial, +Y posterior, +Z proximal.
// O núcleo move o proximal. Descrevemos o distal em relação a ele, por eixo
// isolado (rotação inversa). Em sagital, o nome indica o ápice da angulação.
const eixos: Record<keyof Deformidade, [unidade: string, negativo: string, positivo: string]> = {
  angCoronal: ['°', 'valgo', 'varo'],
  angSagital: ['°', 'antecurvato', 'recurvato'],
  rotAxial: ['°', 'interna', 'externa'],
  transML: [' mm', 'medial', 'lateral'],
  transAP: [' mm', 'posterior', 'anterior'],
  transAxial: [' mm', 'encurtado', 'alongado'],
}

export function valorHexapode(eixo: keyof Deformidade, valor: number): string {
  const [unidade, negativo, positivo] = eixos[eixo]
  const magnitude = String(Math.abs(valor)).replace('.', ',') + unidade
  return valor === 0 ? magnitude : magnitude + ' ' + (valor < 0 ? negativo : positivo)
}

export function resumoHastes(comprimentos: number[]): string {
  return 'Hastes (mm) ' + comprimentos.map((l) => Math.round(l)).join(' · ')
}
