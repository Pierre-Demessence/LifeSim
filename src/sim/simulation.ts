import type { SimContext } from './context';
import type { SimEvent } from './events';
import type { FlowField } from './flowfield';
import type { FoodLayer } from './food';
import type { WorldMap } from './map';
import type { SetupConfig } from './setup';

import { EcsWorld, Scheduler } from '@pierre/ecs';
import { makeSeededRng } from '@pierre/ecs/modules/rng';
import { FrameStats } from '@pierre/ecs/modules/stats';

import { NEEDS_MAX, SPATIAL_CELL_SIZE, START_AGE_SKEW } from '../config';
import { AttributesDef, BondsDef, BrainDef, CreatureTag, KinMemoryDef, LifeDef, MemoryDef, NEED_COUNT, NeedsDef, PersonalityDef, PositionDef, Sex, SpeciesIdDef } from './components';
import { fitGompertz, resolveTuning, sampleTrait } from './distribution';
import { computeWaterFlow } from './flowfield';
import { createFoodLayer } from './food';
import { computeStateHash } from './hash';
import { yearsToTicks } from './life';
import { generateWorld, isPassable, tileIndex } from './map';
import { DEFAULT_SETUP } from './setup';
import { ContinuousSpatial } from './spatial';
import { spawnCreature } from './spawn';
import { SPECIES, SpeciesId, type Species } from './species';
import { SYSTEMS } from './systems';
import { type AttributeId, ATTRIBUTE_COUNT, ATTRIBUTE_DISTRIBUTION, ATTRIBUTE_MAX, ATTRIBUTE_MIN, type PersonalityId, PERSONALITY_COUNT, PERSONALITY_DISTRIBUTION, PERSONALITY_MAX, PERSONALITY_MIN } from './traits';

export interface SystemTiming {
  name: string;
  /** Rolling-average cost of the system's `run`, ms. */
  avgMs: number;
  /** Worst (peak) `run` cost in the recent window, ms. */
  peakMs: number;
}

/** Per-system wall-clock timing for the perf panel. A side-channel: the
 * measurements never touch sim state, so `stateHash`/determinism are
 * unaffected. Timing runs only while `enabled` (driven by the panel), so a
 * closed panel adds nothing but one boolean check per system per step. */
export interface SimProfiler {
  enabled: boolean;
  /** Current per-system averages + peaks, in scheduler execution order. */
  timings: () => SystemTiming[];
}

export interface Simulation {
  readonly world: EcsWorld;
  /** Creature-position index, for neighbour queries (click-select). */
  readonly spatial: ContinuousSpatial;
  readonly terrain: WorldMap;
  readonly food: FoodLayer;
  /** Current tick number (advances by one per `step`). */
  readonly tick: number;
  /** Events raised during the most recent `step`. */
  readonly events: readonly SimEvent[];
  /** Per-system timing for the perf panel (opt-in; see {@link SimProfiler}). */
  readonly profiler: SimProfiler;
  /** Advance the simulation by one deterministic tick. */
  step: () => void;
  /** Number of living creatures. */
  population: () => number;
  /** 32-bit hash of world state, for determinism checks. */
  stateHash: () => number;
}

/** Roll a creature's attributes from its species-tuned bell curve. */
function sampleAttributes(rng: () => number, species: Species): Uint16Array {
  const attrs = new Uint16Array(ATTRIBUTE_COUNT);
  for (let a = 0; a < ATTRIBUTE_COUNT; a++) {
    const { median, min, max } = resolveTuning(species.attributes[a as AttributeId], ATTRIBUTE_MIN, ATTRIBUTE_MAX);
    attrs[a] = Math.round(sampleTrait(rng, ATTRIBUTE_DISTRIBUTION, median, min, max));
  }
  return attrs;
}

/** Roll a creature's personality axes from its species-tuned bell curve. */
function samplePersonality(rng: () => number, species: Species): Float32Array {
  const pers = new Float32Array(PERSONALITY_COUNT);
  for (let a = 0; a < PERSONALITY_COUNT; a++) {
    const { median, min, max } = resolveTuning(species.personality[a as PersonalityId], PERSONALITY_MIN, PERSONALITY_MAX);
    pers[a] = sampleTrait(rng, PERSONALITY_DISTRIBUTION, median, min, max);
  }
  return pers;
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
  world.registerComponent(MemoryDef);
  world.registerComponent(AttributesDef);
  world.registerComponent(PersonalityDef);
  world.registerComponent(BondsDef);
  world.registerComponent(KinMemoryDef);
  world.registerComponent(LifeDef);
  world.registerTag(CreatureTag);

  // Index creature positions so "who is near here?" (click-select now, the
  // field-of-view query later) scans a local neighbourhood, not every creature.
  // Enabled before spawning so each spawn's position write self-indexes; from
  // here movement must go through `world.move` (see movement.ts) or the index
  // goes stale.
  const spatial = world.enableSpatial(PositionDef, new ContinuousSpatial(SPATIAL_CELL_SIZE));

  const seed = config.seed;
  const terrain = generateWorld(config);
  const flow = computeWaterFlow(terrain);
  const food = createFoodLayer(terrain, seed, config.bushFraction);
  // Separate stream from terrain generation so the two stay decorrelated.
  const rng = makeSeededRng((seed + 1) | 0);
  // A dedicated stream for genetics keeps attribute rolls from shifting the
  // spawn-position / needs draws (so wiring attributes doesn't reshuffle runs).
  const attrRng = makeSeededRng((seed + 3) | 0);
  // Life events (births, sex, ages, deaths of old age) draw from their own
  // stream so they don't reshuffle the spawn/needs/attribute draws.
  const lifeRng = makeSeededRng((seed + 4) | 0);
  // Personality draws on its own stream too, so adding it leaves the existing
  // spawn/needs/attribute/life streams untouched.
  const persRng = makeSeededRng((seed + 5) | 0);
  // Fit each species' old-age mortality curve once from its two percentiles.
  const mortality = SPECIES.map(s => fitGompertz(s.life.mortalityMedianYears, s.life.mortalityRareYears));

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
    const species = SPECIES[speciesId];
    const n = new Float32Array(NEED_COUNT);
    for (let k = 0; k < NEED_COUNT; k++)
      n[k] = 55 + rng() * (NEEDS_MAX - 55);
    const sex = lifeRng() < 0.5 ? Sex.Male : Sex.Female;
    // Starting ages spread across the lifespan (young-skewed by START_AGE_SKEW)
    // so breeding starts immediately and the population reads as a live pyramid.
    const ageYears = species.life.mortalityRareYears * Math.pow(lifeRng(), START_AGE_SKEW);
    spawnCreature(world, {
      speciesId,
      x: px,
      y: py,
      needs: n,
      attributes: sampleAttributes(attrRng, species),
      personality: samplePersonality(persRng, species),
      life: { sex, birthTick: -yearsToTicks(ageYears), cooldownUntilTick: 0, pregnantUntilTick: -1, pendingOffspring: 0, mateId: -1, motherId: -1, fatherId: -1, grievingUntilTick: -1 },
    });
  };

  for (let i = 0; i < config.humanCount; i++)
    spawn(SpeciesId.Human);
  for (let i = 0; i < config.deerCount; i++)
    spawn(SpeciesId.Deer);

  const scheduler = new Scheduler<SimContext>();
  // Per-system timing lives in a side map, keyed by system name. Each system's
  // `run` is wrapped so that, while profiling is on, its wall-clock cost feeds a
  // FrameStats window. When off, the wrapper just forwards (one boolean check).
  const systemStats = new Map<string, FrameStats>();
  const profiler: SimProfiler = {
    enabled: false,
    timings() {
      const out: SystemTiming[] = [];
      for (const [name, stats] of systemStats)
        out.push({ name, avgMs: stats.avgMs, peakMs: stats.maxMs });
      return out;
    },
  };
  for (const system of SYSTEMS) {
    // Window sized by sample count, not wall time: the FrameStats clock advances
    // by run durations (fractions of a ms), so avg/peak track the last ~120
    // steps rather than a fixed time window — responsive under fast-forward.
    const stats = new FrameStats();
    systemStats.set(system.name, stats);
    scheduler.add({
      ...system,
      run(runCtx) {
        if (!profiler.enabled) {
          system.run(runCtx);
          return;
        }
        const t0 = performance.now();
        system.run(runCtx);
        stats.sample(performance.now() - t0);
      },
    });
  }

  const ctx: SimContext = {
    world,
    spatial,
    rng,
    lifeRng,
    terrain,
    food,
    mortality,
    events: [],
    dying: new Set(),
    tick: 0,
  };

  return {
    world,
    spatial,
    terrain,
    food,
    events: ctx.events,
    profiler,
    get tick() {
      return ctx.tick;
    },
    step() {
      ctx.events.length = 0;
      ctx.dying.clear();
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
