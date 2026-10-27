import { describe, expect, it } from 'vitest';

import { makeSeededRng } from '@pierre/ecs/modules/rng';

import { INCEST_PARENT_CHILD_AVOID, INCEST_SIBLING_AVOID } from '../src/config';
import { type Life, LifeDef, type MaybeEntityId, Sex, SpeciesIdDef } from '../src/sim/components';
import { fitGompertz, gompertzSurvival, hellinCount } from '../src/sim/distribution';
import { EventType, OLD_AGE_CAUSE } from '../src/sim/events';
import { ageInYears } from '../src/sim/life';
import { createSimulation } from '../src/sim/simulation';
import { DEFAULT_SETUP } from '../src/sim/setup';
import { SpeciesId } from '../src/sim/species';
import { kinAvoidance } from '../src/sim/systems/reproduction';

function cfg(seed: number, humanCount: number, deerCount = 0, bushFraction = DEFAULT_SETUP.bushFraction) {
  return { ...DEFAULT_SETUP, seed, humanCount, deerCount, bushFraction };
}

describe('life-cycle determinism', () => {
  it('same seed → identical hash with reproduction and mortality active', () => {
    const a = createSimulation(cfg(2024, 300, 150));
    const b = createSimulation(cfg(2024, 300, 150));
    for (let i = 0; i < 1500; i++) {
      a.step();
      b.step();
    }
    expect(a.stateHash()).toBe(b.stateHash());
    expect(a.population()).toBe(b.population());
  });
});

describe('spawning', () => {
  it('assigns both sexes and a spread of ages', () => {
    const sim = createSimulation(cfg(1337, 400, 100));
    const lifes = sim.world.getStore(LifeDef);
    let males = 0;
    let females = 0;
    let minAge = Infinity;
    let maxAge = -Infinity;
    for (const [, life] of lifes) {
      if (life.sex === Sex.Male)
        males += 1;
      else
        females += 1;
      const age = ageInYears(0, life.birthTick);
      minAge = Math.min(minAge, age);
      maxAge = Math.max(maxAge, age);
    }
    expect(males).toBeGreaterThan(0);
    expect(females).toBeGreaterThan(0);
    expect(minAge).toBeGreaterThanOrEqual(0);
    // Young-skewed spread still reaches adult ages so breeding can start.
    expect(maxAge).toBeGreaterThan(18);
  });
});

describe('reproduction', () => {
  it('emits Born events and sustains the population', () => {
    // Deer graze grassland and breed; food is available so the loop closes —
    // ongoing births keep the population from collapsing over many years.
    const sim = createSimulation(cfg(1337, 0, 400));
    const start = sim.population();
    let births = 0;
    let peak = start;
    for (let i = 0; i < 3000; i++) {
      sim.step();
      births += sim.events.filter(e => e.type === EventType.Born).length;
      peak = Math.max(peak, sim.population());
    }
    expect(births).toBeGreaterThan(0);
    expect(sim.population()).toBeGreaterThan(start * 0.5);
    // Reproduction can push the population above its starting size at some point.
    expect(peak).toBeGreaterThanOrEqual(start);
  });

  it('newborns are the same species as their parents', () => {
    const sim = createSimulation(cfg(99, 0, 400));
    const speciesIds = sim.world.getStore(SpeciesIdDef);
    for (let i = 0; i < 3000; i++) {
      sim.step();
      for (const e of sim.events) {
        if (e.type === EventType.Born)
          expect(speciesIds.get(e.entity)).toBe(SpeciesId.Deer);
      }
    }
  });

  it('records both parents on the newborn Life component', () => {
    const sim = createSimulation(cfg(7, 0, 400));
    const lifes = sim.world.getStore(LifeDef);
    let checked = 0;
    for (let i = 0; i < 3000 && checked < 5; i++) {
      sim.step();
      for (const e of sim.events) {
        if (e.type === EventType.Born) {
          const life = lifes.get(e.entity);
          expect(life).toBeDefined();
          expect(life!.motherId).toBe(e.mother);
          expect(life!.fatherId).toBe(e.father);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe('mortality', () => {
  it('creatures die of old age over a long, well-fed run', () => {
    const sim = createSimulation(cfg(7, 0, 400));
    let oldAgeDeaths = 0;
    for (let i = 0; i < 6000; i++) {
      sim.step();
      oldAgeDeaths += sim.events.filter(e => e.type === EventType.Died && e.need === OLD_AGE_CAUSE).length;
    }
    expect(oldAgeDeaths).toBeGreaterThan(0);
  });
});

describe('Hellin multiples', () => {
  it('P(≥2) ≈ twinRate over many rolls', () => {
    const rng = makeSeededRng(42);
    const p = 0.03;
    const n = 200_000;
    let multiples = 0;
    for (let i = 0; i < n; i++) {
      if (hellinCount(rng, p) >= 2)
        multiples += 1;
    }
    expect(multiples / n).toBeCloseTo(p, 2);
  });

  it('always bears at least one', () => {
    const rng = makeSeededRng(1);
    for (let i = 0; i < 1000; i++)
      expect(hellinCount(rng, 0.5)).toBeGreaterThanOrEqual(1);
  });
});

describe('Gompertz mortality fit', () => {
  it('matches the two authored percentiles', () => {
    const p = fitGompertz(80, 100);
    expect(gompertzSurvival(80, p)).toBeCloseTo(0.5, 2);
    expect(gompertzSurvival(100, p)).toBeCloseTo(0.01, 2);
  });

  it('produces a long tail past the rare percentile (no hard cap)', () => {
    const p = fitGompertz(12, 18); // deer
    // A rare fraction survives beyond the 99th percentile age.
    expect(gompertzSurvival(20, p)).toBeGreaterThan(0);
    expect(gompertzSurvival(18, p)).toBeCloseTo(0.01, 2);
  });
});

describe('consanguinity', () => {
  // Plain numbers stand in for entity ids: kinAvoidance only compares them.
  const makeLife = (motherId: number, fatherId: number): Life => ({
    sex: Sex.Female,
    birthTick: 0,
    cooldownUntilTick: 0,
    pregnantUntilTick: -1,
    pendingOffspring: 0,
    mateId: -1,
    motherId: motherId as MaybeEntityId,
    fatherId: fatherId as MaybeEntityId,
    grievingUntilTick: -1,
  });

  it('flags parent/child and siblings, but not founders or unrelated pairs', () => {
    // b (id 1) is a's mother.
    expect(kinAvoidance(makeLife(1, 2), makeLife(-1, -1), 10, 1)).toBe(INCEST_PARENT_CHILD_AVOID);
    // a (id 10) is b's father.
    expect(kinAvoidance(makeLife(-1, -1), makeLife(3, 10), 10, 11)).toBe(INCEST_PARENT_CHILD_AVOID);
    // share a mother (5) → siblings.
    expect(kinAvoidance(makeLife(5, 6), makeLife(5, 7), 10, 11)).toBe(INCEST_SIBLING_AVOID);
    // two founders (−1/−1) must NOT count as siblings.
    expect(kinAvoidance(makeLife(-1, -1), makeLife(-1, -1), 10, 11)).toBe(0);
    // unrelated.
    expect(kinAvoidance(makeLife(1, 2), makeLife(3, 4), 10, 11)).toBe(0);
  });
});
