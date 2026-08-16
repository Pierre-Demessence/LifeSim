import type { TerrainMap } from './map';

import { MAP_H, MAP_W } from '../config';
import { adjacentToWater, isPassable, tileIndex } from './map';

/** 4-neighbour step vectors, indexed by direction: 0=N, 1=E, 2=S, 3=W. */
export const DIR_VECTORS: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

export interface WaterFlow {
  /**
   * Tiles-to-nearest-drinking-spot via BFS over walkable land.
   * `0` = standing at a drinking spot; `-1` = water/impassable/unreachable.
   */
  readonly dist: Int32Array;
  /**
   * Direction index (into DIR_VECTORS) to step toward water, or `-1` when at a
   * drinking spot or no path exists.
   */
  readonly dir: Int8Array;
}

/**
 * Precompute, once, a static flow-field pointing every walkable tile toward its
 * nearest drinking spot (a land tile adjacent to water). Agents seeking water
 * just follow the arrow in their tile — no per-agent pathfinding. Valid while
 * water is static (true in M1).
 */
export function computeWaterFlow(map: TerrainMap): WaterFlow {
  const n = MAP_W * MAP_H;
  const dist = new Int32Array(n).fill(-1);
  const dir = new Int8Array(n).fill(-1);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;

  // Sources: walkable tiles adjacent to water (distance 0).
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (isPassable(map, x, y) && adjacentToWater(map, x, y)) {
        const i = tileIndex(x, y);
        dist[i] = 0;
        queue[tail++] = i;
      }
    }
  }

  while (head < tail) {
    const i = queue[head++];
    const cx = i % MAP_W;
    const cy = (i / MAP_W) | 0;
    const d = dist[i];
    for (let k = 0; k < 4; k++) {
      const nx = cx + DIR_VECTORS[k][0];
      const ny = cy + DIR_VECTORS[k][1];
      if (!isPassable(map, nx, ny))
        continue;
      const ni = tileIndex(nx, ny);
      if (dist[ni] !== -1)
        continue;
      dist[ni] = d + 1;
      // We expanded from `i` to `ni` in direction k; the step from `ni` back
      // toward water is the opposite direction.
      dir[ni] = (k + 2) % 4;
      queue[tail++] = ni;
    }
  }

  return { dist, dir };
}
