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

export interface FlowField {
  /**
   * Tiles-to-nearest-source via BFS over walkable land. `0` = standing on a
   * source tile; `-1` = impassable/unreachable.
   */
  readonly dist: Int32Array;
  /**
   * Direction index (into DIR_VECTORS) to step toward the nearest source, or
   * `-1` when already at a source or no path exists.
   */
  readonly dir: Int8Array;
}

/**
 * Multi-source BFS over walkable land from every tile where `isSource` returns
 * true. Produces a flow-field — each walkable tile's distance to, and step
 * direction toward, its nearest source. Agents follow the arrow; no per-agent
 * pathfinding.
 */
function bfsFlow(map: TerrainMap, isSource: (x: number, y: number, i: number) => boolean): FlowField {
  const n = MAP_W * MAP_H;
  const dist = new Int32Array(n).fill(-1);
  const dir = new Int8Array(n).fill(-1);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;

  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const i = tileIndex(x, y);
      if (isPassable(map, x, y) && isSource(x, y, i)) {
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
      // Expanded from `i` to `ni` in direction k; the step from `ni` back
      // toward the source is the opposite direction.
      dir[ni] = (k + 2) % 4;
      queue[tail++] = ni;
    }
  }

  return { dist, dir };
}

/**
 * Static flow-field toward the nearest drinking spot (a walkable tile adjacent
 * to water). Valid while water is static.
 */
export function computeWaterFlow(map: TerrainMap): FlowField {
  return bfsFlow(map, (x, y) => adjacentToWater(map, x, y));
}

/**
 * Flow-field toward the nearest tile currently holding food. Rebuilt
 * periodically as bushes deplete and regrow (see the sim loop). Sources are
 * walkable tiles with `amount[i] > 0` — agents stand on the food to eat it.
 */
export function computeFoodFlow(map: TerrainMap, amount: Uint16Array): FlowField {
  return bfsFlow(map, (_x, _y, i) => amount[i] > 0);
}
