import type { Estrutura } from '../../atlas3d/tipos'
import type { CaixaCena, Papel } from '../cena/voxelizar'
import { ehVeia } from '../cena/corte'
import type { OrgaoNaCena } from './tipos'

/**
 * O papel de cada estrutura do catálogo numa região (04/12/2026: o molde comum de punho, cotovelo, joelho,
 * tornozelo, quadril, pescoço e abdome; o ombro tem o seu, mais antigo, em ombro/papel.ts).
 */
export interface OpcoesPapel {
  caixa: CaixaCena
  /** Lado do corpo: 'd' (direito, o padrão nos membros) ou null (abdome e pescoço: os dois lados e o meio). */
  lado?: 'd' | null
  /** Ids (ou partes do id) que ficam de fora. */
  excluir?: RegExp
  /** Bolsas que entram (as outras ficam de fora: no exame normal, a bolsa vazia não aparece). */
  bolsas?: RegExp
  /** Órgãos que entram, com o tecido do motor de cada um. */
  orgaos?: Record<string, OrgaoNaCena>
  /** Quanto de uma estrutura precisa estar na caixa (0 = qualquer pedaço). */
  dentro?: number
}

const VASO = /artery|arteries|vein|veins|arterial|venous|trunk|aorta|vena|arch/

export function papelPadrao(o: OpcoesPapel): (e: Estrutura) => Papel | null {
  const { min, max } = o.caixa
  const lado = o.lado === undefined ? 'd' : o.lado
  return (e) => {
    if (lado === 'd' && e.s === 'e') return null
    const [x0, y0, z0, x1, y1, z1] = e.b
    if (x1 < min[0] || x0 > max[0] || y1 < min[1] || y0 > max[1] || z1 < min[2] || z0 > max[2]) return null
    if (o.excluir?.test(e.id)) return null
    const nome = e.en.toLowerCase()
    switch (e.k) {
      case 'bone':
        return 'osso'
      case 'muscle':
        // O tendão do calcâneo e outros tendões que o atlas traz como peça própria.
        if (/tendon/.test(e.id) && !/sheath/.test(e.id)) return 'tendao'
        if (/bursa/.test(nome)) return o.bolsas?.test(e.id) ? 'bursa' : null
        if (/ligament/.test(e.id)) return 'ligamento'
        return 'musculo'
      case 'connective':
        // Cartilagens da laringe e da traqueia, quando a região as lista como órgão (pescoço).
        if (o.orgaos?.[e.id]) return 'orgao'
        // Menisco e lábio: fibrocartilagem triangular e ecogênica.
        if (/labrum|meniscus/.test(e.id) && !/ligament/.test(e.id)) return 'labio'
        if (/ligament|retinaculum/.test(nome) && !/intertransverse|capsule/.test(nome)) return 'ligamento'
        return null
      case 'fascia':
        if (/tendon sheath|tendon_sheath|synovial_sheaths_of_digits/.test(nome + e.id)) return 'bainha'
        // A bainha fibrosa dos dedos (as polias) brilha como ligamento.
        if (/retinaculum|aponeurosis|iliotibial|fibrous_sheath/.test(e.id)) return 'ligamento'
        if (/bursa/.test(nome)) return o.bolsas?.test(e.id) ? 'bursa' : null
        return null
      case 'vessel':
        if (/lung|pulmonary|lobar|bronchial|coronary|cardiac/.test(e.id)) return null
        if (!VASO.test(nome) && !VASO.test(e.id)) return null
        return ehVeia(e.id) ? 'veia' : 'arteria'
      case 'nerve':
        return 'nervo'
      case 'organ':
      case 'lymph':
        return o.orgaos?.[e.id] ? 'orgao' : null
      default:
        return null
    }
  }
}
