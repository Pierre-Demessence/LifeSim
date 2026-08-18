import type { EcsWorld } from '@pierre/ecs';
import type { RandomFn } from '@pierre/ecs/modules/rng';

import type { SimEvent } from './events';
import type { FlowField } from './flowfield';
import type { FoodLayer } from './food';
import type { WorldMap } from './map';

/** Per-tick context handed to every system by the scheduler. */
export interface SimContext {
  readonly world: EcsWorld;
  readonly rng: RandomFn;
  readonly terrain: WorldMap;
  /** Static water flow-field. */
  readonly flow: FlowField;
  /** Dynamic food layer; contents mutated in place as bushes deplete/regrow. */
  readonly food: FoodLayer;
  /** Food flow-field, rebuilt periodically by the sim loop. */
  foodFlow: FlowField;
  /** Events raised this tick; cleared at the start of each step. */
  readonly events: SimEvent[];
  /** Monotonic tick counter; incremented after each step. */
  tick: number;
}
