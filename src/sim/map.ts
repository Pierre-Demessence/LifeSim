import type { GenParams } from './setup';

import { makeSeededRng, randomInt } from '@pierre/ecs/modules/rng';

import { fbm2D } from './noise';

/** Biome per tile, stored one byte per tile. Const-object (no TS enum). */
export const Biome = {
  Ocean: 0,
  Beach: 1,
  Grassland: 2,
  Forest: 3,
  Desert: 4,
  Tundra: 5,
  Mountain: 6,
} as const;
export type BiomeKind = (typeof Biome)[keyof typeof Biome];

/** Per-biome derived roles, indexed by biome value. */
const PASSABLE: readonly boolean[] = [
  false, // Ocean
  true, //  Beach
  true, //  Grassland
  true, //  Forest
  true, //  Desert
  true, //  Tundra
  false, // Mountain
];
const IS_WATER: readonly boolean[] = [
  true, //  Ocean (rivers are carved as Ocean in v1 — generic water)
  false,
  false,
  false,
  false,
  false,
  false,
];

/** Biomes bushes may grow on (read by the food layer). */
export const FORAGEABLE: readonly boolean[] = [
  false, // Ocean
  false, // Beach
  true, //  Grassland
  true, //  Forest
  false, // Desert
  false, // Tundra
  false, // Mountain
];

export interface WorldMap {
  readonly w: number;
  readonly h: number;
  /** Biome per cell, row-major (index = y * w + x). */
  readonly biome: Uint8Array;
  /** Quantized 0..255 elevation; read by water carving and future systems. */
  readonly elevation: Uint8Array;
  /** Quantized 0..255 temperature; read by the future temperature need. */
  readonly temperature: Uint8Array;
  /** Quantized 0..255 moisture; read by future rain-shadow / resources. */
  readonly moisture: Uint8Array;
}

export function tileIndex(x: number, y: number, w: number): number {
  return y * w + x;
}

export function inBounds(x: number, y: number, w: number, h: number): boolean {
  return x >= 0 && y >= 0 && x < w && y < h;
}

export function biomeAt(map: WorldMap, x: number, y: number): BiomeKind {
  return map.biome[y * map.w + x] as BiomeKind;
}

export function isWater(map: WorldMap, x: number, y: number): boolean {
  return inBounds(x, y, map.w, map.h) && IS_WATER[map.biome[y * map.w + x]] === true;
}

/** Land tiles agents can walk on (ocean and mountain block movement). */
export function isPassable(map: WorldMap, x: number, y: number): boolean {
  return inBounds(x, y, map.w, map.h) && PASSABLE[map.biome[y * map.w + x]] === true;
}

/** True when any 4-neighbour is water — i.e. a valid drinking spot. */
export function adjacentToWater(map: WorldMap, x: number, y: number): boolean {
  return isWater(map, x, y - 1) || isWater(map, x + 1, y)
    || isWater(map, x, y + 1) || isWater(map, x - 1, y);
}

/**
 * Classify a tile from its (elevation, temperature, moisture) — a small
 * Whittaker-style table. Beach is assigned in a later pass (it needs to know a
 * neighbour is water). All inputs are normalized [0, 1].
 */
function classify(e: number, t: number, m: number, seaLevel: number, mountainLevel: number): BiomeKind {
  if (e < seaLevel)
    return Biome.Ocean;
  if (e > mountainLevel)
    return Biome.Mountain;
  if (t < 0.3)
    return Biome.Tundra;
  if (t > 0.6 && m < 0.35)
    return Biome.Desert;
  if (m > 0.55)
    return Biome.Forest;
  return Biome.Grassland;
}

/** 8-neighbour offsets for steepest-descent river tracing. */
const NEIGHBORS8: readonly (readonly [number, number])[] = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];

/** Land within the beach band and touching ocean becomes beach. */
function markBeaches(biome: Uint8Array, elev: Float32Array, w: number, h: number, seaLevel: number, beachBand: number): void {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (biome[i] === Biome.Ocean || biome[i] === Biome.Mountain)
        continue;
      if (elev[i] > seaLevel + beachBand)
        continue;
      const oceanN
        = (x > 0 && biome[i - 1] === Biome.Ocean)
          || (x < w - 1 && biome[i + 1] === Biome.Ocean)
          || (y > 0 && biome[i - w] === Biome.Ocean)
          || (y < h - 1 && biome[i + w] === Biome.Ocean);
      if (oceanN)
        biome[i] = Biome.Beach;
    }
  }
}

/**
 * Trace a river by steepest descent from (sx, sy) to the sea, carving the path
 * as water. Stops at existing water, a local minimum, or a step cap. Returns
 * true if a meaningful path was carved.
 */
function traceRiver(biome: Uint8Array, elev: Float32Array, sx: number, sy: number, w: number, h: number): boolean {
  const path: number[] = [];
  let x = sx;
  let y = sy;
  const maxSteps = w + h;
  for (let step = 0; step < maxSteps; step++) {
    const i = y * w + x;
    if (biome[i] === Biome.Ocean)
      break;
    path.push(i);
    let bestE = elev[i];
    let bx = -1;
    let by = -1;
    for (const [ox, oy] of NEIGHBORS8) {
      const nx = x + ox;
      const ny = y + oy;
      if (!inBounds(nx, ny, w, h))
        continue;
      const e = elev[ny * w + nx];
      if (e < bestE) {
        bestE = e;
        bx = nx;
        by = ny;
      }
    }
    if (bx < 0)
      break; // local minimum — river ends in a small pool
    x = bx;
    y = by;
  }
  if (path.length < 3)
    return false;
  for (const i of path)
    biome[i] = Biome.Ocean;
  return true;
}

/** Carve up to `riverCount` rivers from high, wet source tiles. */
function carveRivers(
  biome: Uint8Array,
  elev: Float32Array,
  moisture: Uint8Array,
  seed: number,
  w: number,
  h: number,
  riverCount: number,
  seaLevel: number,
  mountainLevel: number,
): void {
  const rng = makeSeededRng((seed + 0x3000) | 0);
  const minSourceE = seaLevel + (mountainLevel - seaLevel) * 0.6;
  let carved = 0;
  const maxAttempts = riverCount * 60;
  for (let attempt = 0; attempt < maxAttempts && carved < riverCount; attempt++) {
    const x = randomInt(w, rng);
    const y = randomInt(h, rng);
    const i = y * w + x;
    if (biome[i] === Biome.Ocean)
      continue;
    if (elev[i] < minSourceE || moisture[i] < 140)
      continue;
    if (traceRiver(biome, elev, x, y, w, h))
      carved++;
  }
}

/**
 * Deterministically generate the world from its parameters: fractal-noise
 * elevation / temperature / moisture fields, Whittaker biome classification,
 * then seas and downhill-traced rivers. Same knobs + same seed → identical world.
 */
export function generateWorld(params: GenParams): WorldMap {
  const {
    seed,
    width: w,
    height: h,
    biomeScale,
    seaLevel,
    mountainLevel,
    beachBand,
    riverCount,
    latitudeTemperature,
    islandFalloff,
  } = params;
  const n = w * h;
  const biome = new Uint8Array(n);
  const elevation = new Uint8Array(n);
  const temperature = new Uint8Array(n);
  const moisture = new Uint8Array(n);
  // Continuous elevation kept for beach detection and river tracing.
  const elevF = new Float32Array(n);

  const elevSeed = seed | 0;
  const tempSeed = (seed + 0x1000) | 0;
  const moistSeed = (seed + 0x2000) | 0;

  const invScale = 1 / biomeScale;
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;
  const maxR = Math.hypot(cx, cy);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;

      let e = fbm2D(x * invScale, y * invScale, elevSeed, { octaves: 5 });
      if (islandFalloff > 0) {
        const d = Math.hypot(x - cx, y - cy) / maxR; // 0 centre .. 1 corner
        e -= islandFalloff * d * d;
      }
      e = e < 0 ? 0 : e > 1 ? 1 : e;

      const m = fbm2D(x * invScale, y * invScale, moistSeed, { octaves: 4 });

      // Temperature: latitude (hot equator, cold poles) blended with noise,
      // then chilled by altitude above sea level.
      const lat = 1 - Math.abs((y / Math.max(1, h - 1)) * 2 - 1);
      const tn = fbm2D(x * invScale, y * invScale, tempSeed, { octaves: 3 });
      let t = latitudeTemperature * lat + (1 - latitudeTemperature) * tn;
      t -= 0.3 * Math.max(0, e - seaLevel);
      t = t < 0 ? 0 : t > 1 ? 1 : t;

      elevF[i] = e;
      elevation[i] = Math.round(e * 255);
      moisture[i] = Math.round(m * 255);
      temperature[i] = Math.round(t * 255);
      biome[i] = classify(e, t, m, seaLevel, mountainLevel);
    }
  }

  carveRivers(biome, elevF, moisture, seed, w, h, riverCount, seaLevel, mountainLevel);
  markBeaches(biome, elevF, w, h, seaLevel, beachBand);

  return { w, h, biome, elevation, temperature, moisture };
}
