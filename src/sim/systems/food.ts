import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';

import { BUSH_CAPACITY } from '../../config';

/**
 * Refill depleted bushes whose regrow timer has elapsed. The queue is sorted by
 * ready-tick (uniform delay), so due tiles are at the front — no full-map scan.
 */
export const regrowSystem: SchedulableSystem<SimContext> = {
  name: 'regrow',
  runAfter: ['recover'],
  run(ctx) {
    const { amount, regrowAt, regrowQueue } = ctx.food;
    const t = ctx.tick;
    let due = 0;
    while (due < regrowQueue.length && regrowAt[regrowQueue[due]] <= t)
      due++;
    for (let j = 0; j < due; j++) {
      const i = regrowQueue[j];
      amount[i] = BUSH_CAPACITY;
      regrowAt[i] = -1;
    }
    if (due > 0)
      regrowQueue.splice(0, due);
  },
};
