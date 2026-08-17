import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';

import { BUSH_CAPACITY, EAT_CONSUME, EAT_RATE, FOOD_REGROW_TICKS, NEEDS_MAX } from '../../config';
import { Action, BrainDef, NeedsDef, PositionDef } from '../components';
import { tileIndex } from '../map';

/**
 * Consume food on the current tile, refilling hunger. Depletes the bush and
 * schedules its regrow when it hits zero. Returns to Idle when full or when the
 * tile was emptied (possibly by another agent this tick).
 */
export const eatSystem: SchedulableSystem<SimContext> = {
  name: 'eat',
  runAfter: ['movement'],
  run(ctx) {
    const brains = ctx.world.getStore(BrainDef);
    const needs = ctx.world.getStore(NeedsDef);
    const positions = ctx.world.getStore(PositionDef);
    const { amount, regrowAt } = ctx.food;

    for (const [id, b] of brains) {
      if (b.action !== Action.Eat)
        continue;
      const p = positions.get(id)!;
      const ti = tileIndex(Math.floor(p.x), Math.floor(p.y));
      if (amount[ti] <= 0) {
        b.action = Action.Idle;
        continue;
      }
      const n = needs.get(id)!;
      n.hunger = Math.min(NEEDS_MAX, n.hunger + EAT_RATE);
      amount[ti] -= Math.min(EAT_CONSUME, amount[ti]);
      if (amount[ti] === 0)
        regrowAt[ti] = ctx.tick + FOOD_REGROW_TICKS;
      if (n.hunger >= NEEDS_MAX)
        b.action = Action.Idle;
    }
  },
};

/** Refill depleted bushes once their regrow timer elapses. */
export const regrowSystem: SchedulableSystem<SimContext> = {
  name: 'regrow',
  runAfter: ['eat'],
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
