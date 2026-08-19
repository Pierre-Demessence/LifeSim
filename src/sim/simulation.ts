import type { SimContext } from './context';
import type { SimEvent } from './events';
import type { FlowField } from './flowfield';
import type { FoodLayer } from './food';
import type { WorldMap } from './map';
import type { SetupConfig } from './setup';

import { EcsWorld, Scheduler } from '@pierre/ecs';
import { makeSeededRng } from '@pierre/ecs/modules/rng';

import { FOOD_FLOW_REBUILD_TICKS, NEEDS_MAX, SPATIAL_CELL_SIZE } from '../config';
import { Action, BrainDef, CreatureTag, NEED_COUNT, NeedsDef, PositionDef, SpeciesIdDef } from './components';
import { computeFoodFlow, computeWaterFlow } from './flowfield';
import { createFoodLayer } from './food';
import { computeStateHash } from './hash';
import { generateWorld, isPassable, tileIndex } from './map';
import { DEFAULT_SETUP } from './setup';
import { ContinuousSpatial } from './spatial';
import { SpeciesId } from './species';
import { SYSTEMS } from './systems';

export interface Simulation {
  readonly world: EcsWorld;
  readonly terrain: WorldMap;
  readonly flow: FlowField;
  readonly food: FoodLayer;
  /** Current tick number (advances by one per `step`). */
  readonly tick: number;
  /** Events raised during the most recent `step`. */
  readonly events: readonly SimEvent[];
  /** Advance the simulation by one deterministic tick. */
  step: () => void;
  /** Number of living creatures. */
  population: () => number;
  /** 32-bit hash of world state, for determinism checks. */
  stateHash: () => number;
}

/**
 * Build a fully-wired, renderer-agnostic simulation. Pure sim (no DOM), so it
 * can be stepped headlessly in tests. Same `config` → identical run.
 */
export function createSimulation(config: SetupConfig = DEFAULT_SETUP): Simulation {
  const world = new EcsWorld();
  world.registerComponent(PositionDef);
  world.registerComponent(NeedsDef);
  world.registerComponent(BrainDef);
  world.registerComponent(SpeciesIdDef);
  world.registerTag(CreatureTag);

  // Index creature positions so "who is near here?" (click-select now, the
  // field-of-view query later) scans a local neighbourhood, not every creature.
  // Enabled before spawning so each spawn's position write self-indexes; from
  // here movement must go through `world.move` (see movement.ts) or the index
  // goes stale.
  world.enableSpatial(PositionDef, new ContinuousSpatial(SPATIAL_CELL_SIZE));

  const seed = config.seed;
  const terrain = generateWorld(config);
  const flow = computeWaterFlow(terrain);
  const food = createFoodLayer(terrain, seed, config.bushFraction);
  // Separate stream from terrain generation so the two stay decorrelated.
  const rng = makeSeededRng((seed + 1) | 0);

  const positions = world.getStore(PositionDef);
  const needs = world.getStore(NeedsDef);
  const brains = world.getStore(BrainDef);
  const speciesIds = world.getStore(SpeciesIdDef);
  const creatures = world.getTag(CreatureTag);

  // Precompute spawnable tiles once — passable AND able to reach water — so
  // each spawn is O(1) instead of a full-map scan, and a degenerate map (no
  // reachable land) spawns nobody instead of scanning the whole map per
  // creature. Falls back to any passable tile on a waterless map.
  const spawnPool = collectSpawnTiles(terrain, flow);

  const spawn = (speciesId: number): void => {
    if (spawnPool.length === 0)
      return;
    const i = spawnPool[Math.floor(rng() * spawnPool.length)];
    const px = (i % terrain.w) + 0.5;
    const py = ((i / terrain.w) | 0) + 0.5;
    const id = world.createEntity();
    positions.set(id, { x: px, y: py });
    const n = new Float32Array(NEED_COUNT);
    for (let k = 0; k < NEED_COUNT; k++)
      n[k] = 55 + rng() * (NEEDS_MAX - 55);
    needs.set(id, n);
    brains.set(id, { action: Action.Idle, activeNeed: -1, targetX: px, targetY: py, sinceEmptyTicks: 0 });
    speciesIds.set(id, speciesId);
    creatures.add(id);
  };

  for (let i = 0; i < config.humanCount; i++)
    spawn(SpeciesId.Human);
  for (let i = 0; i < config.deerCount; i++)
    spawn(SpeciesId.Deer);

  const scheduler = new Scheduler<SimContext>();
  for (const system of SYSTEMS)
    scheduler.add(system);

  const ctx: SimContext = {
    world,
    rng,
    terrain,
    flow,
    food,
    foodFlow: computeFoodFlow(terrain, food.amount),
    events: [],
    tick: 0,
  };

  return {
    world,
    terrain,
    flow,
    food,
    events: ctx.events,
    get tick() {
      return ctx.tick;
    },
    step() {
      // Food is dynamic; refresh its flow-field on a fixed cadence (cheap, and
      // keeps the rebuild deterministic). The initial field is built at
      // construction, so tick 0 needs no rebuild.
      ctx.events.length = 0;
      if (ctx.tick > 0 && ctx.tick % FOOD_FLOW_REBUILD_TICKS === 0)
        ctx.foodFlow = computeFoodFlow(terrain, food.amount);
      scheduler.run(ctx);
      world.endOfTick();
      ctx.tick += 1;
    },
    population() {
      return creatures.size;
    },
    stateHash() {
      return computeStateHash(world, food);
    },
  };
}

/**
 * All tiles a creature may spawn on: passable land that can reach water (finite
 * water-flow distance), so creatures never spawn in a mountain-ringed pocket
 * with no drinking route. Falls back to any passable tile on a degenerate
 * (waterless) map, and returns empty when there is no land at all.
 */
function collectSpawnTiles(map: WorldMap, flow: FlowField): number[] {
  const reachable: number[] = [];
  const passable: number[] = [];
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      if (!isPassable(map, x, y))
        continue;
      const i = tileIndex(x, y, map.w);
      passable.push(i);
      if (flow.dist[i] >= 0)
        reachable.push(i);
    }
  }
  return reachable.length > 0 ? reachable : passable;
}
