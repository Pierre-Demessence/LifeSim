import type { EcsWorld } from '@pierre/ecs';
import type { RandomFn } from '@pierre/ecs/modules/rng';

import type { FlowField } from './flowfield';
import type { FoodLayer } from './food';
import type { TerrainMap } from './map';

/** Per-tick context handed to every system by the scheduler. */
export interface SimContext {
  readonly world: EcsWorld;
  readonly rng: RandomFn;
  readonly terrain: TerrainMap;
  /** Static water flow-field. */
  readonly flow: FlowField;
  /** Dynamic food layer; contents mutated in place as bushes deplete/regrow. */
  readonly food: FoodLayer;
  /** Food flow-field, rebuilt periodically by the sim loop. */
  foodFlow: FlowField;
  /** Monotonic tick counter; incremented after each step. */
  tick: number;
}
