import type { RegraTendao } from '../tipos'

/**
 * Músculos cuja parte junto ao úmero é tendão no ultrassom, e até quantos mm dele. Valores de montagem, sem fonte:
 * estão em docs/ultrassom/REVISAR.md.
 */
export const TENDOES: Record<string, RegraTendao> = {
  supraspinatus_muscle_r: { ateMm: 12 },
  infraspinatus_muscle_r: { ateMm: 12 },
  teres_minor_muscle_r: { ateMm: 10 },
  subscapularis_muscle_r: { ateMm: 11 },
  long_head_of_biceps_brachii_r: { ateMm: 7, abaixoDoTopoMm: 85 },
  clavicular_head_of_pectoralis_major_muscle_r: { ateMm: 6 },
  sternocostal_head_of_pectoralis_major_muscle_r: { ateMm: 6 },
}
