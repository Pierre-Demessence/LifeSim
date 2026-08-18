import type { WorldMap } from '../sim/map';

import { Biome } from '../sim/map';

const COLORS: Record<number, readonly [number, number, number]> = {
  [Biome.Ocean]: [47, 96, 150],
  [Biome.Beach]: [201, 186, 129],
  [Biome.Grassland]: [104, 141, 72],
  [Biome.Forest]: [46, 88, 48],
  [Biome.Desert]: [204, 178, 110],
  [Biome.Tundra]: [214, 222, 226],
  [Biome.Mountain]: [122, 120, 124],
};

/**
 * Rasterize the static world to a 1px-per-tile offscreen canvas once. The
 * render loop blits (and scales) this each frame instead of redrawing every
 * tile. Land is shaded subtly by elevation for a sense of relief.
 */
export function buildTerrainCanvas(map: WorldMap): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = map.w;
  canvas.height = map.h;
  const g = canvas.getContext('2d')!;
  const img = g.createImageData(map.w, map.h);
  const data = img.data;
  const { biome, elevation } = map;
  for (let i = 0; i < biome.length; i++) {
    const b = biome[i];
    const c = COLORS[b] ?? COLORS[Biome.Grassland];
    // Subtle relief: ocean stays flat, land brightens with height.
    const shade = b === Biome.Ocean ? 1 : 0.85 + (elevation[i] / 255) * 0.3;
    const o = i * 4;
    data[o] = Math.min(255, c[0] * shade);
    data[o + 1] = Math.min(255, c[1] * shade);
    data[o + 2] = Math.min(255, c[2] * shade);
    data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return canvas;
}
