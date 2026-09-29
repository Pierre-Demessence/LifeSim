import type { EntityId } from '@pierre/ecs/entity-id';

import type { SimContext } from './context';

import { BondsDef, LifeDef, PositionDef, SpeciesIdDef } from './components';
import { EventType } from './events';
import { daysToTicks } from './life';
import { SPECIES } from './species';

/**
 * The single death path. Destruction is deferred to end-of-tick, so without a
 * guard two causes (need + old age) could kill the same creature in one tick and
 * double-count it. Marks it dying (other systems skip dying creatures), detaches
 * it from its partners' bonds and starts their grief, queues the destroy, and
 * emits one `Died` event. Returns false if it was already dying this tick.
 */
export function killCreature(ctx: SimContext, id: EntityId, cause: number): boolean {
  if (ctx.dying.has(id))
    return false;
  ctx.dying.add(id);

  const bondsStore = ctx.world.getStore(BondsDef);
  const lifes = ctx.world.getStore(LifeDef);
  const speciesIds = ctx.world.getStore(SpeciesIdDef);
  for (const partnerId of bondsStore.get(id) ?? []) {
    bondsStore.get(partnerId)?.delete(id);
    const life = lifes.get(partnerId);
    if (!life)
      continue;
    const grievingDays = SPECIES[speciesIds.get(partnerId)!].repro.grievingDays ?? 0;
    life.grievingUntilTick = Math.max(life.grievingUntilTick, ctx.tick + daysToTicks(grievingDays));
  }

  const p = ctx.world.getStore(PositionDef).get(id)!;
  ctx.world.queueDestroy(id);
  ctx.events.push({ type: EventType.Died, entity: id, tick: ctx.tick, x: p.x, y: p.y, need: cause, species: speciesIds.get(id)! });
  return true;
}
