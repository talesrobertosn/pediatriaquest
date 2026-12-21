import { GrowthVelocityResult } from './types';

/**
 * Calculate growth velocity between two measurements.
 *
 * @param value1 - First measurement value
 * @param age1 - Age at first measurement (in months)
 * @param value2 - Second measurement value
 * @param age2 - Age at second measurement (in months)
 * @param measurementUnit - Unit of measurement (e.g., "kg", "cm")
 * @param perUnit - Time unit for velocity (default: "years")
 */
export function growthVelocity(
  value1: number,
  age1: number,
  value2: number,
  age2: number,
  measurementUnit: string = 'cm',
  perUnit: 'months' | 'years' = 'years'
): GrowthVelocityResult {
  if (age2 <= age1) {
    throw new Error('Second age must be greater than first age');
  }

  const deltaValue = value2 - value1;
  const deltaMonths = age2 - age1;

  const divisor = perUnit === 'years' ? deltaMonths / 12 : deltaMonths;

  return {
    velocity: Math.round((deltaValue / divisor) * 100) / 100,
    timeUnit: perUnit,
    measurementUnit,
  };
}
