import type { Simulation } from '../sim/simulation';
import type { Camera } from './camera';

import { MAP_H, MAP_W } from '../config';
import { Action, BrainDef, PositionDef } from '../sim/components';
import { tileIndex } from '../sim/map';

const ACTION_COLORS: Record<number, string> = {
  [Action.Idle]: '#d8dde3',
  [Action.Wander]: '#cdd6a0',
  [Action.SeekWater]: '#5cc8ff',
  [Action.Drink]: '#3f8fd0',
  [Action.Rest]: '#e8c15a',
  [Action.SeekFood]: '#c0e070',
  [Action.Eat]: '#6fbf4f',
};

/** Draw the terrain blit + every visible agent (culled to the viewport). */
export function renderScene(
  ctx2d: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  sim: Simulation,
  cam: Camera,
  terrainCanvas: HTMLCanvasElement,
  selectedId: number | null,
): void {
  const { width, height } = canvas;
  ctx2d.clearRect(0, 0, width, height);
  ctx2d.imageSmoothingEnabled = false;

  const dx = -cam.x * cam.zoom;
  const dy = -cam.y * cam.zoom;
  ctx2d.drawImage(terrainCanvas, dx, dy, sim.terrain.w * cam.zoom, sim.terrain.h * cam.zoom);

  // Food overlay: mark visible tiles that currently hold food.
  const amount = sim.food.amount;
  const tx0 = Math.max(0, Math.floor(cam.x));
  const ty0 = Math.max(0, Math.floor(cam.y));
  const tx1 = Math.min(MAP_W - 1, Math.ceil(cam.x + width / cam.zoom));
  const ty1 = Math.min(MAP_H - 1, Math.ceil(cam.y + height / cam.zoom));
  const foodSize = Math.max(1, cam.zoom * 0.5);
  ctx2d.fillStyle = '#79c94a';
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (amount[tileIndex(tx, ty)] > 0) {
        const fx = (tx + 0.5 - cam.x) * cam.zoom;
        const fy = (ty + 0.5 - cam.y) * cam.zoom;
        ctx2d.fillRect(fx - foodSize / 2, fy - foodSize / 2, foodSize, foodSize);
      }
    }
  }

  const brains = sim.world.getStore(BrainDef);
  const positions = sim.world.getStore(PositionDef);
  const size = Math.max(2, cam.zoom * 0.9);
  const half = size / 2;

  for (const [id, b] of brains) {
    const p = positions.get(id)!;
    const sx = (p.x - cam.x) * cam.zoom;
    const sy = (p.y - cam.y) * cam.zoom;
    if (sx < -size || sy < -size || sx > width + size || sy > height + size)
      continue;
    ctx2d.fillStyle = ACTION_COLORS[b.action] ?? '#ffffff';
    ctx2d.fillRect(sx - half, sy - half, size, size);
  }

  if (selectedId !== null) {
    const p = positions.get(selectedId);
    if (p) {
      const sx = (p.x - cam.x) * cam.zoom;
      const sy = (p.y - cam.y) * cam.zoom;
      const r = Math.max(6, size * 1.5);
      ctx2d.strokeStyle = '#ff4d6d';
      ctx2d.lineWidth = 2;
      ctx2d.strokeRect(sx - r, sy - r, r * 2, r * 2);
    }
  }
}
