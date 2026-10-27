import type { EntityId } from '@pierre/ecs/entity-id';

import type { Simulation } from '../sim/simulation';
import type { Camera } from './camera';

import { BondsDef, BrainDef, LifeDef, MemoryDef, PositionDef, SpeciesIdDef } from '../sim/components';
import { ageInYears } from '../sim/life';
import { tileIndex } from '../sim/map';
import { SPECIES } from '../sim/species';

/** Draw the terrain blit + every visible creature (culled to the viewport). */
export function renderScene(
  ctx2d: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  sim: Simulation,
  cam: Camera,
  terrainCanvas: HTMLCanvasElement,
  selectedId: EntityId | null,
): void {
  const { width, height } = canvas;
  ctx2d.clearRect(0, 0, width, height);
  ctx2d.imageSmoothingEnabled = false;

  const dx = -cam.x * cam.zoom;
  const dy = -cam.y * cam.zoom;
  ctx2d.drawImage(terrainCanvas, dx, dy, sim.terrain.w * cam.zoom, sim.terrain.h * cam.zoom);

  // Food overlay: mark visible tiles that currently hold food.
  const amount = sim.food.amount;
  const mapW = sim.terrain.w;
  const tx0 = Math.max(0, Math.floor(cam.x));
  const ty0 = Math.max(0, Math.floor(cam.y));
  const tx1 = Math.min(sim.terrain.w - 1, Math.ceil(cam.x + width / cam.zoom));
  const ty1 = Math.min(sim.terrain.h - 1, Math.ceil(cam.y + height / cam.zoom));
  const foodSize = Math.max(1, cam.zoom * 0.5);
  ctx2d.fillStyle = '#79c94a';
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (amount[tileIndex(tx, ty, mapW)] > 0) {
        const fx = (tx + 0.5 - cam.x) * cam.zoom;
        const fy = (ty + 0.5 - cam.y) * cam.zoom;
        ctx2d.fillRect(fx - foodSize / 2, fy - foodSize / 2, foodSize, foodSize);
      }
    }
  }

  const brains = sim.world.getStore(BrainDef);
  const positions = sim.world.getStore(PositionDef);
  const speciesIds = sim.world.getStore(SpeciesIdDef);
  const lifes = sim.world.getStore(LifeDef);
  const size = Math.max(2, cam.zoom * 0.9);

  for (const id of brains.keys()) {
    const p = positions.get(id)!;
    const sx = (p.x - cam.x) * cam.zoom;
    const sy = (p.y - cam.y) * cam.zoom;
    if (sx < -size || sy < -size || sx > width + size || sy > height + size)
      continue;
    const species = SPECIES[speciesIds.get(id)!];
    // Scale square by age: newborns render at half size, full at maturity.
    const life = lifes.get(id);
    const ageScale = life ? 0.5 + 0.5 * Math.min(1, ageInYears(sim.tick, life.birthTick) / species.repro.maturityYears) : 1;
    const csize = size * ageScale;
    const chalf = csize / 2;
    ctx2d.fillStyle = species.color;
    ctx2d.fillRect(sx - chalf, sy - chalf, csize, csize);
  }

  if (selectedId !== null) {
    const p = positions.get(selectedId);
    if (p) {
      // What this creature has discovered: its remembered water + food tiles.
      const mem = sim.world.getStore(MemoryDef).get(selectedId);
      if (mem) {
        const dot = Math.max(2, cam.zoom * 0.6);
        drawKnown(ctx2d, mem.water, mapW, cam, width, height, dot, 'rgba(90,150,240,0.85)');
        drawKnown(ctx2d, mem.food, mapW, cam, width, height, dot, 'rgba(120,205,80,0.95)');
      }
      const sx = (p.x - cam.x) * cam.zoom;
      const sy = (p.y - cam.y) * cam.zoom;
      // Bond links: a line to each living partner, so pairs and harems read at a glance.
      const bonds = sim.world.getStore(BondsDef).get(selectedId);
      if (bonds && bonds.size > 0) {
        ctx2d.strokeStyle = 'rgba(255,140,200,0.8)';
        ctx2d.lineWidth = 1.5;
        for (const partnerId of bonds) {
          const pp = positions.get(partnerId);
          if (!pp)
            continue;
          ctx2d.beginPath();
          ctx2d.moveTo(sx, sy);
          ctx2d.lineTo((pp.x - cam.x) * cam.zoom, (pp.y - cam.y) * cam.zoom);
          ctx2d.stroke();
        }
      }
      const r = Math.max(6, size * 1.5);
      ctx2d.strokeStyle = '#ff4d6d';
      ctx2d.lineWidth = 2;
      ctx2d.strokeRect(sx - r, sy - r, r * 2, r * 2);
    }
  }
}

/** Plot remembered tiles as small dots, culled to the viewport. */
function drawKnown(
  ctx2d: CanvasRenderingContext2D,
  tiles: Iterable<number>,
  mapW: number,
  cam: Camera,
  width: number,
  height: number,
  dot: number,
  color: string,
): void {
  ctx2d.fillStyle = color;
  for (const ti of tiles) {
    const tx = ti % mapW;
    const ty = (ti / mapW) | 0;
    const sx = (tx + 0.5 - cam.x) * cam.zoom;
    const sy = (ty + 0.5 - cam.y) * cam.zoom;
    if (sx < -dot || sy < -dot || sx > width + dot || sy > height + dot)
      continue;
    ctx2d.fillRect(sx - dot / 2, sy - dot / 2, dot, dot);
  }
}
