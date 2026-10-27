import type { EntityId } from '@pierre/ecs/entity-id';
import type { SchedulableSystem } from '@pierre/ecs/scheduler';
import type { RandomFn } from '@pierre/ecs/modules/rng';

import type { Brain, KinMemory, Life, MaybeEntityId } from '../components';
import type { SimContext } from '../context';
import type { WorldMap } from '../map';
import type { Species } from '../species';

import { ARRIVE_EPS, TICKS_PER_YEAR } from '../../config';
import { Action, BondsDef, BrainDef, KinMemoryDef, LifeDef, NEED_COUNT, NeedsDef, PositionDef, SpeciesIdDef } from '../components';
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
    const bondsStore = ctx.world.getStore(BondsDef);
    const kinStore = ctx.world.getStore(KinMemoryDef);
    const lifes = ctx.world.getStore(LifeDef);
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
        // No urgent need: bonded pairs (and young children) drift back toward a
        // kin's last-known position when too far apart, else wander freely. Need
        // always wins — this branch runs only when nothing is urgent.
        const bonds = bondsStore.get(id)!;
        const kin = kinStore.get(id)!;
        const life = lifes.get(id)!;
        if (!cohesionTarget(b, p, species, bonds, kin, life, ctx.tick, terrain.w))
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

/**
 * Point the wander target at the last-known tile of the nearest tracked kin
 * (bonded partner, or a parent while young) that has drifted past the species'
 * comfort distance; returns false when cohesion does not apply (no such species
 * knob, or nobody tracked is too far). Uses only remembered positions — never
 * the live position — so it stays within the no-omniscience rule. Deterministic:
 * bonds iterate in insertion order, ties break on the lower id.
 */
function cohesionTarget(
  b: Brain,
  p: { x: number; y: number },
  species: Species,
  bonds: ReadonlySet<EntityId>,
  kin: KinMemory,
  life: Life,
  tick: number,
  w: number,
): boolean {
  const comfort = species.cohesionComfort;
  if (comfort === undefined)
    return false;
  const comfort2 = comfort * comfort;
  let bestTile = -1;
  let bestD = Infinity;
  let bestId = -1;
  const consider = (tid: MaybeEntityId): void => {
    if (tid === -1)
      return;
    const ti = kin.get(tid);
    if (ti === undefined)
      return;
    const tx = (ti % w) + 0.5;
    const ty = Math.floor(ti / w) + 0.5;
    const d = (tx - p.x) ** 2 + (ty - p.y) ** 2;
    if (d <= comfort2)
      return; // close enough already
    if (d < bestD || (d === bestD && tid < bestId)) {
      bestD = d;
      bestTile = ti;
      bestId = tid;
    }
  };
  for (const tid of bonds)
    consider(tid);
  const young = (tick - life.birthTick) / TICKS_PER_YEAR < species.repro.maturityYears;
  if (young) {
    consider(life.motherId);
    consider(life.fatherId);
  }
  if (bestTile < 0)
    return false;
  b.targetX = (bestTile % w) + 0.5;
  b.targetY = Math.floor(bestTile / w) + 0.5;
  return true;
}
