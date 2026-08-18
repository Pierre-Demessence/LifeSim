import type { SimContext } from './context';
import type { FlowField } from './flowfield';
import type { FoodLayer } from './food';
import type { WorldMap } from './map';

import { EcsWorld, Scheduler } from '@pierre/ecs';
import { makeSeededRng } from '@pierre/ecs/modules/rng';

import { BUSH_FRACTION, FOOD_FLOW_REBUILD_TICKS, INITIAL_AGENTS, MAP_H, MAP_W, NEEDS_MAX, SEED } from '../config';
import { Action, AgentTag, BrainDef, NeedsDef, PositionDef } from './components';
import { computeFoodFlow, computeWaterFlow } from './flowfield';
import { createFoodLayer } from './food';
import { computeStateHash } from './hash';
import { generateWorld, isPassable, randomPassableTile, tileIndex } from './map';
import { SYSTEMS } from './systems';

export interface Simulation {
  readonly world: EcsWorld;
  readonly terrain: WorldMap;
  readonly flow: FlowField;
  readonly food: FoodLayer;
  /** Current tick number (advances by one per `step`). */
  readonly tick: number;
  /** Advance the simulation by one deterministic tick. */
  step: () => void;
  /** Number of living agents. */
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
  agentCount: number = INITIAL_AGENTS,
  bushFraction: number = BUSH_FRACTION,
): Simulation {
  const world = new EcsWorld();
  world.registerComponent(PositionDef);
  world.registerComponent(NeedsDef);
  world.registerComponent(BrainDef);
  world.registerTag(AgentTag);

  const terrain = generateWorld(seed);
  const flow = computeWaterFlow(terrain);
  const food = createFoodLayer(terrain, seed, bushFraction);
  // Separate stream from terrain generation so the two stay decorrelated.
  const rng = makeSeededRng((seed + 1) | 0);

  const positions = world.getStore(PositionDef);
  const needs = world.getStore(NeedsDef);
  const brains = world.getStore(BrainDef);
  const agents = world.getTag(AgentTag);

  for (let i = 0; i < agentCount; i++) {
    const tile = randomReachableTile(terrain, flow, rng);
    const px = tile.x + 0.5;
    const py = tile.y + 0.5;
    const id = world.createEntity();
    positions.set(id, { x: px, y: py });
    needs.set(id, {
      thirst: 55 + rng() * (NEEDS_MAX - 55),
      hunger: 55 + rng() * (NEEDS_MAX - 55),
      energy: 55 + rng() * (NEEDS_MAX - 55),
    });
    brains.set(id, { action: Action.Idle, targetX: px, targetY: py, sinceEmptyTicks: 0 });
    agents.add(id);
  }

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
    tick: 0,
  };

  return {
    world,
    terrain,
    flow,
    food,
    get tick() {
      return ctx.tick;
    },
    step() {
      // Food is dynamic; refresh its flow-field on a fixed cadence (cheap, and
      // keeps the rebuild deterministic). The initial field is built at
      // construction, so tick 0 needs no rebuild.
      if (ctx.tick > 0 && ctx.tick % FOOD_FLOW_REBUILD_TICKS === 0)
        ctx.foodFlow = computeFoodFlow(terrain, food.amount);
      scheduler.run(ctx);
      world.endOfTick();
      ctx.tick += 1;
    },
    population() {
      return agents.size;
    },
    stateHash() {
      return computeStateHash(world, food);
    },
  };
}

/**
 * Pick a passable tile that can actually reach water (finite water-flow
 * distance), so agents never spawn in a mountain-ringed pocket with no drinking
 * route. Falls back to any passable tile only on a degenerate (waterless) map.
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
