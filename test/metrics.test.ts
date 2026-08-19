import { describe, expect, it } from 'vitest';

import { createMetrics, SAMPLE_TICKS } from '../src/metrics/collector';
import { NEED_COUNT } from '../src/sim/components';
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
    expect(m.deaths.length).toBe(NEED_COUNT);
    const totalDeaths = m.deaths.flat().reduce((a, b) => a + b, 0);
    expect(totalDeaths).toBeGreaterThan(0);
  });
});
