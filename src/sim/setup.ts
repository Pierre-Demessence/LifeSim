// The runtime-tunable world+simulation parameters, assembled into one object so
// generation and the sim build from an explicit config instead of reading the
// module-level constants directly. `DEFAULT_SETUP` mirrors the constants in
// config.ts (the canonical default values); the setup screen edits a copy.

import {
  BEACH_BAND,
  BIOME_SCALE,
  BUSH_FRACTION,
  INITIAL_DEER,
  INITIAL_HUMANS,
  ISLAND_FALLOFF,
  LATITUDE_TEMPERATURE,
  MAP_H,
  MAP_W,
  MOUNTAIN_LEVEL,
  RIVER_COUNT,
  SEA_LEVEL,
  SEED,
} from '../config';

/** Everything `generateWorld` needs — the map's shape and its RNG seed. */
export interface GenParams {
  /** Master seed. Same knobs + same seed → identical map. */
  seed: number;
  width: number;
  height: number;
  /** Noise feature size in tiles: bigger = larger biomes. */
  biomeScale: number;
  /** Normalized elevation (0..1) below which a tile is ocean/sea. */
  seaLevel: number;
  /** Normalized elevation above which a tile is mountain. */
  mountainLevel: number;
  /** Height band above sea level, next to water, that becomes beach. */
  beachBand: number;
  /** Rivers traced downhill from high-and-wet sources. */
  riverCount: number;
  /** Weight (0..1) of the latitude gradient in temperature vs. noise. */
  latitudeTemperature: number;
  /** Island edge-falloff strength (0 = edge-to-edge land, 1 = ocean ring). */
  islandFalloff: number;
}

/** The full setup: how to build the map plus how to populate the sim. */
export interface SetupConfig extends GenParams {
  /** Humans to spawn at world start. */
  humanCount: number;
  /** Deer to spawn at world start. */
  deerCount: number;
  /** Fraction of grass tiles that start as bushes. */
  bushFraction: number;
}

/** Default setup, taken from the canonical constants in config.ts. */
export const DEFAULT_SETUP: SetupConfig = {
  seed: SEED,
  width: MAP_W,
  height: MAP_H,
  biomeScale: BIOME_SCALE,
  seaLevel: SEA_LEVEL,
  mountainLevel: MOUNTAIN_LEVEL,
  beachBand: BEACH_BAND,
  riverCount: RIVER_COUNT,
  latitudeTemperature: LATITUDE_TEMPERATURE,
  islandFalloff: ISLAND_FALLOFF,
  humanCount: INITIAL_HUMANS,
  deerCount: INITIAL_DEER,
  bushFraction: BUSH_FRACTION,
};
