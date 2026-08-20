import { makeSeededRng } from '@pierre/ecs/modules/rng';
import { describe, expect, it } from 'vitest';

import {
  clamp,
  invNormalCdf,
  resolveTuning,
  sampleTrait,
  sigmaFor,
  standardNormal,
} from '../src/sim/distribution';
import { ATTRIBUTE_DISTRIBUTION } from '../src/sim/traits';

describe('clamp', () => {
  it('bounds a value to [min, max]', () => {
    expect(clamp(5, 1, 10)).toBe(5);
    expect(clamp(-3, 1, 10)).toBe(1);
    expect(clamp(42, 1, 10)).toBe(10);
  });
});

describe('invNormalCdf', () => {
  it('maps the median to 0', () => {
    expect(invNormalCdf(0.5)).toBeCloseTo(0, 6);
  });

  it('matches known quantiles', () => {
    expect(invNormalCdf(0.975)).toBeCloseTo(1.959964, 4);
    expect(invNormalCdf(0.89)).toBeCloseTo(1.2265, 3);
  });

  it('is antisymmetric about 0.5', () => {
    expect(invNormalCdf(0.2)).toBeCloseTo(-invNormalCdf(0.8), 6);
  });
});

describe('sigmaFor', () => {
  it('turns a center mass into a fraction-of-range sigma', () => {
    // 78% within +/-10% of the median => sigma fraction ~ 0.0815.
    expect(sigmaFor(0.78)).toBeCloseTo(0.0815, 3);
  });
});

describe('resolveTuning', () => {
  it('defaults to the group midpoint and bounds', () => {
    expect(resolveTuning(undefined, 1, 100)).toEqual({ median: 50.5, min: 1, max: 100 });
  });

  it('applies caps and clamps the median into them', () => {
    expect(resolveTuning({ median: 12, max: 25 }, 1, 100)).toEqual({ median: 12, min: 1, max: 25 });
    expect(resolveTuning({ max: 25 }, 1, 100)).toEqual({ median: 25, min: 1, max: 25 });
  });
});

describe('standardNormal', () => {
  it('is deterministic for a given seed', () => {
    expect(standardNormal(makeSeededRng(7))).toBe(standardNormal(makeSeededRng(7)));
  });
});

describe('sampleTrait', () => {
  const draw = (seed: number, n: number): number[] => {
    const rng = makeSeededRng(seed);
    return Array.from({ length: n }, () => sampleTrait(rng, ATTRIBUTE_DISTRIBUTION, 50, 1, 100));
  };

  it('is deterministic for a given seed', () => {
    expect(draw(123, 5)).toEqual(draw(123, 5));
  });

  it('stays within the caps', () => {
    for (const v of draw(1, 5000)) {
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(100);
    }
  });

  it('is bell-shaped: average common, extremes rare', () => {
    const values = draw(99, 20000);
    const mean = values.reduce((s, v) => s + v, 0) / values.length;
    const nearMedian = values.filter(v => v >= 40 && v <= 60).length / values.length;
    const extreme = values.filter(v => v <= 10 || v >= 91).length / values.length;

    expect(mean).toBeGreaterThan(47);
    expect(mean).toBeLessThan(53);
    expect(nearMedian).toBeGreaterThan(0.7); // ~0.78 by design
    expect(extreme).toBeGreaterThan(0.003); // ~0.008 total (2 x per-end extremeMass)
    expect(extreme).toBeLessThan(0.02);
  });
});
