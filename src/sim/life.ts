/**
 * Pure life-cycle helpers shared by the aging/reproduction systems and the UI:
 * converting the aging clock to years, naming life stages, and the day/year →
 * tick conversions that let species be authored in human units.
 */

import type { Species } from './species';

import { TICKS_PER_DAY, TICKS_PER_YEAR } from '../config';

export const LifeStage = {
  Kid: 0,
  Adult: 1,
  Old: 2,
} as const;
export type LifeStageId = (typeof LifeStage)[keyof typeof LifeStage];

export const LIFE_STAGE_NAMES: readonly string[] = ['Kid', 'Adult', 'Old'];

/** A creature's age in displayed years from its birth tick. */
export function ageInYears(tick: number, birthTick: number): number {
  return (tick - birthTick) / TICKS_PER_YEAR;
}

/** Kid before maturity, Old past the species old-age threshold, else Adult. */
export function lifeStage(ageYears: number, species: Species): LifeStageId {
  if (ageYears < species.repro.maturityYears)
    return LifeStage.Kid;
  if (ageYears >= species.life.oldStageYears)
    return LifeStage.Old;
  return LifeStage.Adult;
}

export function yearsToTicks(years: number): number {
  return Math.round(years * TICKS_PER_YEAR);
}

export function daysToTicks(days: number): number {
  return Math.round(days * TICKS_PER_DAY);
}
