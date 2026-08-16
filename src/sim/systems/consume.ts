import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';

import { DRINK_RATE, NEEDS_MAX, REST_RATE } from '../../config';
import { Action, BrainDef, NeedsDef } from '../components';

/** Refill thirst while drinking; return to Idle once full. */
export const drinkSystem: SchedulableSystem<SimContext> = {
  name: 'drink',
  runAfter: ['movement'],
  run(ctx) {
    const brains = ctx.world.getStore(BrainDef);
    const needs = ctx.world.getStore(NeedsDef);
    for (const [id, b] of brains) {
      if (b.action !== Action.Drink)
        continue;
      const n = needs.get(id)!;
      n.thirst = Math.min(NEEDS_MAX, n.thirst + DRINK_RATE);
      if (n.thirst >= NEEDS_MAX)
        b.action = Action.Idle;
    }
  },
};

/** Refill energy while resting; return to Idle once full. */
export const restSystem: SchedulableSystem<SimContext> = {
  name: 'rest',
  runAfter: ['movement'],
  run(ctx) {
    const brains = ctx.world.getStore(BrainDef);
    const needs = ctx.world.getStore(NeedsDef);
    for (const [id, b] of brains) {
      if (b.action !== Action.Rest)
        continue;
      const n = needs.get(id)!;
      n.energy = Math.min(NEEDS_MAX, n.energy + REST_RATE);
      if (n.energy >= NEEDS_MAX)
        b.action = Action.Idle;
    }
  },
};
