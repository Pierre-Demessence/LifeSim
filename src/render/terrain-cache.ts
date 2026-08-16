import type { TerrainMap } from '../sim/map';

import { Terrain } from '../sim/map';

const COLORS: Record<number, readonly [number, number, number]> = {
  [Terrain.Grass]: [74, 103, 65],
  [Terrain.Water]: [47, 111, 176],
  [Terrain.Dirt]: [107, 86, 54],
  [Terrain.Tree]: [36, 69, 31],
};

/**
 * Rasterize the static terrain to a 1px-per-tile offscreen canvas once. The
 * render loop blits (and scales) this each frame instead of redrawing 65k tiles.
 */
export function buildTerrainCanvas(map: TerrainMap): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = map.w;
  canvas.height = map.h;
  const g = canvas.getContext('2d')!;
  const img = g.createImageData(map.w, map.h);
  const data = img.data;
  for (let i = 0; i < map.tiles.length; i++) {
    const c = COLORS[map.tiles[i]] ?? COLORS[Terrain.Grass];
    const o = i * 4;
    data[o] = c[0];
    data[o + 1] = c[1];
    data[o + 2] = c[2];
    data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return canvas;
}
