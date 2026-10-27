import type { EntityId } from '@pierre/ecs/entity-id';

import type { Life, SexId } from '../src/sim/components';
import type { SimContext } from '../src/sim/context';
import type { Simulation } from '../src/sim/simulation';

import { makeSeededRng } from '@pierre/ecs/modules/rng';
import { describe, expect, it } from 'vitest';

import { BOND_MAX, NEEDS_MAX, REPRO_CHECK_TICKS, TICKS_PER_YEAR } from '../src/config';
import { BondsDef, BrainDef, LifeDef, MemoryDef, NEED_COUNT, Sex } from '../src/sim/components';
import { fitGompertz } from '../src/sim/distribution';
import { EventType } from '../src/sim/events';
import { killCreature } from '../src/sim/kill';
import { daysToTicks } from '../src/sim/life';
import { isPassable } from '../src/sim/map';
import { DEFAULT_SETUP } from '../src/sim/setup';
import { createSimulation } from '../src/sim/simulation';
import { spawnCreature } from '../src/sim/spawn';
import { SPECIES, SpeciesId } from '../src/sim/species';
import { addBond, reproductionSystem } from '../src/sim/systems/reproduction';
import { ATTRIBUTE_COUNT, PERSONALITY_COUNT } from '../src/sim/traits';

const HUMAN = SPECIES[SpeciesId.Human];

function emptySim(): Simulation {
  return createSimulation({ ...DEFAULT_SETUP, width: 64, height: 64, humanCount: 0, deerCount: 0 });
}

function ctxOf(sim: Simulation, tick: number): SimContext {
  return {
    world: sim.world,
    spatial: sim.spatial,
    rng: makeSeededRng(1),
    lifeRng: makeSeededRng(2),
    terrain: sim.terrain,
    food: sim.food,
    mortality: SPECIES.map(s => fitGompertz(s.life.mortalityMedianYears, s.life.mortalityRareYears)),
    events: [],
    dying: new Set(),
    tick,
  };
}

/** A well-fed adult human at the first passable tile, with a crafted Life. */
function adult(sim: Simulation, sex: SexId, tick: number, life: Partial<Life> = {}): EntityId {
  const { w } = sim.terrain;
  let i = 0;
  while (!isPassable(sim.terrain, i % w, Math.floor(i / w)))
    i++;
  return spawnCreature(sim.world, {
    speciesId: SpeciesId.Human,
    x: (i % w) + 0.5,
    y: Math.floor(i / w) + 0.5,
    needs: new Float32Array(NEED_COUNT).fill(NEEDS_MAX),
    attributes: new Uint16Array(ATTRIBUTE_COUNT).fill(50),
    personality: new Float32Array(PERSONALITY_COUNT).fill(0.5),
    life: { sex, birthTick: tick - 25 * TICKS_PER_YEAR, cooldownUntilTick: 0, pregnantUntilTick: -1, pendingOffspring: 0, mateId: -1, motherId: -1, fatherId: -1, grievingUntilTick: -1, ...life },
  });
}

/** First tick ≥ `from` on which `id` runs its staggered conception check. */
function checkTickFor(id: number, from: number): number {
  let t = from;
  while ((t + id) % REPRO_CHECK_TICKS !== 0)
    t++;
  return t;
}

describe('single death path', () => {
  it('emits one Died event even when two causes fire in the same tick', () => {
    const sim = emptySim();
    const ctx = ctxOf(sim, 100);
    const id = adult(sim, Sex.Female, ctx.tick);
    expect(killCreature(ctx, id, 0)).toBe(true);
    expect(killCreature(ctx, id, 3)).toBe(false);
    const died = ctx.events.filter(e => e.type === EventType.Died && e.entity === id);
    expect(died).toHaveLength(1);
    expect(died[0].need).toBe(0);
    expect(ctx.dying.has(id)).toBe(true);
  });

  it('detaches the dead from every partner and starts their grief at the death tick', () => {
    const sim = emptySim();
    const ctx = ctxOf(sim, 500);
    const bonds = sim.world.getStore(BondsDef);
    const lifes = sim.world.getStore(LifeDef);
    const dead = adult(sim, Sex.Male, ctx.tick);
    const widowA = adult(sim, Sex.Female, ctx.tick);
    const widowB = adult(sim, Sex.Female, ctx.tick);
    for (const w of [widowA, widowB]) {
      bonds.get(dead)!.add(w);
      bonds.get(w)!.add(dead);
    }
    killCreature(ctx, dead, 3);
    const grief = ctx.tick + daysToTicks(HUMAN.repro.grievingDays ?? 0);
    for (const w of [widowA, widowB]) {
      expect(bonds.get(w)!.has(dead)).toBe(false);
      expect(lifes.get(w)!.grievingUntilTick).toBe(grief);
    }
  });

  it('evicting the oldest bond at capacity detaches both sides', () => {
    const sim = emptySim();
    const bonds = sim.world.getStore(BondsDef);
    const hub = adult(sim, Sex.Male, 0);
    const partners: EntityId[] = [];
    for (let k = 0; k <= BOND_MAX; k++)
      partners.push(adult(sim, Sex.Female, 0));
    for (const p of partners)
      addBond(bonds, hub, p);
    const [evicted, ...kept] = partners;
    expect(bonds.get(hub)!.has(evicted)).toBe(false);
    expect(bonds.get(evicted)!.has(hub)).toBe(false);
    for (const p of kept) {
      expect(bonds.get(hub)!.has(p)).toBe(true);
      expect(bonds.get(p)!.has(hub)).toBe(true);
    }
  });

  it('never emits two Died events for one creature over a long run', () => {
    const sim = createSimulation({ ...DEFAULT_SETUP, seed: 7, humanCount: 0, deerCount: 400 });
    const seen = new Set<number>();
    for (let i = 0; i < 3000; i++) {
      sim.step();
      for (const e of sim.events) {
        if (e.type !== EventType.Died)
          continue;
        expect(seen.has(e.entity)).toBe(false);
        seen.add(e.entity);
      }
    }
    expect(seen.size).toBeGreaterThan(0);
  });
});

describe('dying creatures take no reproductive action', () => {
  it('a mother dying at term bears no young', () => {
    for (const dies of [false, true]) {
      const sim = emptySim();
      const ctx = ctxOf(sim, 1000);
      const mother = adult(sim, Sex.Female, ctx.tick, { pregnantUntilTick: 1000, pendingOffspring: 1 });
      if (dies)
        killCreature(ctx, mother, 3);
      reproductionSystem.run(ctx);
      const births = ctx.events.filter(e => e.type === EventType.Born).length;
      expect(births).toBe(dies ? 0 : 1);
    }
  });

  it('a dying female does not conceive, and a dying male is not chosen', () => {
    for (const who of ['none', 'female', 'male'] as const) {
      const sim = emptySim();
      const female = adult(sim, Sex.Female, 0);
      const male = adult(sim, Sex.Male, 0);
      const ctx = ctxOf(sim, checkTickFor(female, 30 * TICKS_PER_YEAR));
      // Re-anchor ages to the chosen tick so both are 25-year-old adults.
      for (const id of [female, male])
        sim.world.getStore(LifeDef).get(id)!.birthTick = ctx.tick - 25 * TICKS_PER_YEAR;
      if (who === 'female')
        killCreature(ctx, female, 3);
      if (who === 'male')
        killCreature(ctx, male, 3);
      reproductionSystem.run(ctx);
      const pregnant = sim.world.getStore(LifeDef).get(female)!.pregnantUntilTick >= 0;
      expect(pregnant).toBe(who === 'none');
    }
  });
});

describe('state hash coverage', () => {
  it('changes when memory, goal, wander target or starvation counter change', () => {
    const sim = createSimulation({ ...DEFAULT_SETUP, width: 64, height: 64, humanCount: 5, deerCount: 0 });
    const id = [...sim.world.getStore(BrainDef).keys()][0];
    const brain = sim.world.getStore(BrainDef).get(id)!;
    const mem = sim.world.getStore(MemoryDef).get(id)!;
    const base = sim.stateHash();

    const mutations: [string, () => void, () => void][] = [
      ['water memory', () => mem.water.add(123), () => mem.water.delete(123)],
      ['food memory', () => mem.food.add(321), () => mem.food.delete(321)],
      ['goal tile', () => { brain.goalTile = 42; }, () => { brain.goalTile = -1; }],
      ['wander target', () => { brain.targetX += 3; }, () => { brain.targetX -= 3; }],
      ['starvation counter', () => { brain.sinceEmptyTicks = 9; }, () => { brain.sinceEmptyTicks = 0; }],
    ];
    for (const [name, apply, revert] of mutations) {
      apply();
      expect(sim.stateHash(), name).not.toBe(base);
      revert();
      expect(sim.stateHash(), `${name} (reverted)`).toBe(base);
    }
  });
});
