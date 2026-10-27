import type { EcsWorld } from '@pierre/ecs';
import type { EntityId } from '@pierre/ecs/entity-id';
import type { RandomFn } from '@pierre/ecs/modules/rng';

import type { GompertzParams } from './distribution';
import type { SimEvent } from './events';
import type { FoodLayer } from './food';
import type { WorldMap } from './map';
import type { ContinuousSpatial } from './spatial';

/** Per-tick context handed to every system by the scheduler. */
export interface SimContext {
  readonly world: EcsWorld;
  /** Creature-position index; kept in sync by `world.move` (see movement.ts). */
  readonly spatial: ContinuousSpatial;
  readonly rng: RandomFn;
  /** Dedicated stream for birth/aging randomness (sex, ages, offspring counts,
   * inheritance mutation, mortality rolls) so life events don't shift the
   * spawn/needs/attribute streams. */
  readonly lifeRng: RandomFn;
  readonly terrain: WorldMap;
  /** Dynamic food layer; contents mutated in place as bushes deplete/regrow. */
  readonly food: FoodLayer;
  /** Fitted old-age mortality curve per species id (see distribution.ts). */
  readonly mortality: readonly GompertzParams[];
  /** Events raised this tick; cleared at the start of each step. */
  readonly events: SimEvent[];
  /** Creatures killed this tick (still in the stores until end-of-tick); cleared
   * at the start of each step. See `kill.ts`. */
  readonly dying: Set<EntityId>;
  /** Monotonic tick counter; incremented after each step. */
  tick: number;
}
