import { describe, expect, it } from 'vitest';

import { createGenealogy } from '../src/metrics/genealogy';
import { LifeDef } from '../src/sim/components';
import { EventType } from '../src/sim/events';
import { DEFAULT_SETUP } from '../src/sim/setup';
import { createSimulation } from '../src/sim/simulation';

function cfg(seed: number, humanCount: number, deerCount = 0, bushFraction = DEFAULT_SETUP.bushFraction) {
  return { ...DEFAULT_SETUP, seed, humanCount, deerCount, bushFraction };
}

describe('genealogy registry', () => {
  it('seeds the founder population as rootless people', () => {
    const sim = createSimulation(cfg(1, 0, 200));
    const g = createGenealogy();
    g.seedFounders(sim);
    let founders = 0;
    for (const [id] of sim.world.getStore(LifeDef)) {
      const p = g.get(id);
      expect(p).toBeDefined();
      expect(p!.motherId).toBe(-1);
      expect(p!.fatherId).toBe(-1);
      founders += 1;
    }
    expect(founders).toBeGreaterThan(0);
  });

  it('links births to parents and stamps deaths', () => {
    const sim = createSimulation(cfg(7, 0, 400));
    const g = createGenealogy();
    g.seedFounders(sim);
    let sawChildWithParent = false;
    let sawDeath = false;
    for (let i = 0; i < 4000; i++) {
      sim.step();
      g.record(sim);
      for (const e of sim.events) {
        if (e.type === EventType.Born && e.mother !== undefined && e.mother >= 0) {
          expect(g.get(e.entity)).toBeDefined();
          const mom = g.get(e.mother);
          if (mom) {
            expect(mom.childrenIds).toContain(e.entity);
            sawChildWithParent = true;
          }
        }
        else if (e.type === EventType.Died) {
          const p = g.get(e.entity);
          if (p) {
            expect(p.deathTick).toBe(e.tick);
            expect(p.deathCause).toBe(e.need ?? -1);
            sawDeath = true;
          }
        }
      }
    }
    expect(sawChildWithParent).toBe(true);
    expect(sawDeath).toBe(true);
  });

  it('recording genealogy never affects the sim state hash', () => {
    const a = createSimulation(cfg(3, 100, 100));
    const b = createSimulation(cfg(3, 100, 100));
    const g = createGenealogy();
    g.seedFounders(b);
    for (let i = 0; i < 600; i++) {
      a.step();
      b.step();
      g.record(b);
    }
    expect(a.stateHash()).toBe(b.stateHash());
  });
});
