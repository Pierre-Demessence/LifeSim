import type { WorldMap } from './map';

import { makeSeededRng } from '@pierre/ecs/modules/rng';

import { BUSH_CAPACITY, BUSH_FRACTION, MAP_H, MAP_W } from '../config';
import { FORAGEABLE } from './map';

export interface FoodLayer {
  /** Food units available on each tile (0 = none/depleted), row-major. */
  readonly amount: Uint16Array;
  /** Tick at which a depleted tile refills, or -1 when not pending. */
  readonly regrowAt: Int32Array;
  /**
   * FIFO of tile indices awaiting regrow, in schedule order. Because the regrow
   * delay is uniform, this stays sorted by ready-tick, so the regrow system
   * only inspects the front instead of scanning every tile each tick.
   */
  readonly regrowQueue: number[];
}

/**
 * Deterministically scatter forageable bushes across grass tiles. Uses a
 * distinct RNG stream (seed + 2) so food placement stays decorrelated from
 * terrain generation (seed) and agent spawning (seed + 1).
 */
export function createFoodLayer(
  terrain: WorldMap,
  seed: number,
  bushFraction: number = BUSH_FRACTION,
): FoodLayer {
  const n = MAP_W * MAP_H;
  const amount = new Uint16Array(n);
  const regrowAt = new Int32Array(n).fill(-1);
  const rng = makeSeededRng((seed + 2) | 0);
  for (let i = 0; i < n; i++) {
    if (FORAGEABLE[terrain.biome[i]] === true && rng() < bushFraction)
      amount[i] = BUSH_CAPACITY;
  }
  return { amount, regrowAt, regrowQueue: [] };
}
