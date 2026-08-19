import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';

import { BrainDef, MemoryDef, PositionDef, SpeciesIdDef } from '../components';
import { adjacentToWater, inBounds, isPassable, tileIndex } from '../map';
import { remember } from '../memory';
import { SPECIES } from '../species';

/**
 * Field of view: each creature periodically reveals resources within its sight
 * radius and remembers them. Discovered water spots and food tiles feed the
 * memory that movement steers by, so no creature is omniscient. Deterministic:
 * fixed scan order and a tick-gated cadence, staggered by id so the scan cost
 * spreads across ticks instead of spiking on one.
 */
export const sightSystem: SchedulableSystem<SimContext> = {
  name: 'sight',
  runAfter: ['needsDecay'],
  run(ctx) {
    const brains = ctx.world.getStore(BrainDef);
    const positions = ctx.world.getStore(PositionDef);
    const speciesIds = ctx.world.getStore(SpeciesIdDef);
    const memories = ctx.world.getStore(MemoryDef);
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
    }
  },
};
