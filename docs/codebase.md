# Codebase map

## Layout

```
src/
  config.ts            Shared sim tunables (map size, tick rate, needs, speeds, sight/memory/share, life-cycle). Per-species numbers live in sim/species/.
  main.tsx             Browser entry: canvas, fixed-timestep loop, input, mounts the Preact UI; session holder rebuildable from a SetupConfig (New simulation).
  sim/                 Pure simulation — NO DOM. Unit-testable in isolation.
    components.ts      Component defs (Position re-export, Needs slots, Brain, SpeciesId, Memory, Attributes, Personality, Bonds, KinMemory, Life+Sex) + Action/NeedType + CreatureTag.
    context.ts         SimContext handed to every system each tick (rng, lifeRng, mortality curves, this tick's dying set).
    species/           Species data (one file each): shared.ts (Species/NeedConfig/Satisfier + Repro/Life config schema + CORE_PLAN), human.ts, deer.ts, index.ts registry.
    traits.ts          Individual-depth taxonomy: capacities, bodyparts, attributes, personality, skills. Attributes (Agility → speed) and the Fidelity/Possessiveness personality axes are read by systems; the rest is declared only.
    distribution.ts    Trait sampling maths (bell curve, inverse-normal CDF) + Gompertz mortality fit/hazard + Hellin multiples; pure, seeded.
    life.ts            Life-cycle helpers: age-in-years, life stage, day/year→tick conversions (pure).
    events.ts          Domain events (died/ate/drank/born/bonded) raised deterministically each tick.
    kill.ts            killCreature(ctx, id, cause): the single death path (dedupes per tick, detaches bonds + starts partner grief, queues destroy, emits Died).
    noise.ts           Deterministic value noise + fBm (chunk-ready, pure).
    map.ts             Biomes + elevation/temperature/moisture fields, world generation from GenParams, dimension-parametrized tile helpers.
    setup.ts           SetupConfig / GenParams + DEFAULT_SETUP: the runtime-tunable map + starting-population knobs (mirrors config.ts defaults).
    flowfield.ts       Multi-source BFS water flow-field; only its distance is used, to pick water-reachable spawn tiles (navigation is memory-driven).
    food.ts            Dynamic food layer (bush amounts + regrow timers + regrow FIFO).
    memory.ts          remember/mergeMemory: per-creature remembered tiles, capped to the MEMORY_MAX nearest.
    spatial.ts         ContinuousSpatial: adapts the engine's continuous hash grid to world.enableSpatial (positions must move via world.move).
    simulation.ts      createSimulation(config: SetupConfig): world + systems + spawn; step()/population()/stateHash()/events.
    spawn.ts           spawnCreature(world, params): the one place a creature entity is created (shared by initial spawn + reproduction).
    hash.ts            32-bit world-state hash for determinism checks.
    systems/           One file per system (needs, sight, share, decision, movement, recover, food, reproduction, mortality, death); index.ts orders SYSTEMS.
  render/              Canvas 2D drawing — DOM.
    camera.ts          Pan/zoom view + world<->screen transforms.
    terrain-cache.ts   Rasterizes the static world (biome colours + elevation shading) to an offscreen canvas once.
    render.ts          Blits terrain + food overlay + culled creatures (colour by species).
  metrics/
    collector.ts       Pure, DOM-free metrics: population/activity/deaths ring buffers + per-species pyramid/stats + event tally (headless-usable).
    genealogy.ts       Pure, DOM-free family-tree registry: a permanent Person record per creature (parents/children/attributes/death), fed by born/died events.
  ui/                  Preact UI chrome (toolbar, windows, charts) — DOM only; never renders the world.
    App.tsx            Root: Toolbar + WindowLayer with a Window per panel; shows the Setup overlay before/between runs.
    store.ts           @preact/signals live state (tick/pop/fps/speed/inspect/events) + panels open-state + setup (open + edited config).
    Toolbar.tsx        Fixed bar: speed + stats + one toggle per window + New simulation.
    Charts.tsx         Population/Activity/Deaths/Pyramid/Personality Chart.js components + shared species dropdown (window bodies).
    GenealogyPanel.tsx SVG family-graph panel (pan/zoom, click-to-reroot). StatsPanel.tsx: per-species stats readout. PerfPanel.tsx: frame timing + per-system cost.
    genealogy-layout.ts Pure layered layout of the bloodline graph (generations, union bus-bars, elbow edges).
    Setup.tsx          Pre-game setup overlay: live map preview + generation/population sliders + presets + Start.
    persistence.ts     localStorage as ONE unversioned blob (lifesim.state): active setup config, named presets, panel open-state, window layouts. Resets to defaults if missing/corrupt (pre-prod — no migration).
    InspectPanel.tsx   Focused creature (live or dead): needs, attributes, personality, life, partners, known water/food. EventTicker.tsx: recent events. styles.css: app styles.
test/                  Vitest, node environment; most tests step a real headless simulation.
  determinism.test.ts  Determinism (incl. food), seed divergence, survival, food loop + starvation, profiler side-channel.
  worldgen.test.ts     Noise + world-generation determinism, biome diversity, water reachability.
  creature.test.ts     Two-species determinism, herbivore grazing survival, death-event emission.
  distribution.test.ts Inverse-normal CDF, bell-curve trait sampling, tuning resolution.
  lifecycle.test.ts    Reproduction, aging, Gompertz mortality, Hellin multiples, consanguinity.
  pair-bonds.test.ts   Bidirectional bonds, re-mating + multiple partners, cohesion + kin sightings.
  death.test.ts        Single death path, bond detach/eviction symmetry, dying creatures don't breed, state-hash coverage.
  metrics.test.ts      Metrics collector: population/activity sums, deaths-by-cause (headless).
  genealogy.test.ts    Genealogy registry: founders, parent/child links, death stamps, hash-neutral.
  genealogy-layout.test.ts Family-graph layout invariants.
  persistence.test.ts  localStorage blob load/save/reset behaviour.
docs/                  See docs/INDEX.md. plans/ holds in-flight plans (moved to plans/done/ when complete).
```

## Conventions

- **Sim vs presentation split.** Everything under `src/sim/` is pure and
  DOM-free so it can run headless in tests. `render/`, `ui/`, and `main.tsx` are
  the only DOM-touching code. **Preact** renders the UI chrome (`ui/`); the
  Canvas2D world loop (`render/`) stays vanilla and never goes through Preact.
  `metrics/` is pure (reads sim state for display) so it also runs headless.
- **Determinism first.** Simulation code draws randomness only from seeded
  streams (`ctx.rng`, `ctx.lifeRng`, and the dedicated attribute / personality /
  food streams); a new concern gets its own stream so existing runs don't
  reshuffle. Iterate component stores in their natural (insertion =
  ascending-id) order; do not introduce order-dependent RNG draws.
- **Systems** implement `SchedulableSystem<SimContext>` and declare order via
  `runAfter`. Register them by adding to `SYSTEMS` in `sim/systems/index.ts`.
- **Components** are hand-defined `ComponentDef`s (passthrough serialize) and
  registered in `createSimulation`. In-place mutation of component values is
  used in hot loops for performance. Save/load is not wired; `Memory`, `Bonds`
  and `KinMemory` hold `Set`/`Map` values that passthrough serialize does not
  round-trip through JSON.
- **Single death path.** Kill a creature only via `killCreature` (`sim/kill.ts`):
  it marks it in `ctx.dying`, detaches its bonds, queues the destroy
  (`simulation.step()` flushes via `world.endOfTick()`), and emits one `Died`.
  Killed creatures stay in the stores until end-of-tick, so systems that act
  after the death systems (`death` → `mortality` → `reproduction`) skip ids in
  `ctx.dying`. Never read a live `.size` mid-tick for a budget.
- **Spatial index.** Creature positions are indexed by a hash grid
  (`sim/spatial.ts`, enabled in `createSimulation`). Positions change only via
  `world.move`, which keeps the index in sync; neighbour queries (sharing, mate
  search, click-select) use `world.spatial.queryRect`.
- **Knowledge-based navigation.** Creatures steer toward the nearest tile they
  *remember* (sight + sharing fill `Memory`) and wander to explore when nothing
  useful is known. Movement is a straight step with a wander detour when
  blocked; there is no obstacle-routing pathfinder.

## Adding new code

- **New behaviour** → add a system file in `sim/systems/`, wire it into
  `SYSTEMS` with the right `runAfter`.
- **New species** → add a `Species` record (needs config, satisfiers, speed,
  body plan, trait tuning) as a new file in `sim/species/` and list it in
  `sim/species/index.ts`; no new systems or classes.
- **New creature data** → add a `ComponentDef` in `sim/components.ts` and register
  it in `createSimulation`.
- **New biome/resource** → extend `Biome` (and the `PASSABLE`/`IS_WATER`/
  `FORAGEABLE` lookups) in `sim/map.ts`, add a colour in
  `render/terrain-cache.ts`, and classify it in `generateWorld`.
