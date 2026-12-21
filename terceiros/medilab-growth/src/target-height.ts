import { TargetHeightResult } from './types';

const SEXUAL_DIMORPHISM_CM = 13;
const TARGET_RANGE_CM = 8.5;

/**
 * Calculate genetic target height (mid-parental height) using the Tanner method.
 *
 * Boys:  (father + mother + 13) / 2  +/- 8.5 cm
 * Girls: (father + mother - 13) / 2  +/- 8.5 cm
 *
 * @param fatherHeight - Father's height in cm
 * @param motherHeight - Mother's height in cm
 * @param sex - Child's sex
 * @param rangeCm - Range for expected bounds (default +/-8.5 cm)
 */
export function targetHeight(
  fatherHeight: number,
  motherHeight: number,
  sex: 'male' | 'female',
  rangeCm: number = TARGET_RANGE_CM
): TargetHeightResult {
  if (fatherHeight <= 0 || motherHeight <= 0) {
    throw new Error('Heights must be positive');
  }

  const adjustment =
    sex === 'male' ? SEXUAL_DIMORPHISM_CM : -SEXUAL_DIMORPHISM_CM;
  const target = (fatherHeight + motherHeight + adjustment) / 2;

  return {
    targetHeight: Math.round(target * 10) / 10,
    lowerBound: Math.round((target - rangeCm) * 10) / 10,
    upperBound: Math.round((target + rangeCm) * 10) / 10,
  };
}
