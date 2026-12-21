import { describe, it, expect } from 'vitest';
import { targetHeight } from '../src/target-height';

describe('targetHeight', () => {
  it('calculates target height for boys', () => {
    const result = targetHeight(180, 165, 'male');
    // (180 + 165 + 13) / 2 = 179
    expect(result.targetHeight).toBeCloseTo(179, 0);
    expect(result.lowerBound).toBeCloseTo(170.5, 0);
    expect(result.upperBound).toBeCloseTo(187.5, 0);
  });

  it('calculates target height for girls', () => {
    const result = targetHeight(180, 165, 'female');
    // (180 + 165 - 13) / 2 = 166
    expect(result.targetHeight).toBeCloseTo(166, 0);
    expect(result.lowerBound).toBeCloseTo(157.5, 0);
    expect(result.upperBound).toBeCloseTo(174.5, 0);
  });

  it('throws for invalid heights', () => {
    expect(() => targetHeight(0, 165, 'male')).toThrow();
    expect(() => targetHeight(180, -1, 'female')).toThrow();
  });
});
