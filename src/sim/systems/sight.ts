import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { MaybeEntityId } from '../components';
import type { SimContext } from '../context';

import { TICKS_PER_YEAR } from '../../config';
import { BondsDef, BrainDef, KinMemoryDef, LifeDef, MemoryDef, PositionDef, SpeciesIdDef } from '../components';
import { adjacentToWater, inBounds, isPassable, tileIndex } from '../map';
import { remember } from '../memory';
import { SPECIES } from '../species';

/**
 * Field of view: each creature periodically reveals resources within its sight
 * radius and remembers them, and notes the last-seen tile of any tracked kin
 * (bonded partners, and parents while young) in view. Discovered water/food feed
 * the memory movement steers by; the kin sightings feed cohesion. No creature is
 * omniscient. Deterministic: fixed scan order and a tick-gated cadence, staggered
 * by id so the scan cost spreads across ticks instead of spiking on one.
 */
export const sightSystem: SchedulableSystem<SimContext> = {
  name: 'sight',
  runAfter: ['needsDecay'],
  run(ctx) {
    const brains = ctx.world.getStore(BrainDef);
    const positions = ctx.world.getStore(PositionDef);
    const speciesIds = ctx.world.getStore(SpeciesIdDef);
    const memories = ctx.world.getStore(MemoryDef);
    const bondsStore = ctx.world.getStore(BondsDef);
    const kinStore = ctx.world.getStore(KinMemoryDef);
    const lifes = ctx.world.getStore(LifeDef);
    const { terrain, food, tick } = ctx;

    for (const [id] of brains) {
      const species = SPECIES[speciesIds.get(id)!];
      if ((tick + id) % species.sightEvery !== 0)
        continue;
      const p = positions.get(id)!;
      const mem = memories.get(id)!;
      const cx = Math.floor(p.x);
      const cy = Math.floor(p.y);
      const r = species.sightRadius;
      const r2 = r * r;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r2)
            continue;
          const x = cx + dx;
          const y = cy + dy;
          if (!inBounds(x, y, terrain.w, terrain.h))
            continue;
          const ti = tileIndex(x, y, terrain.w);
          if (isPassable(terrain, x, y) && adjacentToWater(terrain, x, y))
            remember(mem.water, ti, p.x, p.y, terrain.w);
          if (food.amount[ti] > 0)
            remember(mem.food, ti, p.x, p.y, terrain.w);
        }
      }

      // Note where tracked kin were last seen (bonds, plus parents while young);
      // drop entries no longer tracked so the map stays bounded and hashable.
      const bonds = bondsStore.get(id)!;
      const life = lifes.get(id)!;
      const young = (tick - life.birthTick) / TICKS_PER_YEAR < species.repro.maturityYears;
      const kin = kinStore.get(id)!;
      for (const tid of kin.keys()) {
        if (!bonds.has(tid) && !(young && (tid === life.motherId || tid === life.fatherId)))
          kin.delete(tid);
      }
      const note = (tid: MaybeEntityId): void => {
        if (tid === -1)
          return;
        const op = positions.get(tid);
        if (!op) {
          kin.delete(tid);
          return;
        }
        const dx = op.x - p.x;
        const dy = op.y - p.y;
        if (dx * dx + dy * dy <= r2)
          kin.set(tid, tileIndex(Math.floor(op.x), Math.floor(op.y), terrain.w));
      };
      for (const tid of bonds)
        note(tid);
      if (young) {
        note(life.motherId);
        note(life.fatherId);
      }
    }
  },
};
