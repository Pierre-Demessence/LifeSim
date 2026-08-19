import type { EcsWorld } from '@pierre/ecs';
import type { EntityId } from '@pierre/ecs/entity-id';
import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { Brain } from '../components';
import type { SimContext } from '../context';
import type { WorldMap } from '../map';

import { ARRIVE_EPS } from '../../config';
import { Action, BrainDef, PositionDef, SpeciesIdDef } from '../components';
import { DIR_VECTORS } from '../flowfield';
import { biomeAt, FORAGEABLE, isPassable, tileIndex } from '../map';
import { Satisfier, SPECIES } from '../species';
import { pickWanderTarget } from './decision';

/**
 * Advance each creature toward its goal. Seekers route through their species
 * satisfier (the navigation seam): flow-field seekers follow the arrow;
 * grazers head for grazeable ground; on arrival they flip to Recover. Wanderers
 * step straight at their target. Impassable tiles block movement.
 */
export const movementSystem: SchedulableSystem<SimContext> = {
  name: 'movement',
  runAfter: ['decision'],
  run(ctx) {
    const brains = ctx.world.getStore(BrainDef);
    const positions = ctx.world.getStore(PositionDef);
    const speciesIds = ctx.world.getStore(SpeciesIdDef);
    const { flow, foodFlow, terrain, rng, world } = ctx;

    for (const [id, b] of brains) {
      const p = positions.get(id)!;
      const species = SPECIES[speciesIds.get(id)!];
      const speed = species.speed;

      if (b.action === Action.Seek) {
        const satisfier = species.needs[b.activeNeed].satisfier;
        if (satisfier === Satisfier.GrazeGround) {
          if (FORAGEABLE[biomeAt(terrain, Math.floor(p.x), Math.floor(p.y))] === true) {
            b.action = Action.Recover;
            continue;
          }
          wanderStep(world, id, b, p, species.wanderRadius, speed, terrain, rng);
          continue;
        }

        const field = satisfier === Satisfier.ForageBush ? foodFlow : flow;
        const ti = tileIndex(Math.floor(p.x), Math.floor(p.y), terrain.w);
        const d = field.dist[ti];
        if (d === 0) {
          b.action = Action.Recover;
          continue;
        }
        if (d < 0) {
          b.action = Action.Idle;
          continue;
        }
        const v = DIR_VECTORS[field.dir[ti]];
        stepBy(world, id, p, v[0] * speed, v[1] * speed, terrain);
      }
      else if (b.action === Action.Wander) {
        const dx = b.targetX - p.x;
        const dy = b.targetY - p.y;
        const len = Math.hypot(dx, dy);
        if (len > 1e-6) {
          const s = Math.min(speed, len) / len;
          if (!stepBy(world, id, p, dx * s, dy * s, terrain))
            b.action = Action.Idle; // blocked — re-plan next tick
        }
      }
    }
  },
};

/** Step toward the current wander target, re-planning on arrival or when blocked. */
function wanderStep(
  world: EcsWorld,
  id: EntityId,
  b: Brain,
  p: { x: number; y: number },
  radius: number,
  speed: number,
  terrain: WorldMap,
  rng: () => number,
): void {
  const dx = b.targetX - p.x;
  const dy = b.targetY - p.y;
  if (dx * dx + dy * dy <= ARRIVE_EPS * ARRIVE_EPS) {
    pickWanderTarget(b, p.x, p.y, radius, terrain, rng);
    return;
  }
  const len = Math.hypot(dx, dy);
  const s = Math.min(speed, len) / len;
  if (!stepBy(world, id, p, dx * s, dy * s, terrain))
    pickWanderTarget(b, p.x, p.y, radius, terrain, rng);
}

/** Move by `(mx, my)` via `world.move` (keeps the spatial index in sync); false if the target tile is impassable. */
function stepBy(world: EcsWorld, id: EntityId, p: { x: number; y: number }, mx: number, my: number, terrain: WorldMap): boolean {
  const nx = p.x + mx;
  const ny = p.y + my;
  if (!isPassable(terrain, Math.floor(nx), Math.floor(ny)))
    return false;
  world.move(id, nx, ny);
  return true;
}
