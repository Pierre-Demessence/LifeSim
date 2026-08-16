import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';

import { ENERGY_DECAY, HUNGER_DECAY, THIRST_DECAY } from '../../config';
import { NeedsDef } from '../components';

/** Decay every satisfaction meter toward 0 (clamped). */
export const needsDecaySystem: SchedulableSystem<SimContext> = {
  name: 'needsDecay',
  run(ctx) {
    const needs = ctx.world.getStore(NeedsDef);
    for (const [, n] of needs) {
      n.thirst = n.thirst > THIRST_DECAY ? n.thirst - THIRST_DECAY : 0;
      n.hunger = n.hunger > HUNGER_DECAY ? n.hunger - HUNGER_DECAY : 0;
      n.energy = n.energy > ENERGY_DECAY ? n.energy - ENERGY_DECAY : 0;
    }
  },
};
