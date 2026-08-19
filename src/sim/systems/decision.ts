import type { SchedulableSystem } from '@pierre/ecs/scheduler';
import type { RandomFn } from '@pierre/ecs/modules/rng';

import type { Brain } from '../components';
import type { SimContext } from '../context';
import type { WorldMap } from '../map';

import { ARRIVE_EPS } from '../../config';
import { Action, BrainDef, NEED_COUNT, NeedsDef, PositionDef, SpeciesIdDef } from '../components';
import { isPassable } from '../map';
import { Satisfier, SPECIES } from '../species';

/**
 * Utility-style decision: service the most-urgent active need below its
 * threshold, else wander. Urgency = seekAt − value; strict `>` keeps ties
 * resolving in ascending NeedType order deterministically. In-place satisfiers
 * (rest) go straight to Recover; the rest Seek. Cheap — no world scans.
 */
export const decisionSystem: SchedulableSystem<SimContext> = {
  name: 'decision',
  runAfter: ['share'],
  run(ctx) {
    const brains = ctx.world.getStore(BrainDef);
    const needs = ctx.world.getStore(NeedsDef);
    const positions = ctx.world.getStore(PositionDef);
    const speciesIds = ctx.world.getStore(SpeciesIdDef);
    const { terrain, rng } = ctx;

    for (const [id, b] of brains) {
      // Let an in-progress recovery finish; recover.ts resets it to Idle.
      if (b.action === Action.Recover)
        continue;

      const species = SPECIES[speciesIds.get(id)!];
      const n = needs.get(id)!;
      let urgency = 0;
      let chosen = -1;
      for (let k = 0; k < NEED_COUNT; k++) {
        const cfg = species.needs[k];
        if (cfg.satisfier === Satisfier.None)
          continue;
        const u = cfg.seekAt - n[k];
        if (u > urgency) {
          urgency = u;
          chosen = k;
        }
      }

      if (chosen >= 0) {
        if (b.activeNeed !== chosen)
          b.goalTile = -1; // switched need — discard the old target
        b.activeNeed = chosen;
        b.action = species.needs[chosen].satisfier === Satisfier.RestInPlace
          ? Action.Recover
          : Action.Seek;
        continue;
      }

      b.activeNeed = -1;
      const p = positions.get(id)!;
      const dx = b.targetX - p.x;
      const dy = b.targetY - p.y;
      if (b.action === Action.Idle || dx * dx + dy * dy <= ARRIVE_EPS * ARRIVE_EPS) {
        pickWanderTarget(b, p.x, p.y, species.wanderRadius, terrain, rng);
        b.action = Action.Wander;
      }
    }
  },
};

export function pickWanderTarget(
  b: Brain,
  ox: number,
  oy: number,
  radius: number,
  terrain: WorldMap,
  rng: RandomFn,
): void {
  for (let attempt = 0; attempt < 8; attempt++) {
    const tx = Math.floor(ox + (rng() * 2 - 1) * radius);
    const ty = Math.floor(oy + (rng() * 2 - 1) * radius);
    if (isPassable(terrain, tx, ty)) {
      b.targetX = tx + 0.5;
      b.targetY = ty + 0.5;
      return;
    }
  }
  b.targetX = ox;
  b.targetY = oy;
}
