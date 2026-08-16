import type { Simulation } from '../sim/simulation';
import type { Camera } from './camera';

import { Action, BrainDef, PositionDef } from '../sim/components';

const ACTION_COLORS: Record<number, string> = {
  [Action.Idle]: '#d8dde3',
  [Action.Wander]: '#cdd6a0',
  [Action.SeekWater]: '#5cc8ff',
  [Action.Drink]: '#3f8fd0',
  [Action.Rest]: '#e8c15a',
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
