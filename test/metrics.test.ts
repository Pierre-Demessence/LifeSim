import { describe, expect, it } from 'vitest';

import { createMetrics, SAMPLE_TICKS } from '../src/metrics/collector';
import { NEED_COUNT } from '../src/sim/components';
import { EventType } from '../src/sim/events';
import { DEFAULT_SETUP } from '../src/sim/setup';
import { createSimulation } from '../src/sim/simulation';
import { SPECIES } from '../src/sim/species';

/** Mirror the old positional signature: deerCount defaults to 0. */
function cfg(seed: number, humanCount: number, bushFraction = DEFAULT_SETUP.bushFraction, deerCount = 0) {
  return { ...DEFAULT_SETUP, seed, humanCount, bushFraction, deerCount };
}

describe('metrics collector', () => {
  it('records population and activity for two species', () => {
    const sim = createSimulation(cfg(4242, 300, 0.02, 100));
    const m = createMetrics();
    for (let i = 0; i < 500; i++) {
      sim.step();
      m.ingestEvents(sim.events);
      if (sim.tick % SAMPLE_TICKS === 0)
        m.sample(sim);
    }
    expect(m.labels.length).toBeGreaterThan(0);
    expect(m.population.length).toBe(SPECIES.length);
    for (const series of m.population)
      expect(series.length).toBe(m.labels.length);

    // Every living creature falls into exactly one activity bucket.
    const activity = m.snapshotActivity(sim);
    const totalActive = activity.flat().reduce((a, b) => a + b, 0);
    expect(totalActive).toBe(sim.population());
  });

  it('records deaths by cause when creatures starve', () => {
    const sim = createSimulation(cfg(1337, 200, 0)); // no food → they starve
    const m = createMetrics();
    for (let i = 0; i < 2500; i++) {
      sim.step();
      m.ingestEvents(sim.events);
      if (sim.tick % SAMPLE_TICKS === 0)
        m.sample(sim);
    }
    // deaths[species][cause][sample]: one cause bucket per NeedType plus old age.
    expect(m.deaths.length).toBe(SPECIES.length);
    for (const perCause of m.deaths)
      expect(perCause.length).toBe(NEED_COUNT + 1);
    const totalDeaths = m.deaths.flat(2).reduce((a, b) => a + b, 0);
    expect(totalDeaths).toBeGreaterThan(0);
  });
});

describe('per-species snapshots', () => {
  it('pyramid buckets sum to the species population and agree with stats', () => {
    const sim = createSimulation(cfg(1337, 300, 0.02, 150));
    const m = createMetrics();
    for (let i = 0; i < 400; i++) {
      sim.step();
      m.ingestEvents(sim.events);
      if (sim.tick % SAMPLE_TICKS === 0)
        m.sample(sim);
    }
    for (let s = 0; s < SPECIES.length; s++) {
      const pyr = m.snapshotPyramid(sim, s);
      const stats = m.snapshotStats(sim, s);
      const pyrTotal = pyr.male.reduce((a, b) => a + b, 0) + pyr.female.reduce((a, b) => a + b, 0);
      expect(pyr.labels.length).toBe(pyr.male.length);
      expect(pyrTotal).toBe(stats.count);
      expect(stats.males + stats.females).toBe(stats.count);
      if (stats.count > 0)
        expect(stats.oldestAge).toBeGreaterThanOrEqual(stats.youngestAge);
    }
  });

  it('tallies cumulative births since start', () => {
    const sim = createSimulation(cfg(7, 0, 0.02, 300)); // deer breed
    const m = createMetrics();
    let births = 0;
    for (let i = 0; i < 3000; i++) {
      sim.step();
      births += sim.events.filter(e => e.type === EventType.Born).length;
      m.ingestEvents(sim.events);
    }
    expect(births).toBeGreaterThan(0);
    expect(m.snapshotStats(sim, 1).births).toBe(births); // species 1 = deer
  });
});
