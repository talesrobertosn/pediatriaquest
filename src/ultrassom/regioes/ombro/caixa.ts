import type { Camada } from '../../../atlas3d/tipos'
import type { CaixaCena } from '../../cena/voxelizar'
import type { BolsaDeInterface } from '../tipos'

/** Caixa em mm (coordenadas do atlas): do pescoço lateral ao terço proximal do braço, lado direito. */
export const CAIXA_OMBRO: CaixaCena = { min: [-265, -75, 1255], max: [-45, 125, 1452], espacamentoMm: 0.8 }

/** Versão do volume guardado no aparelho: muda quando a montagem muda, para não reaproveitar um velho. */
export const VERSAO_CENA = 'ombro-v4'

/** As camadas do atlas que entram no volume (a de nervos desde a Etapa 2). */
export const CAMADAS_OMBRO: Camada[] = ['bone', 'muscle', 'connective', 'fascia', 'vessel', 'nerve']

export const UMERO = 'humerus_r'
export const GLENOIDE = 'glenoid_labrum_r'

/** A bolsa subacromial-subdeltóidea, desenhada entre o deltoide e o manguito (ver voxelizar.ts). */
export const BOLSA_OMBRO: BolsaDeInterface = {
  id: 'subdeltoid_bursa_r',
  omitir: ['subdeltoid_bursa_r', 'subacromial_bursa_r'],
  de: ['acromial_part_of_deltoid_muscle_r', 'clavicular_part_of_deltoid_muscle_r', 'scapular_spinal_part_of_deltoid_muscle_r'],
  para: ['supraspinatus_muscle_r', 'infraspinatus_muscle_r', 'teres_minor_muscle_r', 'subscapularis_muscle_r'],
}
