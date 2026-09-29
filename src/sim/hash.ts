import type { EcsWorld } from '@pierre/ecs';

import type { FoodLayer } from './food';

import { AttributesDef, BondsDef, BrainDef, KinMemoryDef, LifeDef, MemoryDef, NEED_COUNT, NeedsDef, PersonalityDef, PositionDef } from './components';
import { ATTRIBUTE_COUNT, PERSONALITY_COUNT } from './traits';

function mix(h: number, v: number): number {
  h ^= v | 0;
  return Math.imul(h, 0x01000193) | 0;
}

/** Mix a tile set in sorted order, so the hash is independent of insertion order. */
function mixTiles(h: number, tiles: ReadonlySet<number>): number {
  h = mix(h, tiles.size);
  for (const t of [...tiles].sort((a, b) => a - b))
    h = mix(h, t);
  return h;
}

/**
 * 32-bit hash of all creature state, computed in ascending-id order so it is
 * stable across runs. Floats are quantized to 0.01 to stay robust to trivial
 * rounding. Used by the determinism test — same seed must yield the same hash.
 */
export function computeStateHash(world: EcsWorld, food?: FoodLayer): number {
  const brains = world.getStore(BrainDef);
  const needs = world.getStore(NeedsDef);
  const positions = world.getStore(PositionDef);
  const attributes = world.getStore(AttributesDef);
  const personalities = world.getStore(PersonalityDef);
  const bonds = world.getStore(BondsDef);
  const kinMemory = world.getStore(KinMemoryDef);
  const lifes = world.getStore(LifeDef);
  const memories = world.getStore(MemoryDef);
  const ids = [...brains.keys()].sort((a, b) => a - b);

  let h = 0x811C9DC5 | 0;
  for (const id of ids) {
    const p = positions.get(id)!;
    const n = needs.get(id)!;
    const b = brains.get(id)!;
    h = mix(h, id);
    h = mix(h, Math.round(p.x * 100));
    h = mix(h, Math.round(p.y * 100));
    for (let k = 0; k < NEED_COUNT; k++)
      h = mix(h, Math.round(n[k] * 100));
    h = mix(h, b.action);
    h = mix(h, b.activeNeed);
    h = mix(h, b.goalTile);
    h = mix(h, Math.round(b.targetX * 100));
    h = mix(h, Math.round(b.targetY * 100));
    h = mix(h, b.sinceEmptyTicks);
    const mem = memories.get(id);
    if (mem) {
      h = mixTiles(h, mem.water);
      h = mixTiles(h, mem.food);
    }
    const a = attributes.get(id);
    if (a)
      for (let k = 0; k < ATTRIBUTE_COUNT; k++)
        h = mix(h, a[k]);
    const pers = personalities.get(id);
    if (pers)
      for (let k = 0; k < PERSONALITY_COUNT; k++)
        h = mix(h, Math.round(pers[k] * 100));
    const life = lifes.get(id);
    if (life) {
      h = mix(h, life.sex);
      h = mix(h, life.birthTick);
      h = mix(h, life.cooldownUntilTick);
      h = mix(h, life.pregnantUntilTick);
      h = mix(h, life.pendingOffspring);
      h = mix(h, life.mateId);
      h = mix(h, life.motherId);
      h = mix(h, life.fatherId);
      h = mix(h, life.grievingUntilTick);
    }
    const bond = bonds.get(id);
    if (bond && bond.size > 0)
      for (const partnerId of [...bond].sort((x, y) => x - y))
        h = mix(h, partnerId);
    const kin = kinMemory.get(id);
    if (kin && kin.size > 0)
      for (const tid of [...kin.keys()].sort((x, y) => x - y)) {
        h = mix(h, tid);
        h = mix(h, kin.get(tid)!);
      }
  }

  if (food) {
    const { amount, regrowAt } = food;
    for (let i = 0; i < amount.length; i++) {
      if (amount[i] !== 0) {
        h = mix(h, i);
        h = mix(h, amount[i]);
      }
      if (regrowAt[i] >= 0) {
        h = mix(h, i ^ 0x55);
        h = mix(h, regrowAt[i]);
      }
    }
  }
  return h >>> 0;
}
