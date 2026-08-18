import type { SimEvent } from '../sim/events';
import type { Simulation } from '../sim/simulation';

import { Action, BrainDef, NEED_COUNT, SpeciesIdDef } from '../sim/components';
import { EventType } from '../sim/events';
import { SPECIES } from '../sim/species';

/** Sample the time-series once every this many ticks (10 = 1/sim-second). */
export const SAMPLE_TICKS = 10;
/** Ring-buffer length: how many samples of history to keep. */
export const HISTORY = 300;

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

export interface Metrics {
  /** Sample tick per time-series point. */
  readonly labels: number[];
  /** Population over time, one array per species (index = species id). */
  readonly population: number[][];
  /** Deaths per sample interval, one array per NeedType cause. */
  readonly deaths: number[][];
  /** Append the current population + accumulated deaths to the time-series. */
  sample: (sim: Simulation) => void;
  /** Tally `died` events (by cause) since the last sample. */
  ingestEvents: (events: readonly SimEvent[]) => void;
  /** Current per-species activity counts: `[speciesId][activityBucket]`. */
  snapshotActivity: (sim: Simulation) => number[][];
}

/**
 * Display-only metrics collector. Reads sim state and the event stream but never
 * writes back, so determinism is untouched. Pure (no DOM) — usable headlessly.
 */
export function createMetrics(): Metrics {
  const speciesCount = SPECIES.length;
  const labels: number[] = [];
  const population = SPECIES.map(() => [] as number[]);
  const deaths = Array.from({ length: NEED_COUNT }, () => [] as number[]);
  const deathAccum = Array.from({ length: NEED_COUNT }, () => 0);

  const trim = (arr: number[]): void => {
    if (arr.length > HISTORY)
      arr.shift();
  };

  return {
    labels,
    population,
    deaths,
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
      }
      for (let c = 0; c < NEED_COUNT; c++) {
        deaths[c].push(deathAccum[c]);
        trim(deaths[c]);
        deathAccum[c] = 0;
      }
    },
    ingestEvents(events) {
      for (const e of events) {
        if (e.type === EventType.Died && e.need !== undefined && e.need >= 0)
          deathAccum[e.need] += 1;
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
  };
}
