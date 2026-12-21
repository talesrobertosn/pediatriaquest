import { describe, it, expect } from 'vitest';
import { zScoreToPercentile, percentileToZScore } from '../src/percentile';

describe('zScoreToPercentile', () => {
  it('z=0 gives 50th percentile', () => {
    expect(zScoreToPercentile(0)).toBeCloseTo(50, 1);
  });

  it('z=-1.96 gives ~2.5th percentile', () => {
    expect(zScoreToPercentile(-1.96)).toBeCloseTo(2.5, 0);
  });

  it('z=1.96 gives ~97.5th percentile', () => {
    expect(zScoreToPercentile(1.96)).toBeCloseTo(97.5, 0);
  });

  it('z=-2 gives ~2.3rd percentile', () => {
    expect(zScoreToPercentile(-2)).toBeCloseTo(2.28, 0);
  });

  it('z=2 gives ~97.7th percentile', () => {
    expect(zScoreToPercentile(2)).toBeCloseTo(97.72, 0);
  });
});

describe('percentileToZScore', () => {
  it('50th percentile gives z=0', () => {
    expect(percentileToZScore(50)).toBeCloseTo(0, 2);
  });

  it('is inverse of zScoreToPercentile', () => {
    for (const z of [-2, -1, -0.5, 0, 0.5, 1, 2]) {
      const p = zScoreToPercentile(z);
      expect(percentileToZScore(p)).toBeCloseTo(z, 1);
    }
  });

  it('throws for out of range', () => {
    expect(() => percentileToZScore(0)).toThrow();
    expect(() => percentileToZScore(100)).toThrow();
    expect(() => percentileToZScore(-1)).toThrow();
  });
});
