import type { SchedulableSystem } from '@pierre/ecs/scheduler';
import type { RandomFn } from '@pierre/ecs/modules/rng';

import type { Brain } from '../components';
import type { SimContext } from '../context';
import type { TerrainMap } from '../map';

import { ARRIVE_EPS, ENERGY_REST, THIRST_SEEK, WANDER_RADIUS } from '../../config';
import { Action, BrainDef, NeedsDef, PositionDef } from '../components';
import { isPassable } from '../map';

/**
 * Utility-style decision: pick the most urgent action from current needs.
 * Priority is thirst → energy → wander. Cheap enough to run every tick for
 * every agent since it only reads a few fields (no world scans).
 */
export const decisionSystem: SchedulableSystem<SimContext> = {
  name: 'decision',
  runAfter: ['needsDecay'],
  run(ctx) {
    const brains = ctx.world.getStore(BrainDef);
    const needs = ctx.world.getStore(NeedsDef);
    const positions = ctx.world.getStore(PositionDef);
    const { terrain, rng } = ctx;

    for (const [id, b] of brains) {
      // Let active recovery finish; drink/rest reset themselves to Idle.
      if (b.action === Action.Drink || b.action === Action.Rest)
        continue;

      const n = needs.get(id)!;
      if (n.thirst < THIRST_SEEK) {
        b.action = Action.SeekWater;
        continue;
      }
      if (n.energy < ENERGY_REST) {
        b.action = Action.Rest;
        continue;
      }

      const p = positions.get(id)!;
      const dx = b.targetX - p.x;
      const dy = b.targetY - p.y;
      if (b.action === Action.Idle || dx * dx + dy * dy <= ARRIVE_EPS * ARRIVE_EPS) {
        pickWanderTarget(b, p.x, p.y, terrain, rng);
        b.action = Action.Wander;
      }
    }
  },
};

function pickWanderTarget(b: Brain, ox: number, oy: number, terrain: TerrainMap, rng: RandomFn): void {
  for (let attempt = 0; attempt < 8; attempt++) {
    const tx = Math.floor(ox + (rng() * 2 - 1) * WANDER_RADIUS);
    const ty = Math.floor(oy + (rng() * 2 - 1) * WANDER_RADIUS);
    if (isPassable(terrain, tx, ty)) {
      b.targetX = tx + 0.5;
      b.targetY = ty + 0.5;
      return;
    }
  }
  b.targetX = ox;
  b.targetY = oy;
}
