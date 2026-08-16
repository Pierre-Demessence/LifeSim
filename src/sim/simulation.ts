import type { SimContext } from './context';
import type { WaterFlow } from './flowfield';
import type { TerrainMap } from './map';

import { EcsWorld, Scheduler } from '@pierre/ecs';
import { makeSeededRng } from '@pierre/ecs/modules/rng';

import { INITIAL_AGENTS, NEEDS_MAX, SEED } from '../config';
import { Action, AgentTag, BrainDef, NeedsDef, PositionDef } from './components';
import { computeWaterFlow } from './flowfield';
import { computeStateHash } from './hash';
import { generateTerrain, randomPassableTile } from './map';
import { SYSTEMS } from './systems';

export interface Simulation {
  readonly world: EcsWorld;
  readonly terrain: TerrainMap;
  readonly flow: WaterFlow;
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
export function createSimulation(seed: number = SEED, agentCount: number = INITIAL_AGENTS): Simulation {
  const world = new EcsWorld();
  world.registerComponent(PositionDef);
  world.registerComponent(NeedsDef);
  world.registerComponent(BrainDef);
  world.registerTag(AgentTag);

  const terrain = generateTerrain(seed);
  const flow = computeWaterFlow(terrain);
  // Separate stream from terrain generation so the two stay decorrelated.
  const rng = makeSeededRng((seed + 1) | 0);

  const positions = world.getStore(PositionDef);
  const needs = world.getStore(NeedsDef);
  const brains = world.getStore(BrainDef);
  const agents = world.getTag(AgentTag);

  for (let i = 0; i < agentCount; i++) {
    const tile = randomPassableTile(terrain, rng);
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

  const ctx: SimContext = { world, rng, terrain, flow, tick: 0 };

  return {
    world,
    terrain,
    flow,
    get tick() {
      return ctx.tick;
    },
    step() {
      scheduler.run(ctx);
      world.endOfTick();
      ctx.tick += 1;
    },
    population() {
      return agents.size;
    },
    stateHash() {
      return computeStateHash(world);
    },
  };
}
