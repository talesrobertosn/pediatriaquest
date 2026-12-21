import { LMSDataPoint, GrowthCurve, GrowthResult } from './types';
import { zScoreToPercentile } from './percentile';

/**
 * Calculate z-score from a measurement using LMS method.
 *
 * Formula:
 *   If L != 0: Z = ((X/M)^L - 1) / (L * S)
 *   If L = 0:  Z = ln(X/M) / S
 */
export function measurementToZScore(value: number, lms: LMSDataPoint): number {
  const { l, m, s } = lms;
  if (value <= 0 || m <= 0 || s <= 0) {
    throw new Error('Value, M, and S must be positive');
  }
  if (Math.abs(l) < 1e-10) {
    return Math.log(value / m) / s;
  }
  return (Math.pow(value / m, l) - 1) / (l * s);
}

/**
 * Calculate measurement value from a z-score using LMS method.
 *
 * Formula:
 *   If L != 0: X = M * (1 + L * S * Z)^(1/L)
 *   If L = 0:  X = M * exp(S * Z)
 */
export function zScoreToMeasurement(zScore: number, lms: LMSDataPoint): number {
  const { l, m, s } = lms;
  if (Math.abs(l) < 1e-10) {
    return m * Math.exp(s * zScore);
  }
  const base = 1 + l * s * zScore;
  if (base <= 0) {
    throw new Error('Invalid z-score: results in non-positive base');
  }
  return m * Math.pow(base, 1 / l);
}

/**
 * Interpolate LMS parameters for an exact age from a curve dataset.
 * Uses linear interpolation between the two nearest data points.
 */
export function interpolateLMS(age: number, curve: GrowthCurve): LMSDataPoint {
  const { data } = curve;

  if (data.length === 0) {
    throw new Error('Curve data is empty');
  }

  // Exact match
  const exact = data.find((d) => Math.abs(d.age - age) < 1e-10);
  if (exact) return exact;

  // Clamp to range
  if (age <= data[0].age) return data[0];
  if (age >= data[data.length - 1].age) return data[data.length - 1];

  // Find bracketing points
  let lower = data[0];
  let upper = data[data.length - 1];
  for (const point of data) {
    if (point.age <= age && point.age > lower.age) lower = point;
    if (point.age >= age && point.age < upper.age) upper = point;
  }

  // Linear interpolation
  const fraction = (age - lower.age) / (upper.age - lower.age);
  return {
    age,
    l: lower.l + fraction * (upper.l - lower.l),
    m: lower.m + fraction * (upper.m - lower.m),
    s: lower.s + fraction * (upper.s - lower.s),
  };
}

/**
 * Calculate z-score and percentile for a measurement at a given age.
 */
export function calculateGrowth(
  value: number,
  age: number,
  curve: GrowthCurve
): GrowthResult {
  const lms = interpolateLMS(age, curve);
  const zScore = measurementToZScore(value, lms);
  return {
    zScore: Math.round(zScore * 100) / 100,
    percentile: Math.round(zScoreToPercentile(zScore) * 10) / 10,
    median: lms.m,
  };
}
