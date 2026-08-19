import { describe, expect, it } from 'vitest';

import { computeWaterFlow } from '../src/sim/flowfield';
import { Biome, generateWorld, isPassable, tileIndex } from '../src/sim/map';
import { fbm2D, valueNoise2D } from '../src/sim/noise';
import { DEFAULT_SETUP } from '../src/sim/setup';

/** Generate with the default knobs but a chosen seed. */
function gen(seed: number) {
  return generateWorld({ ...DEFAULT_SETUP, seed });
}

describe('noise', () => {
  it('value noise is deterministic and in [0, 1)', () => {
    for (let k = 0; k < 50; k++) {
      const x = k * 3.7;
      const y = k * 1.3;
      const a = valueNoise2D(x, y, 42);
      const b = valueNoise2D(x, y, 42);
      expect(a).toBe(b);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(1);
    }
  });

  it('fbm is deterministic and seed-sensitive', () => {
    expect(fbm2D(2.5, 4.5, 7)).toBe(fbm2D(2.5, 4.5, 7));
    expect(fbm2D(2.5, 4.5, 7)).not.toBe(fbm2D(2.5, 4.5, 8));
  });
});

describe('world generation', () => {
  it('same seed → identical world', () => {
    const a = gen(1234);
    const b = gen(1234);
    expect(a.biome).toEqual(b.biome);
    expect(a.elevation).toEqual(b.elevation);
    expect(a.temperature).toEqual(b.temperature);
    expect(a.moisture).toEqual(b.moisture);
  });

  it('different seeds diverge', () => {
    const a = gen(1);
    const b = gen(2);
    expect(a.biome).not.toEqual(b.biome);
  });

  it('produces several distinct biomes and some water and land', () => {
    const { biome } = gen(1337);
    const kinds = new Set(biome);
    expect(kinds.size).toBeGreaterThanOrEqual(3);

    let water = 0;
    let land = 0;
    for (let i = 0; i < biome.length; i++) {
      if (biome[i] === Biome.Ocean)
        water++;
      else
        land++;
    }
    expect(water).toBeGreaterThan(0);
    expect(land).toBeGreaterThan(0);
  });

  it('has enough passable land to place agents', () => {
    const map = gen(1337);
    let passable = 0;
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        if (isPassable(map, x, y))
          passable++;
      }
    }
    // At least a fifth of the map is walkable land.
    expect(passable).toBeGreaterThan(map.w * map.h * 0.2);
  });

  it('produces beaches and coastlines', () => {
    const { biome } = gen(1337);
    let beaches = 0;
    for (let i = 0; i < biome.length; i++) {
      if (biome[i] === Biome.Beach)
        beaches++;
    }
    expect(beaches).toBeGreaterThan(0);
  });

  it('most walkable land can reach water', () => {
    const map = gen(1337);
    const flow = computeWaterFlow(map);
    let passable = 0;
    let reachable = 0;
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        if (!isPassable(map, x, y))
          continue;
        passable++;
        if (flow.dist[tileIndex(x, y, map.w)] >= 0)
          reachable++;
      }
    }
    // The vast majority of land has a drinking route (no big dead pockets).
    expect(reachable).toBeGreaterThan(passable * 0.9);
  });
});
