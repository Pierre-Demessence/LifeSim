import type { SchedulableSystem } from '@pierre/ecs/scheduler';
import type { RandomFn } from '@pierre/ecs/modules/rng';

import type { ActionId, Brain } from '../components';
import type { SimContext } from '../context';
import type { TerrainMap } from '../map';

import { ARRIVE_EPS, ENERGY_REST, HUNGER_SEEK, THIRST_SEEK, WANDER_RADIUS } from '../../config';
import { Action, BrainDef, NeedsDef, PositionDef } from '../components';
import { isPassable } from '../map';

/**
 * Utility-style decision: act on the most-urgent need below its threshold
 * (thirst / hunger / energy), else wander. Ties resolve thirst > hunger >
 * energy for determinism. Cheap — reads a few fields, no world scans (targets
 * come from precomputed flow-fields).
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
      // Let active recovery finish; drink/eat/rest reset themselves to Idle.
      if (b.action === Action.Drink || b.action === Action.Eat || b.action === Action.Rest)
        continue;

      const n = needs.get(id)!;
      // Highest positive urgency (threshold − value) wins; strict > keeps the
      // thirst > hunger > energy tie order deterministic.
      let urgency = 0;
      let chosen: ActionId = Action.Idle;
      const thirstU = THIRST_SEEK - n.thirst;
      if (thirstU > urgency) {
        urgency = thirstU;
        chosen = Action.SeekWater;
      }
      const hungerU = HUNGER_SEEK - n.hunger;
      if (hungerU > urgency) {
        urgency = hungerU;
        chosen = Action.SeekFood;
      }
      const energyU = ENERGY_REST - n.energy;
      if (energyU > urgency) {
        urgency = energyU;
        chosen = Action.Rest;
      }
      if (chosen !== Action.Idle) {
        b.action = chosen;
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
