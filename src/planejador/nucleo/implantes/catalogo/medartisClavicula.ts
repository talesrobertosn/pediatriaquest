import { CLAVICULAS_SUPERIORES } from './medartisClaviculaContornos'

export const CATALOGO_CLAVICULA = 'https://medartis.com/fileadmin/Downloadcenter_global/Documents/Ordering_Catalog/Aptus/R_APTUS-00000000_v1_APTUS_Ordering_Catalog.pdf'
export const PAGINA_CLAVICULA = 'https://medartis.com/br/solucoes/membros-superiores/ombro/sistema-aptus-clavicle-28'
export const PARAFUSOS_CLAVICULA = [8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36]

// APTUS p. 108. Centros aproximados das aberturas de parafuso no desenho superior 1:2,
// do alto da página para baixo. A terceira coluna descreve a curvatura da versão com oito furos.
const medidas = [
  [21, 84, '', [6.4, 19.8, 33.5, 55.8, 66.7, 77.6]],
  [22, 84, '', [6.4, 19.8, 33.5, 55.8, 66.7, 77.6]],
  [23, 106, 'leve', [6.4, 20.5, 34.3, 45.2, 61.5, 72.4, 86.6, 99.6]],
  [24, 106, 'leve', [6.4, 20.1, 34.3, 45.2, 61.5, 72.4, 86.2, 99.6]],
  [25, 104, 'média', [6.4, 20.5, 34.3, 45.3, 61.6, 72.5, 86, 98.3]],
  [26, 104, 'média', [6.4, 20.5, 34.3, 45.3, 61.6, 72.5, 86, 98.3]],
  [27, 103, 'acentuada', [6.3, 20.5, 34.2, 45.2, 61.4, 72.3, 85, 97.4]],
  [28, 103, 'acentuada', [6.3, 20.3, 34, 44.8, 61.7, 72.2, 85.1, 97.4]],
] as const

export const PLACAS_CLAVICULA = medidas.map(([id, comprimentoMm, curva, centros]) => {
  const lado = id % 2 ? 'Esquerda' : 'Direita'
  const linha = 'APTUS 2,8 TriLock superior · diáfise'
  const tamanho = [lado, comprimentoMm + ' mm', centros.length + ' furos', curva, 'A-4851.' + id].filter(Boolean).join(' · ')
  return {
    id, lado, comprimentoMm, espessuraMm: 3.4, diametroMm: 2.8, parafusos: PARAFUSOS_CLAVICULA, curva, centros, furos: centros.length,
    fabricante: 'Medartis', linha, tamanho, titulo: 'Medartis ' + linha + ' · ' + tamanho,
    contorno: CLAVICULAS_SUPERIORES[id],
  }
})

export type PlacaClavicula = typeof PLACAS_CLAVICULA[number]
export const placaClavicula = (id = 28) => PLACAS_CLAVICULA.find(p => p.id === id) ?? PLACAS_CLAVICULA[7]
