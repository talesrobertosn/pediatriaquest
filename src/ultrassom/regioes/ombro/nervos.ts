import type { GrupoDeNervos } from '../tipos'

/**
 * Os 31 nervos do lado direito que o atlas tem dentro da caixa do ombro (conferido no catálogo em 04/12/2026), em
 * grupos. O teste confere que todos continuam entrando na cena; as próximas etapas usam os grupos (cortes, quiz).
 * O atlas não traz os fascículos lateral e medial do plexo como peças próprias, só o posterior.
 */
export const NERVOS_OMBRO: GrupoDeNervos[] = [
  {
    nome: 'Plexo braquial',
    ids: [
      'roots_of_brachial_plexus_r',
      'superior_trunk_of_brachial_plexus_r',
      'middle_trunk_of_brachial_plexus_r',
      'inferior_trunk_of_brachial_plexus_r',
      'anterior_division_of_superior_trunk_of_brachial_plexus_r',
      'anterior_division_of_middle_trunk_of_brachial_plexus_r',
      'anterior_division_of_inferior_trunk_of_brachial_plexus_r',
      'posterior_division_of_superior_trunk_of_brachial_plexus_r',
      'posterior_division_of_middle_trunk_of_brachial_plexus_r',
      'posterior_division_of_inferior_trunk_of_brachial_plexus_r',
      'posterior_cord_of_brachial_plexus_r',
    ],
  },
  {
    nome: 'Ramos do plexo para o ombro',
    ids: [
      'suprascapular_nerve_r',
      'axillary_nerve_r',
      'muscular_branches_of_axillary_nerve_r',
      'superior_lateral_brachial_cutaneous_nerve_r',
      'superior_subscapular_nerve_r',
      'inferior_subscapular_nerve_r',
      'thoracodorsal_nerve_r',
      'dorsal_scapular_nerve_r',
      'long_thoracic_nerve_r',
      'lateral_pectoral_nerve_r',
      'medial_pectoral_nerve_r',
      'subclavian_nerve_r',
    ],
  },
  {
    nome: 'Nervos do braço',
    ids: [
      'musculocutaneous_nerve_r',
      'median_nerve_r',
      'ulnar_nerve_r',
      'radial_nerve_r',
      'medial_brachial_cutaneous_nerve_r',
      'medial_antebrachial_cutaneous_nerve_r',
    ],
  },
  {
    nome: 'Outros',
    ids: ['accessory_nerve_xi_r', 'intercostal_nerves_r'],
  },
]
