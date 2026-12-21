import { CONTORNOS_VOLARES } from './medartisVolarContornos'

export const CATALOGO_APTUS = 'https://medartis.com/fileadmin/Downloadcenter_global/Documents/Ordering_Catalog/Aptus/R_APTUS-00000000_v1_APTUS_Ordering_Catalog.pdf'
export const ANGULOS_APTUS = 'https://medartis.com/fileadmin/Downloadcenter_global/Documents/Product_Information/Aptus_Wrist/01_distal_radius_system/EN/R_WRIST-11000001_v0_Distal_Radius_System_2.5_Product_Information.pdf'
// Catálogo p. 42, A-5750 TriLock e A-5700 cortical, HexaDrive 7.
export const PARAFUSOS_APTUS = [8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34]
const linhas = [
  {
    codigoD: 106, modelo: 'Adaptive II', larguraMm: 23, pagina: 45, paginaAngulos: 29,
    // Ângulos nominais sem bloco na direita, do lado ulnar ao radial. Par [distal +, radial +].
    angulos: [[[-5, 0], [0, 0], [3, 0], [12, 7]], [[8, 0], [8, 0], [12, 7]]],
    // Leituras aproximadas das projeções, não cotas do fabricante. Ver memória do método.
    centrosDistais: [[[3.82, 4.89], [9.01, 4.48], [14.54, 5.08], [19.58, 6.37]], [[6.67, 8.54], [11.86, 9.01], [17.07, 10.09]]],
    topo: 7.14, fileiras: [[3.88, 5.08], [2.08, 9.01]], diafise: [23.14, 26.21, 36.06, 45.90],
  },
  {
    codigoD: 124, modelo: 'FPL', larguraMm: 25, pagina: 44, paginaAngulos: 30,
    angulos: [[[-10, 5], [-10, 5], [8, 0], [12, 5]], [[5, -5], [12, 2]]],
    centrosDistais: [[[3.07, 5.06], [8.4, 3.37], [17.72, 6.52], [22.08, 5.89]], [[6.84, 7.83], [20.22, 9.77]]],
    topo: 6.78, fileiras: [[3.07, 6.52], [1.56, 9.77]], diafise: [22.74, 26.25, 35.95, 45.86],
  },
] as const

export const PLACAS_VOLARES = linhas.flatMap(l => [false, true].map(esquerda => {
  const id = l.codigoD - Number(esquerda)
  const lado = esquerda ? 'Esquerda' : 'Direita'
  const linha = 'APTUS 2,5 TriLock ' + l.modelo
  const tamanho = lado + ' · ' + l.larguraMm + ' × 50 mm · A-4750.' + id
  return {
    ...l, id, lado, esquerda, fabricante: 'Medartis', linha, tamanho, comprimentoMm: 50, espessuraMm: 2,
    titulo: 'Medartis ' + linha + ' · ' + tamanho, contorno: CONTORNOS_VOLARES[l.codigoD],
    distais: l.angulos[0].length + l.angulos[1].length,
  }
}))
export type PlacaVolar = typeof PLACAS_VOLARES[number]
export const placaVolar = (id = 106) => PLACAS_VOLARES.find(p => p.id === id) ?? PLACAS_VOLARES[0]
