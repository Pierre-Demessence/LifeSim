/**
 * Creating a creature entity in one place, shared by the initial world
 * population and by reproduction. Callers compute the varying inputs (position,
 * sex, birth tick, starting needs, attributes) on their own rng streams; this
 * only writes the component stores and the spatial-indexing position, so it is
 * deterministic and rng-free.
 */

import type { EcsWorld } from '@pierre/ecs';
import type { EntityId } from '@pierre/ecs/entity-id';

import type { Attributes, Life, Needs, Personalities } from './components';

import { Action, AttributesDef, BondsDef, BrainDef, CreatureTag, KinMemoryDef, LifeDef, MemoryDef, NeedsDef, PersonalityDef, PositionDef, SpeciesIdDef } from './components';

export interface SpawnParams {
  readonly speciesId: number;
  readonly x: number;
  readonly y: number;
  readonly life: Life;
  readonly needs: Needs;
  readonly attributes: Attributes;
  readonly personality: Personalities;
}

/** Create a fully-wired creature and return its id. */
export function spawnCreature(world: EcsWorld, p: SpawnParams): EntityId {
  const id = world.createEntity();
  world.getStore(PositionDef).set(id, { x: p.x, y: p.y });
  world.getStore(NeedsDef).set(id, p.needs);
  world.getStore(BrainDef).set(id, { action: Action.Idle, activeNeed: -1, targetX: p.x, targetY: p.y, goalTile: -1, sinceEmptyTicks: 0 });
  world.getStore(SpeciesIdDef).set(id, p.speciesId);
  world.getStore(MemoryDef).set(id, { water: new Set(), food: new Set() });
  world.getStore(AttributesDef).set(id, p.attributes);
  world.getStore(PersonalityDef).set(id, p.personality);
  world.getStore(BondsDef).set(id, new Set());
  world.getStore(KinMemoryDef).set(id, new Map());
  world.getStore(LifeDef).set(id, p.life);
  world.getTag(CreatureTag).add(id);
  return id;
}
