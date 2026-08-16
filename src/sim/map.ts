import { makeSeededRng, randomInt } from '@pierre/ecs/modules/rng';

import { MAP_H, MAP_W } from '../config';

/** Terrain kinds, stored one byte per tile. Const-object (no TS enum). */
export const Terrain = {
  Grass: 0,
  Water: 1,
  Dirt: 2,
  Tree: 3,
} as const;
export type TerrainKind = (typeof Terrain)[keyof typeof Terrain];

export interface TerrainMap {
  readonly w: number;
  readonly h: number;
  /** TerrainKind per cell, row-major (index = y * w + x). */
  readonly tiles: Uint8Array;
}

export function tileIndex(x: number, y: number): number {
  return y * MAP_W + x;
}

export function inBounds(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
}

export function tileAt(map: TerrainMap, x: number, y: number): TerrainKind {
  return map.tiles[y * map.w + x] as TerrainKind;
}

export function isWater(map: TerrainMap, x: number, y: number): boolean {
  return inBounds(x, y) && map.tiles[y * map.w + x] === Terrain.Water;
}

/** Grass and dirt are walkable; water and trees block movement. */
export function isPassable(map: TerrainMap, x: number, y: number): boolean {
  if (!inBounds(x, y))
    return false;
  const t = map.tiles[y * map.w + x];
  return t === Terrain.Grass || t === Terrain.Dirt;
}

/** True when any 4-neighbour is water — i.e. a valid drinking spot. */
export function adjacentToWater(map: TerrainMap, x: number, y: number): boolean {
  return isWater(map, x, y - 1) || isWater(map, x + 1, y)
    || isWater(map, x, y + 1) || isWater(map, x - 1, y);
}

function fillDisc(tiles: Uint8Array, cx: number, cy: number, r: number, kind: TerrainKind): void {
  const r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(MAP_W - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(MAP_H - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2)
        tiles[y * MAP_W + x] = kind;
    }
  }
}

/**
 * Deterministically generate terrain from a seed: grass base, a handful of
 * lakes, scattered dirt patches, and sparse trees. Simple by design — richer
 * noise can come later without touching the rest of the sim.
 */
export function generateTerrain(seed: number): TerrainMap {
  const tiles = new Uint8Array(MAP_W * MAP_H).fill(Terrain.Grass);
  const rng = makeSeededRng(seed);

  const lakeCount = 5 + randomInt(5, rng);
  for (let i = 0; i < lakeCount; i++) {
    const cx = randomInt(MAP_W, rng);
    const cy = randomInt(MAP_H, rng);
    const r = 6 + rng() * 14;
    fillDisc(tiles, cx, cy, r, Terrain.Water);
  }

  const dirtCount = 20 + randomInt(20, rng);
  for (let i = 0; i < dirtCount; i++) {
    const cx = randomInt(MAP_W, rng);
    const cy = randomInt(MAP_H, rng);
    const r = 3 + rng() * 6;
    // Dirt only overwrites grass, never water.
    const r2 = r * r;
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(MAP_W - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(MAP_H - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2 && tiles[y * MAP_W + x] === Terrain.Grass)
          tiles[y * MAP_W + x] = Terrain.Dirt;
      }
    }
  }

  const treeCount = Math.floor(MAP_W * MAP_H * 0.04);
  for (let i = 0; i < treeCount; i++) {
    const x = randomInt(MAP_W, rng);
    const y = randomInt(MAP_H, rng);
    if (tiles[y * MAP_W + x] === Terrain.Grass)
      tiles[y * MAP_W + x] = Terrain.Tree;
  }

  return { w: MAP_W, h: MAP_H, tiles };
}

/** Pick a random walkable tile, using the supplied RNG for determinism. */
export function randomPassableTile(
  map: TerrainMap,
  rng: () => number,
): { x: number; y: number } {
  for (let attempt = 0; attempt < 200; attempt++) {
    const x = Math.floor(rng() * MAP_W);
    const y = Math.floor(rng() * MAP_H);
    if (isPassable(map, x, y))
      return { x, y };
  }
  // Fallback: deterministic scan.
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (isPassable(map, x, y))
        return { x, y };
    }
  }
  return { x: 0, y: 0 };
}
