import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';

import { DEATH_GRACE_TICKS } from '../../config';
import { BrainDef, NeedsDef } from '../components';

/**
 * Kill agents whose lethal needs stay empty past the grace period. Uses
 * deferred destruction (queueDestroy) so it is safe to call while iterating;
 * the world flushes removals at end-of-tick.
 */
export const deathSystem: SchedulableSystem<SimContext> = {
  name: 'death',
  runAfter: ['drink', 'rest', 'eat'],
  run(ctx) {
    const brains = ctx.world.getStore(BrainDef);
    const needs = ctx.world.getStore(NeedsDef);
    for (const [id, b] of brains) {
      const n = needs.get(id)!;
      // All three needs are lethal once empty past the grace period.
      const critical = n.thirst <= 0 || n.hunger <= 0 || n.energy <= 0;
      if (critical) {
        b.sinceEmptyTicks += 1;
        if (b.sinceEmptyTicks >= DEATH_GRACE_TICKS)
          ctx.world.queueDestroy(id);
      }
      else if (b.sinceEmptyTicks !== 0) {
        b.sinceEmptyTicks = 0;
      }
    }
  },
};
