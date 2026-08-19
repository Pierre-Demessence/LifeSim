import type { EntityId } from '@pierre/ecs/entity-id';
import type { SpatialStructure } from '@pierre/ecs/spatial-structure';

import { ContinuousHashGrid2D } from '@pierre/ecs/modules/spatial';

interface Pos {
  x: number;
  y: number;
}

/**
 * Adapts the engine's continuous grid to the `SpatialStructure<{x,y}>` shape
 * that `world.enableSpatial` / `world.move` drive. The engine's default
 * `HashGrid2D` keys on raw coordinates and steps its range queries by whole
 * integers, so continuous creature positions never land in the cells those
 * queries visit. `ContinuousHashGrid2D` floors positions into fixed-size cells
 * but exposes positional `(x, y)` arguments; this wrapper is the object-shape
 * bridge between the two.
 */
export class ContinuousSpatial implements SpatialStructure<Pos> {
  private readonly grid: ContinuousHashGrid2D;

  constructor(cellSize: number) {
    this.grid = new ContinuousHashGrid2D(cellSize);
  }

  add(id: EntityId, pos: Pos): void {
    this.grid.add(id, pos.x, pos.y);
  }

  remove(id: EntityId, pos: Pos): void {
    this.grid.remove(id, pos.x, pos.y);
  }

  move(id: EntityId, from: Pos, to: Pos): void {
    this.grid.move(id, from.x, from.y, to.x, to.y);
  }

  queryAt(pos: Pos): Iterable<EntityId> {
    return this.grid.queryAt(pos.x, pos.y);
  }

  queryRect(min: Pos, max: Pos): Iterable<EntityId> {
    return this.grid.queryRect(min.x, min.y, max.x, max.y);
  }

  queryNear(pos: Pos, radius: number): Iterable<EntityId> {
    return this.grid.queryNear(pos.x, pos.y, radius);
  }

  clear(): void {
    this.grid.clear();
  }
}
