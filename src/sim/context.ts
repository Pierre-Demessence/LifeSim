import type { EcsWorld } from '@pierre/ecs';
import type { RandomFn } from '@pierre/ecs/modules/rng';

import type { WaterFlow } from './flowfield';
import type { TerrainMap } from './map';

/** Per-tick context handed to every system by the scheduler. */
export interface SimContext {
  readonly world: EcsWorld;
  readonly rng: RandomFn;
  readonly terrain: TerrainMap;
  readonly flow: WaterFlow;
  /** Monotonic tick counter; incremented after each step. */
  tick: number;
}
