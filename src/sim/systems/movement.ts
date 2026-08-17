import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';
import type { TerrainMap } from '../map';

import { AGENT_SPEED } from '../../config';
import { Action, BrainDef, PositionDef } from '../components';
import { DIR_VECTORS } from '../flowfield';
import { isPassable, tileIndex } from '../map';

/**
 * Advance each agent toward its goal. Water- and food-seekers follow their
 * precomputed flow-fields (no per-agent pathfinding); wanderers step straight at
 * their target. Movement is blocked by impassable tiles.
 */
export const movementSystem: SchedulableSystem<SimContext> = {
  name: 'movement',
  runAfter: ['decision'],
  run(ctx) {
    const brains = ctx.world.getStore(BrainDef);
    const positions = ctx.world.getStore(PositionDef);
    const { flow, foodFlow, terrain } = ctx;

    for (const [id, b] of brains) {
      const p = positions.get(id)!;

      if (b.action === Action.SeekWater) {
        const ti = tileIndex(Math.floor(p.x), Math.floor(p.y));
        const d = flow.dist[ti];
        if (d === 0) {
          b.action = Action.Drink;
          continue;
        }
        if (d < 0) {
          b.action = Action.Idle;
          continue;
        }
        const v = DIR_VECTORS[flow.dir[ti]];
        stepBy(p, v[0] * AGENT_SPEED, v[1] * AGENT_SPEED, terrain);
      }
      else if (b.action === Action.SeekFood) {
        const ti = tileIndex(Math.floor(p.x), Math.floor(p.y));
        const d = foodFlow.dist[ti];
        if (d === 0) {
          b.action = Action.Eat;
          continue;
        }
        if (d < 0) {
          b.action = Action.Idle;
          continue;
        }
        const v = DIR_VECTORS[foodFlow.dir[ti]];
        stepBy(p, v[0] * AGENT_SPEED, v[1] * AGENT_SPEED, terrain);
      }
      else if (b.action === Action.Wander) {
        const dx = b.targetX - p.x;
        const dy = b.targetY - p.y;
        const len = Math.hypot(dx, dy);
        if (len > 1e-6) {
          const s = Math.min(AGENT_SPEED, len) / len;
          if (!stepBy(p, dx * s, dy * s, terrain))
            b.action = Action.Idle; // blocked — re-plan next tick
        }
      }
    }
  },
};

function stepBy(p: { x: number; y: number }, mx: number, my: number, terrain: TerrainMap): boolean {
  const nx = p.x + mx;
  const ny = p.y + my;
  if (!isPassable(terrain, Math.floor(nx), Math.floor(ny)))
    return false;
  p.x = nx;
  p.y = ny;
  return true;
}
