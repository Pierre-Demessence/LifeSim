import { describe, expect, it } from 'vitest';

import { EventType } from '../src/sim/events';
import { DEFAULT_SETUP } from '../src/sim/setup';
import { createSimulation } from '../src/sim/simulation';

/** Mirror the old positional signature: deerCount defaults to 0. */
function cfg(seed: number, humanCount: number, bushFraction = DEFAULT_SETUP.bushFraction, deerCount = 0) {
  return { ...DEFAULT_SETUP, seed, humanCount, bushFraction, deerCount };
}

describe('unified creature model', () => {
  it('same seed → identical run with two species', () => {
    const a = createSimulation(cfg(4242, 300, 0.02, 100));
    const b = createSimulation(cfg(4242, 300, 0.02, 100));
    for (let i = 0; i < 800; i++) {
      a.step();
      b.step();
    }
    expect(a.stateHash()).toBe(b.stateHash());
    expect(a.population()).toBe(b.population());
  });

  it('herbivores survive by grazing grassland with no bushes', () => {
    // No bushes at all: humans would starve, but deer graze the ground.
    const sim = createSimulation(cfg(1337, 0, 0, 300));
    const start = sim.population();
    expect(start).toBeGreaterThan(0);
    for (let i = 0; i < 2000; i++)
      sim.step();
    expect(sim.population()).toBeGreaterThan(start * 0.5);
  });

  it('emits a Died event when a creature starves', () => {
    // No food and enough humans that some starve within the run.
    const sim = createSimulation(cfg(1337, 200, 0));
    let sawDeath = false;
    for (let i = 0; i < 2500 && !sawDeath; i++) {
      sim.step();
      if (sim.events.some(e => e.type === EventType.Died))
        sawDeath = true;
    }
    expect(sawDeath).toBe(true);
  });
});
