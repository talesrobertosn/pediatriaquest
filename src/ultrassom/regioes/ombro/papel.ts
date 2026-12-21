import type { Estrutura } from '../../../atlas3d/tipos'
import type { Papel } from '../../cena/voxelizar'
import { ehVeia } from '../../cena/corte'
import { CAIXA_OMBRO } from './caixa'

/** Vasos do pulmão e do diafragma: entram na caixa pelos cantos, mas sem o pulmão em volta ficariam soltos no tórax. */
const FORA_DO_OMBRO = /lung|pulmonary|phrenic|lobar/

/** O papel de uma estrutura do catálogo na cena do ombro, ou null se ela fica de fora. */
export function papelNoOmbro(e: Estrutura): Papel | null {
  if (e.s === 'e') return null
  const [x0, y0, z0, x1, y1, z1] = e.b
  const { min, max } = CAIXA_OMBRO
  if (x1 < min[0] || x0 > max[0] || y1 < min[1] || y0 > max[1] || z1 < min[2] || z0 > max[2]) return null
  const nome = e.en.toLowerCase()
  switch (e.k) {
    case 'bone':
      return 'osso'
    case 'muscle':
      if (/bursa/.test(nome)) return 'bursa'
      return 'musculo'
    case 'connective':
      if (/labrum/.test(nome)) return 'labio'
      // Cápsulas, discos, membranas e cartilagens costais ficam de fora: são cascas que, preenchidas, viram um
      // bloco onde há articulação. A cartilagem da cabeça do úmero é desenhada à parte (voxelizar.ts).
      if (/ligament/.test(nome) && !/intertransverse|capsule/.test(nome)) return 'ligamento'
      return null
    case 'fascia':
      // A bolsa subcutânea do acrômio não aparece no exame normal; sem ela, a pele fica sobre o acrômio.
      return /bursa|tendon sheath/.test(nome) && !/subcutaneous/.test(nome) ? 'bursa' : null
    case 'vessel':
      if (FORA_DO_OMBRO.test(e.id) || FORA_DO_OMBRO.test(nome)) return null
      if (!/artery|arteries|vein|veins|arterial|venous|trunk/.test(nome) && !/artery|arteries|vein|veins|trunk/.test(e.id)) return null
      // Artéria × veia pelo id do atlas (a mesma regra da cor do corte).
      return ehVeia(e.id) ? 'veia' : 'arteria'
    case 'nerve':
      return 'nervo'
    default:
      return null
  }
}
