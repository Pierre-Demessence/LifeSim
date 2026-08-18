import type { SimContext } from './context';
import type { SimEvent } from './events';
import type { FlowField } from './flowfield';
import type { FoodLayer } from './food';
import type { WorldMap } from './map';

import { EcsWorld, Scheduler } from '@pierre/ecs';
import { makeSeededRng } from '@pierre/ecs/modules/rng';

import { BUSH_FRACTION, FOOD_FLOW_REBUILD_TICKS, INITIAL_HUMANS, MAP_H, MAP_W, NEEDS_MAX, SEED } from '../config';
import { Action, BrainDef, CreatureTag, NEED_COUNT, NeedsDef, PositionDef, SpeciesIdDef } from './components';
import { computeFoodFlow, computeWaterFlow } from './flowfield';
import { createFoodLayer } from './food';
import { computeStateHash } from './hash';
import { generateWorld, isPassable, randomPassableTile, tileIndex } from './map';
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
 * can be stepped headlessly in tests. Same `seed` → identical run.
 */
export function createSimulation(
  seed: number = SEED,
  humanCount: number = INITIAL_HUMANS,
  bushFraction: number = BUSH_FRACTION,
  deerCount: number = 0,
): Simulation {
  const world = new EcsWorld();
  world.registerComponent(PositionDef);
  world.registerComponent(NeedsDef);
  world.registerComponent(BrainDef);
  world.registerComponent(SpeciesIdDef);
  world.registerTag(CreatureTag);

  const terrain = generateWorld(seed);
  const flow = computeWaterFlow(terrain);
  const food = createFoodLayer(terrain, seed, bushFraction);
  // Separate stream from terrain generation so the two stay decorrelated.
  const rng = makeSeededRng((seed + 1) | 0);

  const positions = world.getStore(PositionDef);
  const needs = world.getStore(NeedsDef);
  const brains = world.getStore(BrainDef);
  const speciesIds = world.getStore(SpeciesIdDef);
  const creatures = world.getTag(CreatureTag);

  const spawn = (speciesId: number): void => {
    const tile = randomReachableTile(terrain, flow, rng);
    const px = tile.x + 0.5;
    const py = tile.y + 0.5;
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

  for (let i = 0; i < humanCount; i++)
    spawn(SpeciesId.Human);
  for (let i = 0; i < deerCount; i++)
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
 * Pick a passable tile that can actually reach water (finite water-flow
 * distance), so creatures never spawn in a mountain-ringed pocket with no
 * drinking route. Falls back to any passable tile only on a degenerate
 * (waterless) map.
 */
function randomReachableTile(
  map: WorldMap,
  flow: FlowField,
  rng: () => number,
): { x: number; y: number } {
  for (let attempt = 0; attempt < 200; attempt++) {
    const x = Math.floor(rng() * MAP_W);
    const y = Math.floor(rng() * MAP_H);
    if (isPassable(map, x, y) && flow.dist[tileIndex(x, y)] >= 0)
      return { x, y };
  }
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (isPassable(map, x, y) && flow.dist[tileIndex(x, y)] >= 0)
        return { x, y };
    }
  }
  return randomPassableTile(map, rng);
}
