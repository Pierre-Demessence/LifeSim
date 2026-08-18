import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';

import { BUSH_CAPACITY } from '../../config';

/** Refill depleted bushes once their regrow timer elapses. */
export const regrowSystem: SchedulableSystem<SimContext> = {
  name: 'regrow',
  runAfter: ['recover'],
  run(ctx) {
    const { amount, regrowAt } = ctx.food;
    const t = ctx.tick;
    for (let i = 0; i < regrowAt.length; i++) {
      if (regrowAt[i] >= 0 && regrowAt[i] <= t) {
        amount[i] = BUSH_CAPACITY;
        regrowAt[i] = -1;
      }
    }
  },
};
