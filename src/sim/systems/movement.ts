import type { EcsWorld } from '@pierre/ecs';
import type { EntityId } from '@pierre/ecs/entity-id';
import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { Brain } from '../components';
import type { SimContext } from '../context';
import type { WorldMap } from '../map';

import { AGILITY_SPEED_MAX, AGILITY_SPEED_MIN, ARRIVE_EPS } from '../../config';
import { Action, AttributesDef, BrainDef, MemoryDef, PositionDef, SpeciesIdDef } from '../components';
import { adjacentToWater, biomeAt, FORAGEABLE, isPassable, tileIndex } from '../map';
import { Satisfier, SPECIES } from '../species';
import { Attribute, ATTRIBUTE_MAX, ATTRIBUTE_MIN } from '../traits';
import { pickWanderTarget } from './decision';

/**
 * Advance each creature toward its goal. Seekers route through their species
 * satisfier (the navigation seam): grazers head for grazeable ground; water /
 * food seekers steer toward the nearest tile they *remember* and explore when
 * nothing useful is known. On arrival they flip to Recover. Wanderers step
 * straight at their target. Impassable tiles block movement.
 */
export const movementSystem: SchedulableSystem<SimContext> = {
  name: 'movement',
  runAfter: ['decision'],
  run(ctx) {
    const brains = ctx.world.getStore(BrainDef);
    const positions = ctx.world.getStore(PositionDef);
    const speciesIds = ctx.world.getStore(SpeciesIdDef);
    const memories = ctx.world.getStore(MemoryDef);
    const attributes = ctx.world.getStore(AttributesDef);
    const { terrain, rng, world, food } = ctx;

    for (const [id, b] of brains) {
      const p = positions.get(id)!;
      const species = SPECIES[speciesIds.get(id)!];
      const attrs = attributes.get(id);
      const speed = species.speed * agilityFactor(attrs ? attrs[Attribute.Agility] : 50);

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

        // Memory-based satisfiers (water / food): steer toward the nearest
        // remembered point; explore when nothing useful is known. A remembered
        // bush that has since been eaten is forgotten on contact.
        const w = terrain.w;
        const cx = Math.floor(p.x);
        const cy = Math.floor(p.y);
        const seekWater = satisfier === Satisfier.DrinkAtWater;

        const atGoal = seekWater
          ? adjacentToWater(terrain, cx, cy)
          : food.amount[tileIndex(cx, cy, w)] > 0;
        if (atGoal) {
          b.action = Action.Recover;
          b.goalTile = -1;
          continue;
        }

        const mem = memories.get(id)!;
        const known = seekWater ? mem.water : mem.food;
        let goal = b.goalTile;
        if (goal >= 0 && !seekWater && food.amount[goal] === 0) {
          mem.food.delete(goal); // remembered bush is gone
          goal = -1;
        }
        // Water needs no equivalent staleness check: a water goal is a fixed
        // coordinate that stays water even if evicted from memory, and arrival
        // is decided by adjacentToWater(current), not by the goal tile.
        if (goal < 0)
          goal = nearestTile(known, p.x, p.y, w);
        b.goalTile = goal;

        if (goal < 0) {
          wanderStep(world, id, b, p, species.wanderRadius, speed, terrain, rng); // explore
          continue;
        }

        const gx = (goal % w) + 0.5;
        const gy = Math.floor(goal / w) + 0.5;
        const gdx = gx - p.x;
        const gdy = gy - p.y;
        const glen = Math.hypot(gdx, gdy);
        if (glen > 1e-6) {
          const gs = Math.min(speed, glen) / glen;
          if (!stepBy(world, id, p, gdx * gs, gdy * gs, terrain)) {
            wanderStep(world, id, b, p, species.wanderRadius, speed, terrain, rng); // blocked: crude detour
            b.goalTile = -1;
          }
        }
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

/** Map an Agility value (1..100) to a speed multiplier centered near 1.0. */
function agilityFactor(agility: number): number {
  const t = (agility - ATTRIBUTE_MIN) / (ATTRIBUTE_MAX - ATTRIBUTE_MIN);
  return AGILITY_SPEED_MIN + t * (AGILITY_SPEED_MAX - AGILITY_SPEED_MIN);
}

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

/** Reused argument for `world.move`, which copies its fields, so a step allocates nothing. */
const moveTarget = { x: 0, y: 0 };

/** Move by `(mx, my)` via `world.move` (keeps the spatial index in sync); false if the target tile is impassable. */
function stepBy(world: EcsWorld, id: EntityId, p: { x: number; y: number }, mx: number, my: number, terrain: WorldMap): boolean {
  const nx = p.x + mx;
  const ny = p.y + my;
  if (!isPassable(terrain, Math.floor(nx), Math.floor(ny)))
    return false;
  moveTarget.x = nx;
  moveTarget.y = ny;
  world.move(PositionDef, id, moveTarget);
  return true;
}

/**
 * Nearest remembered tile to `(px, py)`, or -1 when nothing is remembered.
 * Ties break on the lower tile index so the choice is independent of the set's
 * iteration order (keeps navigation deterministic after memory merges).
 */
function nearestTile(known: ReadonlySet<number>, px: number, py: number, w: number): number {
  let best = -1;
  let bestD = Infinity;
  for (const ti of known) {
    const tx = (ti % w) + 0.5;
    const ty = Math.floor(ti / w) + 0.5;
    const d = (tx - px) ** 2 + (ty - py) ** 2;
    if (d < bestD || (d === bestD && ti < best)) {
      bestD = d;
      best = ti;
    }
  }
  return best;
}
