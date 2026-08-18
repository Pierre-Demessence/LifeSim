import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';

import { NEED_COUNT, NeedsDef, SpeciesIdDef } from '../components';
import { SPECIES } from '../species';

/** Decay every active need toward 0 (clamped), by each species' rates. */
export const needsDecaySystem: SchedulableSystem<SimContext> = {
  name: 'needsDecay',
  run(ctx) {
    const needs = ctx.world.getStore(NeedsDef);
    const speciesIds = ctx.world.getStore(SpeciesIdDef);
    for (const [id, n] of needs) {
      const cfgs = SPECIES[speciesIds.get(id)!].needs;
      for (let k = 0; k < NEED_COUNT; k++) {
        const decay = cfgs[k].decay;
        if (decay > 0)
          n[k] = n[k] > decay ? n[k] - decay : 0;
      }
    }
  },
};
