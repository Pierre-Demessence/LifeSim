import type { SimEvent } from '../sim/events';
import type { Simulation } from '../sim/simulation';

import { Action, BrainDef, LifeDef, NEED_COUNT, PersonalityDef, Sex, SpeciesIdDef } from '../sim/components';
import { EventType } from '../sim/events';
import { ageInYears } from '../sim/life';
import { SPECIES } from '../sim/species';
import { PERSONALITY_COUNT } from '../sim/traits';

/** Sample the time-series once every this many ticks (10 = 1/sim-second). */
export const SAMPLE_TICKS = 10;
/** Ring-buffer length: how many samples of history to keep. */
export const HISTORY = 300;
/** Age brackets in the population pyramid (span adapts per species). */
export const PYRAMID_BRACKETS = 10;
/** Death-cause buckets: one per NeedType, plus old age (see OLD_AGE_CAUSE). */
const CAUSE_COUNT = NEED_COUNT + 1;

/** Activity buckets — Water/Food/Rest align with NeedType 0/1/2. */
export const ACTIVITY_LABELS = ['Water', 'Food', 'Rest', 'Wander', 'Idle'] as const;
const ACTIVITY_COUNT = ACTIVITY_LABELS.length;

/** Map a creature's (action, activeNeed) to an activity bucket. */
function activityBucket(action: number, activeNeed: number): number {
  if (action === Action.Wander)
    return 3;
  if (action === Action.Idle)
    return 4;
  // Seek/Recover → by serviced need: Thirst→Water, Hunger→Food, Energy→Rest.
  return activeNeed >= 0 && activeNeed < 3 ? activeNeed : 4;
}

/** Age brackets × sex for one species at the current instant. */
export interface Pyramid {
  labels: string[];
  male: number[];
  female: number[];
}

/** Live + cumulative figures for one species (the stats panel). */
export interface SpeciesStats {
  count: number;
  males: number;
  females: number;
  pregnant: number;
  youngestAge: number;
  oldestAge: number;
  averageAge: number;
  /** Cumulative since the run started. */
  births: number;
  deaths: number;
  /** Cumulative deaths per cause (index = NeedType, last = old age). */
  deathsByCause: number[];
}

export interface Metrics {
  /** Sample tick per time-series point. */
  readonly labels: number[];
  /** Population over time, one array per species (index = species id). */
  readonly population: number[][];
  /** Deaths per sample interval: `deaths[species][cause][sample]`. */
  readonly deaths: number[][][];
  /** Mean personality over time: `personalityMean[species][axis][sample]`. */
  readonly personalityMean: number[][][];
  /** Append the current population + accumulated deaths to the time-series. */
  sample: (sim: Simulation) => void;
  /** Tally `died` / `born` events since the last sample. */
  ingestEvents: (events: readonly SimEvent[]) => void;
  /** Current per-species activity counts: `[speciesId][activityBucket]`. */
  snapshotActivity: (sim: Simulation) => number[][];
  /** Current age × sex pyramid for one species. */
  snapshotPyramid: (sim: Simulation, speciesId: number) => Pyramid;
  /** Live + cumulative statistics for one species. */
  snapshotStats: (sim: Simulation, speciesId: number) => SpeciesStats;
}

/**
 * Display-only metrics collector. Reads sim state and the event stream but never
 * writes back, so determinism is untouched. Pure (no DOM) — usable headlessly.
 */
export function createMetrics(): Metrics {
  const speciesCount = SPECIES.length;
  const labels: number[] = [];
  const population = SPECIES.map(() => [] as number[]);
  // Deaths are per species AND per cause; the time-series is ring-buffered while
  // the totals accumulate for the whole run (the stats panel's percentages).
  const deaths = SPECIES.map(() => Array.from({ length: CAUSE_COUNT }, () => [] as number[]));
  const deathAccum = SPECIES.map(() => Array.from({ length: CAUSE_COUNT }, () => 0));
  const deathTotals = SPECIES.map(() => Array.from({ length: CAUSE_COUNT }, () => 0));
  const birthTotals = SPECIES.map(() => 0);
  // Population-mean personality per axis over time — shows selection drift
  // (e.g. faithful creatures dying out leaving the promiscuous).
  const personalityMean = SPECIES.map(() => Array.from({ length: PERSONALITY_COUNT }, () => [] as number[]));

  const trim = (arr: number[]): void => {
    if (arr.length > HISTORY)
      arr.shift();
  };

  return {
    labels,
    population,
    deaths,
    personalityMean,
    sample(sim) {
      labels.push(sim.tick);
      trim(labels);
      const counts = Array.from({ length: speciesCount }, () => 0);
      const speciesIds = sim.world.getStore(SpeciesIdDef);
      for (const [, sid] of speciesIds)
        counts[sid] += 1;
      for (let s = 0; s < speciesCount; s++) {
        population[s].push(counts[s]);
        trim(population[s]);
        for (let c = 0; c < CAUSE_COUNT; c++) {
          deaths[s][c].push(deathAccum[s][c]);
          trim(deaths[s][c]);
          deathAccum[s][c] = 0;
        }
      }
      // Mean personality per axis per species (0 when a species is empty).
      const persStore = sim.world.getStore(PersonalityDef);
      const persSum = SPECIES.map(() => new Float64Array(PERSONALITY_COUNT));
      for (const [id, vec] of persStore) {
        const s = speciesIds.get(id);
        if (s === undefined)
          continue;
        for (let a = 0; a < PERSONALITY_COUNT; a++)
          persSum[s][a] += vec[a];
      }
      for (let s = 0; s < speciesCount; s++) {
        for (let a = 0; a < PERSONALITY_COUNT; a++) {
          personalityMean[s][a].push(counts[s] > 0 ? persSum[s][a] / counts[s] : 0);
          trim(personalityMean[s][a]);
        }
      }
    },
    ingestEvents(events) {
      for (const e of events) {
        if (e.species === undefined || e.species < 0 || e.species >= speciesCount)
          continue;
        if (e.type === EventType.Died && e.need !== undefined && e.need >= 0 && e.need < CAUSE_COUNT) {
          deathAccum[e.species][e.need] += 1;
          deathTotals[e.species][e.need] += 1;
        }
        else if (e.type === EventType.Born) {
          birthTotals[e.species] += 1;
        }
      }
    },
    snapshotActivity(sim) {
      const result = SPECIES.map(() => Array.from({ length: ACTIVITY_COUNT }, () => 0));
      const brains = sim.world.getStore(BrainDef);
      const speciesIds = sim.world.getStore(SpeciesIdDef);
      for (const [id, b] of brains) {
        const s = speciesIds.get(id)!;
        result[s][activityBucket(b.action, b.activeNeed)] += 1;
      }
      return result;
    },
    snapshotPyramid(sim, speciesId) {
      const maxAge = Math.max(1, Math.ceil(SPECIES[speciesId].life.mortalityRareYears));
      const bracket = maxAge / PYRAMID_BRACKETS;
      const male = Array.from({ length: PYRAMID_BRACKETS }, () => 0);
      const female = Array.from({ length: PYRAMID_BRACKETS }, () => 0);
      const lifes = sim.world.getStore(LifeDef);
      const speciesIds = sim.world.getStore(SpeciesIdDef);
      for (const [id, life] of lifes) {
        if (speciesIds.get(id) !== speciesId)
          continue;
        const age = ageInYears(sim.tick, life.birthTick);
        let b = Math.floor(age / bracket);
        if (b < 0)
          b = 0;
        if (b >= PYRAMID_BRACKETS)
          b = PYRAMID_BRACKETS - 1; // rare elders past the top bracket fold in
        if (life.sex === Sex.Male)
          male[b] += 1;
        else
          female[b] += 1;
      }
      const labels: string[] = [];
      for (let i = 0; i < PYRAMID_BRACKETS; i++)
        labels.push(`${Math.round(i * bracket)}–${Math.round((i + 1) * bracket)}`);
      return { labels, male, female };
    },
    snapshotStats(sim, speciesId) {
      const lifes = sim.world.getStore(LifeDef);
      const speciesIds = sim.world.getStore(SpeciesIdDef);
      let count = 0;
      let males = 0;
      let females = 0;
      let pregnant = 0;
      let youngest = Infinity;
      let oldest = -Infinity;
      let ageSum = 0;
      for (const [id, life] of lifes) {
        if (speciesIds.get(id) !== speciesId)
          continue;
        count += 1;
        const age = ageInYears(sim.tick, life.birthTick);
        ageSum += age;
        youngest = Math.min(youngest, age);
        oldest = Math.max(oldest, age);
        if (life.sex === Sex.Male)
          males += 1;
        else
          females += 1;
        if (life.pregnantUntilTick >= 0)
          pregnant += 1;
      }
      const deathsByCause = deathTotals[speciesId].slice();
      return {
        count,
        males,
        females,
        pregnant,
        youngestAge: count > 0 ? youngest : 0,
        oldestAge: count > 0 ? oldest : 0,
        averageAge: count > 0 ? ageSum / count : 0,
        births: birthTotals[speciesId],
        deaths: deathsByCause.reduce((a, b) => a + b, 0),
        deathsByCause,
      };
    },
  };
}
