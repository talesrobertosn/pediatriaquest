import { CorrectedAge } from './types';

const TERM_WEEKS = 40;
const CORRECTION_LIMIT_MONTHS = 24;

/**
 * Calculate chronological age in months from birth date.
 */
export function ageInMonths(birthDate: Date, measurementDate: Date): number {
  const years = measurementDate.getFullYear() - birthDate.getFullYear();
  const months = measurementDate.getMonth() - birthDate.getMonth();
  const days = measurementDate.getDate() - birthDate.getDate();
  return years * 12 + months + days / 30.4375;
}

/**
 * Calculate corrected age for preterm infants.
 *
 * Corrected age = chronological age - weeks premature
 * Correction applied up to 24 months chronological age (configurable).
 *
 * @param birthDate - Date of birth
 * @param measurementDate - Date of measurement
 * @param gestationalWeeks - Gestational age at birth in weeks (e.g., 32)
 * @param correctionLimitMonths - Stop correction after this age (default 24)
 */
export function correctedAge(
  birthDate: Date,
  measurementDate: Date,
  gestationalWeeks: number,
  correctionLimitMonths: number = CORRECTION_LIMIT_MONTHS
): CorrectedAge {
  const chronological = ageInMonths(birthDate, measurementDate);
  const weeksPremature = TERM_WEEKS - gestationalWeeks;

  if (weeksPremature <= 0) {
    return {
      chronologicalMonths: round(chronological),
      correctedMonths: round(chronological),
      weeksPremature: 0,
      correctionApplied: false,
    };
  }

  const correctionMonths = (weeksPremature * 7) / 30.4375;
  const shouldCorrect = chronological <= correctionLimitMonths;

  return {
    chronologicalMonths: round(chronological),
    correctedMonths: round(
      shouldCorrect ? chronological - correctionMonths : chronological
    ),
    weeksPremature,
    correctionApplied: shouldCorrect,
  };
}

/**
 * Convert age between different units.
 */
export function convertAge(
  age: number,
  from: 'days' | 'weeks' | 'months' | 'years',
  to: 'days' | 'weeks' | 'months' | 'years'
): number {
  const toDays: Record<string, number> = {
    days: 1,
    weeks: 7,
    months: 30.4375,
    years: 365.25,
  };
  return round((age * toDays[from]) / toDays[to]);
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
