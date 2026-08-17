import { describe, expect, it } from 'vitest';

import { createSimulation } from '../src/sim/simulation';

describe('simulation determinism', () => {
  it('same seed → identical state hash after 1000 ticks', () => {
    const a = createSimulation(1234, 500);
    const b = createSimulation(1234, 500);
    for (let i = 0; i < 1000; i++) {
      a.step();
      b.step();
    }
    expect(a.stateHash()).toBe(b.stateHash());
    expect(a.population()).toBe(b.population());
  });

  it('different seeds diverge', () => {
    const a = createSimulation(1, 500);
    const b = createSimulation(2, 500);
    for (let i = 0; i < 300; i++) {
      a.step();
      b.step();
    }
    expect(a.stateHash()).not.toBe(b.stateHash());
  });
});

describe('simulation behaviour', () => {
  it('agents survive by reaching water (population mostly stable)', () => {
    const sim = createSimulation(1337, 800);
    const start = sim.population();
    for (let i = 0; i < 500; i++)
      sim.step();
    expect(sim.population()).toBeGreaterThan(start * 0.5);
  });
});

describe('food (M2)', () => {
  it('agents survive long-term when food is available', () => {
    // 2000 ticks is long enough that hunger alone would kill everyone if they
    // never ate — surviving proves the food loop closes.
    const sim = createSimulation(1337, 800);
    const start = sim.population();
    for (let i = 0; i < 2000; i++)
      sim.step();
    expect(sim.population()).toBeGreaterThan(start * 0.5);
  });

  it('with no food, hunger eventually kills the population', () => {
    const sim = createSimulation(1337, 400, 0); // bushFraction 0 → no bushes
    for (let i = 0; i < 2500; i++)
      sim.step();
    expect(sim.population()).toBeLessThan(400 * 0.2);
  });
});
