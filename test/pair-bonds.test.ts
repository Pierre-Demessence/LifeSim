import { describe, expect, it } from 'vitest';

import { BondsDef } from '../src/sim/components';
import { EventType } from '../src/sim/events';
import { createSimulation } from '../src/sim/simulation';
import { DEFAULT_SETUP } from '../src/sim/setup';

function cfg(seed: number, humanCount: number, deerCount = 0) {
  return { ...DEFAULT_SETUP, seed, humanCount, deerCount };
}

describe('pair bonds', () => {
  it('records bonds bidirectionally when a Bonded event fires', () => {
    const sim = createSimulation(cfg(1337, 0, 400));
    const bonds = sim.world.getStore(BondsDef);
    let bonded = 0;
    for (let i = 0; i < 3000 && bonded < 20; i++) {
      sim.step();
      for (const e of sim.events) {
        if (e.type !== EventType.Bonded || e.partner === undefined)
          continue;
        bonded += 1;
        // Both partners hold each other the tick the bond forms.
        expect(bonds.get(e.entity)?.has(e.partner)).toBe(true);
        expect(bonds.get(e.partner)?.has(e.entity)).toBe(true);
      }
    }
    expect(bonded).toBeGreaterThan(0);
  });

  it('lets mothers re-mate with the same partner and keep multiple partners', () => {
    // Deer sustain a large breeding population in the test harness. Collect each
    // mother's fathers across all her births.
    const sim = createSimulation(cfg(1337, 0, 400));
    const fathersByMother = new Map<number, Map<number, number>>();
    for (let i = 0; i < 3000; i++) {
      sim.step();
      for (const e of sim.events) {
        if (e.type !== EventType.Born || e.mother === undefined || e.father === undefined || e.father < 0)
          continue;
        const fathers = fathersByMother.get(e.mother) ?? new Map<number, number>();
        fathers.set(e.father, (fathers.get(e.father) ?? 0) + 1);
        fathersByMother.set(e.mother, fathers);
      }
    }

    let remated = false; // a mother bore ≥2 children with one father
    let multiPartner = false; // a mother bore children with ≥2 fathers
    for (const fathers of fathersByMother.values()) {
      for (const count of fathers.values()) {
        if (count >= 2)
          remated = true;
      }
      if (fathers.size >= 2)
        multiPartner = true;
    }

    // Re-mating with an established partner is the core "cleaner trees" behaviour;
    // multi-partner mothers confirm polygamy is still reachable.
    expect(remated).toBe(true);
    expect(multiPartner).toBe(true);
  });
});
