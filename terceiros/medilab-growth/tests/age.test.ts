import { describe, it, expect } from 'vitest';
import { ageInMonths, correctedAge, convertAge } from '../src/age';

describe('ageInMonths', () => {
  it('calculates months between dates', () => {
    const birth = new Date(2024, 0, 15); // Jan 15
    const measure = new Date(2024, 6, 15); // Jul 15
    expect(ageInMonths(birth, measure)).toBeCloseTo(6, 0);
  });

  it('handles partial months', () => {
    const birth = new Date(2024, 0, 1);
    const measure = new Date(2024, 1, 15);
    const months = ageInMonths(birth, measure);
    expect(months).toBeGreaterThan(1);
    expect(months).toBeLessThan(2);
  });
});

describe('correctedAge', () => {
  it('corrects for prematurity', () => {
    const birth = new Date(2024, 0, 1);
    const measure = new Date(2024, 6, 1); // 6 months
    const result = correctedAge(birth, measure, 32); // 32 weeks = 8 weeks early
    expect(result.weeksPremature).toBe(8);
    expect(result.correctedMonths).toBeLessThan(result.chronologicalMonths);
    expect(result.correctionApplied).toBe(true);
  });

  it('does not correct for term infants', () => {
    const birth = new Date(2024, 0, 1);
    const measure = new Date(2024, 6, 1);
    const result = correctedAge(birth, measure, 40);
    expect(result.weeksPremature).toBe(0);
    expect(result.correctedMonths).toBeCloseTo(result.chronologicalMonths, 1);
    expect(result.correctionApplied).toBe(false);
  });

  it('stops correction after limit', () => {
    const birth = new Date(2024, 0, 1);
    const measure = new Date(2026, 6, 1); // 30 months
    const result = correctedAge(birth, measure, 32);
    expect(result.correctionApplied).toBe(false);
  });
});

describe('convertAge', () => {
  it('converts months to years', () => {
    expect(convertAge(24, 'months', 'years')).toBeCloseTo(2, 0);
  });

  it('converts weeks to months', () => {
    expect(convertAge(4, 'weeks', 'months')).toBeCloseTo(0.92, 0);
  });
});
