import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';

import { BrainDef, NEED_COUNT, NeedsDef, PositionDef, SpeciesIdDef } from '../components';
import { EventType } from '../events';
import { SPECIES } from '../species';

/**
 * Kill creatures whose lethal needs stay empty past their species' grace
 * period. Uses deferred destruction (queueDestroy) so it is safe to call while
 * iterating; the world flushes removals at end-of-tick. Emits a `died` event.
 */
export const deathSystem: SchedulableSystem<SimContext> = {
  name: 'death',
  runAfter: ['recover'],
  run(ctx) {
    const brains = ctx.world.getStore(BrainDef);
    const needs = ctx.world.getStore(NeedsDef);
    const positions = ctx.world.getStore(PositionDef);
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
        if (b.sinceEmptyTicks >= species.deathGraceTicks) {
          const p = positions.get(id)!;
          ctx.world.queueDestroy(id);
          ctx.events.push({ type: EventType.Died, entity: id, tick: ctx.tick, x: p.x, y: p.y, need: cause, species: sid });
        }
      }
      else if (b.sinceEmptyTicks !== 0) {
        b.sinceEmptyTicks = 0;
      }
    }
  },
};
