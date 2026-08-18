# Codebase map

## Layout

```
src/
  config.ts            All tunable constants (map size, tick rate, needs, speeds).
  main.ts              Browser entry: canvas, fixed-timestep loop, input, wiring.
  sim/                 Pure simulation — NO DOM. Unit-testable in isolation.
    components.ts      Component defs (Position re-export, Needs slots, Brain, SpeciesId) + Action/NeedType + CreatureTag.
    context.ts         SimContext handed to every system each tick.
    species.ts         Species registry (data-driven: needs config, satisfiers, speed) — Human + Deer.
    events.ts          Domain events (died/ate/drank/born) raised deterministically each tick.
    noise.ts           Deterministic value noise + fBm (chunk-ready, pure).
    map.ts             Biomes + elevation/temperature/moisture fields, world generation, tile helpers.
    flowfield.ts       Multi-source BFS flow-fields (static water, rebuilt food).
    food.ts            Dynamic food layer (bush amounts + regrow timers).
    simulation.ts      createSimulation(): world + systems + spawn; step()/population()/stateHash()/events.
    hash.ts            32-bit world-state hash for determinism checks.
    systems/           One file per system (needs, decision, movement, recover, food, death); index.ts orders SYSTEMS.
  render/              Canvas 2D drawing — DOM.
    camera.ts          Pan/zoom view + world<->screen transforms.
    terrain-cache.ts   Rasterizes the static world (biome colours + elevation shading) to an offscreen canvas once.
    render.ts          Blits terrain + food overlay + culled creatures (colour by species).
  ui/
    overlay.ts         HUD (tick/pop/fps), speed controls, inspect panel.
test/
  determinism.test.ts  Determinism (incl. food), seed divergence, survival, food loop + starvation.
  worldgen.test.ts     Noise + world-generation determinism, biome diversity, water reachability.
  creature.test.ts     Two-species determinism, herbivore grazing survival, death-event emission.
docs/
  plans/               Short-term milestone plans (moved to plans/done/ when complete).
```

## Conventions

- **Sim vs presentation split.** Everything under `src/sim/` is pure and
  DOM-free so it can run headless in tests. `render/`, `ui/`, and `main.ts` are
  the only DOM-touching code.
- **Determinism first.** Simulation code draws randomness only from
  `ctx.rng` (seeded). Iterate component stores in their natural (insertion =
  ascending-id) order; do not introduce order-dependent RNG draws.
- **Systems** implement `SchedulableSystem<SimContext>` and declare order via
  `runAfter`. Register them by adding to `SYSTEMS` in `sim/systems/index.ts`.
- **Components** are hand-defined `ComponentDef`s (passthrough serialize) and
  registered in `createSimulation`. In-place mutation of component values is
  used in hot loops for performance (save/load is not yet wired).
- **Deferred destruction.** Kill entities with `world.queueDestroy(id)`;
  `simulation.step()` flushes via `world.endOfTick()`. Never read a live
  `.size` mid-tick for a budget.
- **No spatial index yet.** Creature positions are mutated directly on the store
  (not via `world.move`), and click-selection is a linear scan. If a spatial
  index is enabled later, movement must switch to `world.move`.

## Adding new code

- **New behaviour** → add a system file in `sim/systems/`, wire it into
  `SYSTEMS` with the right `runAfter`.
- **New species** → add a `Species` record (needs config, satisfiers, speed) to
  the `SPECIES` registry in `sim/species.ts`; no new systems or classes.
- **New creature data** → add a `ComponentDef` in `sim/components.ts` and register
  it in `createSimulation`.
- **New biome/resource** → extend `Biome` (and the `PASSABLE`/`IS_WATER`/
  `FORAGEABLE` lookups) in `sim/map.ts`, add a colour in
  `render/terrain-cache.ts`, and classify it in `generateWorld`.
