import { describe, it, expect } from 'vitest';
import {
  measurementToZScore,
  zScoreToMeasurement,
  interpolateLMS,
} from '../src/lms';
import { LMSDataPoint, GrowthCurve } from '../src/types';

describe('measurementToZScore', () => {
  it('calculates z-score for median value (should be 0)', () => {
    const lms: LMSDataPoint = { age: 0, l: 0.3487, m: 3.3464, s: 0.14602 };
    expect(measurementToZScore(3.3464, lms)).toBeCloseTo(0, 5);
  });

  it('calculates positive z-score for above-median value', () => {
    // WHO weight-for-age boys at birth: median 3.35 kg
    const lms: LMSDataPoint = { age: 0, l: 0.3487, m: 3.3464, s: 0.14602 };
    const z = measurementToZScore(4.0, lms);
    expect(z).toBeGreaterThan(0);
    expect(z).toBeCloseTo(1.27, 0); // approximately
  });

  it('calculates negative z-score for below-median value', () => {
    const lms: LMSDataPoint = { age: 0, l: 0.3487, m: 3.3464, s: 0.14602 };
    const z = measurementToZScore(2.5, lms);
    expect(z).toBeLessThan(0);
  });

  it('handles L=0 case (pure log-normal)', () => {
    const lms: LMSDataPoint = { age: 12, l: 0, m: 10.0, s: 0.1 };
    expect(measurementToZScore(10.0, lms)).toBeCloseTo(0, 5);
    expect(measurementToZScore(Math.exp(0.1) * 10, lms)).toBeCloseTo(1, 2);
  });

  it('throws for non-positive values', () => {
    const lms: LMSDataPoint = { age: 0, l: 1, m: 3.0, s: 0.1 };
    expect(() => measurementToZScore(0, lms)).toThrow();
    expect(() => measurementToZScore(-1, lms)).toThrow();
  });
});

describe('zScoreToMeasurement', () => {
  it('returns median for z-score 0', () => {
    const lms: LMSDataPoint = { age: 0, l: 0.3487, m: 3.3464, s: 0.14602 };
    expect(zScoreToMeasurement(0, lms)).toBeCloseTo(3.3464, 4);
  });

  it('is inverse of measurementToZScore', () => {
    const lms: LMSDataPoint = { age: 6, l: 0.1257, m: 7.934, s: 0.10958 };
    const value = 8.5;
    const z = measurementToZScore(value, lms);
    const recovered = zScoreToMeasurement(z, lms);
    expect(recovered).toBeCloseTo(value, 4);
  });

  it('handles L=0 case', () => {
    const lms: LMSDataPoint = { age: 12, l: 0, m: 10.0, s: 0.1 };
    expect(zScoreToMeasurement(0, lms)).toBeCloseTo(10.0, 5);
  });
});

describe('interpolateLMS', () => {
  const mockCurve: GrowthCurve = {
    metadata: {
      reference: 'test',
      measurement: 'weight-for-age',
      sex: 'male',
      ageRange: { from: 0, to: 3, unit: 'months' },
      measurementUnit: 'kg',
      source: { name: 'Test', year: 2024, title: 'Test', url: '' },
    },
    data: [
      { age: 0, l: 0.3487, m: 3.3464, s: 0.14602 },
      { age: 1, l: 0.2297, m: 4.4709, s: 0.13395 },
      { age: 2, l: 0.197, m: 5.5675, s: 0.12385 },
      { age: 3, l: 0.1738, m: 6.3762, s: 0.11727 },
    ],
  };

  it('returns exact match', () => {
    const result = interpolateLMS(1, mockCurve);
    expect(result.m).toBeCloseTo(4.4709, 4);
  });

  it('interpolates between points', () => {
    const result = interpolateLMS(1.5, mockCurve);
    expect(result.m).toBeCloseTo((4.4709 + 5.5675) / 2, 2);
  });

  it('clamps to lower bound', () => {
    const result = interpolateLMS(-1, mockCurve);
    expect(result.m).toBeCloseTo(3.3464, 4);
  });

  it('clamps to upper bound', () => {
    const result = interpolateLMS(5, mockCurve);
    expect(result.m).toBeCloseTo(6.3762, 4);
  });
});
