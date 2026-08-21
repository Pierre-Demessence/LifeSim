import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';

import { MORTALITY_CHECK_TICKS, TICKS_PER_YEAR } from '../../config';
import { LifeDef, PositionDef, SpeciesIdDef } from '../components';
import { gompertzHazard } from '../distribution';
import { EventType, OLD_AGE_CAUSE } from '../events';

/**
 * Old-age mortality as a rising hazard (Gompertz): each creature, on its
 * staggered check tick, rolls against the chance of dying since its last check.
 * The hazard climbs with age, so death is rare when young and near-certain when
 * very old, with a long tail (no hard cap). Cheap — one `exp` + one `rng` per
 * creature per monthly check. Uses deferred destruction; emits an old-age
 * `Died` event. Need-death stays separate (see death.ts).
 */
export const mortalitySystem: SchedulableSystem<SimContext> = {
  name: 'mortality',
  runAfter: ['reproduction'],
  run(ctx) {
    const lifes = ctx.world.getStore(LifeDef);
    const positions = ctx.world.getStore(PositionDef);
    const speciesIds = ctx.world.getStore(SpeciesIdDef);
    const dtYears = MORTALITY_CHECK_TICKS / TICKS_PER_YEAR;
    for (const [id, life] of lifes) {
      if ((ctx.tick + id) % MORTALITY_CHECK_TICKS !== 0)
        continue;
      const sid = speciesIds.get(id)!;
      const ageYears = (ctx.tick - life.birthTick) / TICKS_PER_YEAR;
      const hazard = gompertzHazard(ageYears, ctx.mortality[sid]);
      const pDeath = 1 - Math.exp(-hazard * dtYears);
      if (ctx.lifeRng() < pDeath) {
        const p = positions.get(id)!;
        ctx.world.queueDestroy(id);
        ctx.events.push({ type: EventType.Died, entity: id, tick: ctx.tick, x: p.x, y: p.y, need: OLD_AGE_CAUSE, species: sid });
      }
    }
  },
};
