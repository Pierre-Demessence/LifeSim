# Codebase map

## Layout

```
src/
  config.ts            All tunable constants (map size, tick rate, needs, speeds).
  main.tsx             Browser entry: canvas, fixed-timestep loop, input, mounts the Preact UI; session holder rebuildable from a SetupConfig (New simulation).
  sim/                 Pure simulation — NO DOM. Unit-testable in isolation.
    components.ts      Component defs (Position re-export, Needs slots, Brain, SpeciesId, Attributes, Personality, Bonds, KinMemory, Life+Sex) + Action/NeedType + CreatureTag.
    context.ts         SimContext handed to every system each tick (rng, lifeRng, mortality curves, this tick's dying set).
    species/           Species data (one file each): shared.ts (Species/NeedConfig/Satisfier + Repro/Life config schema + CORE_PLAN), human.ts, deer.ts, index.ts registry.
    traits.ts          Individual-depth taxonomy (schema only): capacities, bodyparts, attributes, personality, skills. Declared, not yet wired.
    distribution.ts    Trait sampling maths (bell curve, inverse-normal CDF) + Gompertz mortality fit/hazard + Hellin multiples; pure, seeded.
    life.ts            Life-cycle helpers: age-in-years, life stage, day/year→tick conversions (pure).
    events.ts          Domain events (died/ate/drank/born/bonded) raised deterministically each tick.
    kill.ts            killCreature(ctx, id, cause): the single death path (dedupes per tick, detaches bonds + starts partner grief, queues destroy, emits Died).
    noise.ts           Deterministic value noise + fBm (chunk-ready, pure).
    map.ts             Biomes + elevation/temperature/moisture fields, world generation from GenParams, dimension-parametrized tile helpers.
    setup.ts           SetupConfig / GenParams + DEFAULT_SETUP: the runtime-tunable map + starting-population knobs (mirrors config.ts defaults).
    flowfield.ts       Multi-source BFS flow-fields (static water, rebuilt food).
    food.ts            Dynamic food layer (bush amounts + regrow timers).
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
    GenealogyPanel.tsx SVG family-graph panel (pan/zoom, click-to-reroot) over genealogy-layout.ts. StatsPanel.tsx: per-species stats readout.
    Setup.tsx          Pre-game setup overlay: live map preview + generation/population sliders + presets + Start.
    persistence.ts     localStorage as ONE unversioned blob (lifesim.state): active setup config, named presets, panel open-state, window layouts. Resets to defaults if missing/corrupt (pre-prod — no migration).
    InspectPanel.tsx   Selected-creature needs. EventTicker.tsx: recent events. styles.css: app styles.
test/
  determinism.test.ts  Determinism (incl. food), seed divergence, survival, food loop + starvation.
  worldgen.test.ts     Noise + world-generation determinism, biome diversity, water reachability.
  creature.test.ts     Two-species determinism, herbivore grazing survival, death-event emission.
  metrics.test.ts      Metrics collector: population/activity sums, deaths-by-cause (headless).
docs/
  plans/               Short-term milestone plans (moved to plans/done/ when complete).
```

## Conventions

- **Sim vs presentation split.** Everything under `src/sim/` is pure and
  DOM-free so it can run headless in tests. `render/`, `ui/`, and `main.tsx` are
  the only DOM-touching code. **Preact** renders the UI chrome (`ui/`); the
  Canvas2D world loop (`render/`) stays vanilla and never goes through Preact.
  `metrics/` is pure (reads sim state for display) so it also runs headless.
- **Determinism first.** Simulation code draws randomness only from
  `ctx.rng` (seeded). Iterate component stores in their natural (insertion =
  ascending-id) order; do not introduce order-dependent RNG draws.
- **Systems** implement `SchedulableSystem<SimContext>` and declare order via
  `runAfter`. Register them by adding to `SYSTEMS` in `sim/systems/index.ts`.
- **Components** are hand-defined `ComponentDef`s (passthrough serialize) and
  registered in `createSimulation`. In-place mutation of component values is
  used in hot loops for performance (save/load is not yet wired).
- **Single death path.** Kill a creature only via `killCreature` (`sim/kill.ts`):
  it marks it in `ctx.dying`, detaches its bonds, queues the destroy
  (`simulation.step()` flushes via `world.endOfTick()`), and emits one `Died`.
  Killed creatures stay in the stores until end-of-tick, so systems that act
  after the death systems (`death` → `mortality` → `reproduction`) skip ids in
  `ctx.dying`. Never read a live `.size` mid-tick for a budget.
- **No spatial index yet.** Creature positions are mutated directly on the store
  (not via `world.move`), and click-selection is a linear scan. If a spatial
  index is enabled later, movement must switch to `world.move`.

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
