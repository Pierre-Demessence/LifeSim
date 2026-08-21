/**
 * Sampling maths for the trait taxonomy in `traits.ts`: drawing attribute /
 * personality values from a species-tuned bell curve. Pure and deterministic
 * given a seeded rng (rng() → [0,1)); not wired to spawns yet.
 */

import { clamp } from '@pierre/ecs/modules/math';

import type { TraitDistribution, TraitTuning } from './traits';

/** Neutral band half-width (and extreme band width) as a fraction of the range. */
const CENTER_HALF_BAND = 0.1;

/** Effective median / caps for a trait, filling group defaults for anything unset. */
export function resolveTuning(
  tuning: TraitTuning | undefined,
  groupMin: number,
  groupMax: number,
): { median: number; min: number; max: number } {
  const min = tuning?.min ?? groupMin;
  const max = tuning?.max ?? groupMax;
  const median = clamp(tuning?.median ?? (groupMin + groupMax) / 2, min, max);
  return { median, min, max };
}

/** Draw one trait value from the bell curve, clamped to [min, max]. */
export function sampleTrait(
  rng: () => number,
  dist: TraitDistribution,
  median: number,
  min: number,
  max: number,
): number {
  const range = max - min;
  if (range <= 0) return median; // resolveTuning keeps median within [min, max]
  if (rng() < dist.extremeMass * 2) {
    // extremeMass is per-end; either end lands in the outer CENTER_HALF_BAND.
    const band = CENTER_HALF_BAND * range;
    return rng() < 0.5 ? clamp(min + rng() * band, min, max) : clamp(max - rng() * band, min, max);
  }
  const sigma = sigmaFor(dist.centerMass) * range;
  return clamp(median + standardNormal(rng) * sigma, min, max);
}

/**
 * Std-dev (as a fraction of the range) that puts `centerMass` of a normal draw
 * within ±CENTER_HALF_BAND of the mean. band = z·σ, so σ = band / z where z is
 * the inverse-normal quantile of `(1 + centerMass) / 2`.
 */
export function sigmaFor(centerMass: number): number {
  const z = invNormalCdf((1 + clamp(centerMass, 0, 0.999999)) / 2);
  return z > 0 ? CENTER_HALF_BAND / z : CENTER_HALF_BAND;
}

/** Box–Muller standard normal from two uniforms. */
export function standardNormal(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-12);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Gompertz old-age mortality: the death hazard rises exponentially with age,
 * `h(age) = a · e^(g·age)` (per year). This produces the realistic shape — near-
 * zero when young, steep in old age, with a long thin tail and no hard cap.
 */
export interface GompertzParams {
  readonly a: number;
  readonly g: number;
}

/**
 * Fit Gompertz `{a, g}` from two survival percentiles: `medianYears` (50% have
 * died of old age) and `rareYears` (99% have). Survival is
 * `S(t) = exp(-(a/g)(e^(g·t) − 1))`, so the two constraints reduce to a single
 * increasing equation in `g` solved by bisection, then `a` follows directly.
 */
export function fitGompertz(medianYears: number, rareYears: number): GompertzParams {
  const l50 = Math.LN2; //          −ln(0.5)
  const l99 = Math.log(100); //     −ln(0.01)
  const ratio = l99 / l50;
  // ratio decreasing? no — (e^{g·rare}−1)/(e^{g·median}−1) increases with g from
  // rare/median (g→0) toward ∞, so a root exists whenever rare/median < ratio.
  const shape = (g: number): number => (Math.exp(g * rareYears) - 1) / (Math.exp(g * medianYears) - 1);
  let lo = 1e-6;
  let hi = 1;
  while (shape(hi) < ratio && hi < 1e3)
    hi *= 2;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (shape(mid) < ratio)
      lo = mid;
    else
      hi = mid;
  }
  const g = (lo + hi) / 2;
  const a = (g * l50) / (Math.exp(g * medianYears) - 1);
  return { a, g };
}

/** Per-year old-age death hazard at `ageYears` for a fitted curve. */
export function gompertzHazard(ageYears: number, p: GompertzParams): number {
  return p.a * Math.exp(p.g * Math.max(0, ageYears));
}

/** Survival probability to `ageYears`: `S(t) = exp(-(a/g)(e^(g·t) − 1))`. */
export function gompertzSurvival(ageYears: number, p: GompertzParams): number {
  return Math.exp(-(p.a / p.g) * (Math.exp(p.g * ageYears) - 1));
}

/**
 * Offspring count under Hellin's law: one, plus geometrically-decaying extras at
 * rate `twinRate` (P(≥2)=p, P(≥3)=p², …). One knob reproduces the observed
 * twin/triplet/quad rates of single-birth species.
 */
export function hellinCount(rng: () => number, twinRate: number): number {
  let count = 1;
  while (rng() < twinRate)
    count += 1;
  return count;
}

/**
 * Inverse standard-normal CDF (quantile function): maps a probability p∈(0,1) to
 * the z-score with that lower-tail area. Acklam's rational approximation,
 * accurate to ~1e-9 — a standard numeric routine with no external dependency.
 */
export function invNormalCdf(p: number): number {
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const plow = 0.02425;
  const phigh = 1 - plow;
  if (p < plow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p <= phigh) {
    const q = p - 0.5;
    const r = q * q;
    return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  const q = Math.sqrt(-2 * Math.log(1 - p));
  return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
}
