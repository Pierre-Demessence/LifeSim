import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';

import { BrainDef, NEED_COUNT, NeedsDef, SpeciesIdDef } from '../components';
import { killCreature } from '../kill';
import { SPECIES } from '../species';

/**
 * Kill creatures whose lethal needs stay empty past their species' grace
 * period, via the shared death path (see kill.ts).
 */
export const deathSystem: SchedulableSystem<SimContext> = {
  name: 'death',
  runAfter: ['recover'],
  run(ctx) {
    const brains = ctx.world.getStore(BrainDef);
    const needs = ctx.world.getStore(NeedsDef);
    const speciesIds = ctx.world.getStore(SpeciesIdDef);
    for (const [id, b] of brains) {
      const sid = speciesIds.get(id)!;
      const species = SPECIES[sid];
      const n = needs.get(id)!;
      let critical = false;
      let cause = -1;
      for (let k = 0; k < NEED_COUNT; k++) {
        if (species.needs[k].lethal && n[k] <= 0) {
          critical = true;
          cause = k;
          break;
        }
      }
      if (critical) {
        b.sinceEmptyTicks += 1;
        if (b.sinceEmptyTicks >= species.deathGraceTicks)
          killCreature(ctx, id, cause);
      }
      else if (b.sinceEmptyTicks !== 0) {
        b.sinceEmptyTicks = 0;
      }
    }
  },
};
