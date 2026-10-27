# AGENTS.md

Agent notes for **LifeSim**: an autonomous life simulation, a god-observer
sandbox where the player watches agents self-organize instead of commanding
them. TypeScript on the `@pierre/ecs` engine; the target is 1,000–3,000
deterministic agents. Direction and design rules: [docs/vision.md](docs/vision.md).

## Commands

- `npm test`: Vitest (node environment), determinism and behaviour tests. Most
  tests step a real headless simulation. Fast.
- `npx tsc --noEmit`: type-check.
- `npm run build`: type-check plus the Vite production bundle.
- There is no lint script.
- **Never start the dev server** (`npm run dev`). Playtesting and browser E2E
  belong to the user: run test, type-check and build, then hand off.

## Docs map

| Doc | Holds |
| --- | --- |
| [README.md](README.md) | What it is, quick start, controls, short feature list |
| [docs/vision.md](docs/vision.md) | Positioning, pillars, the observability and no-omniscience rules |
| [docs/features.md](docs/features.md) | What the current build does, feature by feature |
| [docs/roadmap.md](docs/roadmap.md) | Milestone order (`M<n>`) and what defines each as done |
| [docs/backlog.md](docs/backlog.md) | Everything not done (`B<n>`): ideas, debt, deferred items |
| [docs/decisions.md](docs/decisions.md) | Why things are this way and not the obvious alternative |
| [docs/design/creature-data.md](docs/design/creature-data.md) | Individual-depth data model: axes, depth per axis, toggle groups |
| [docs/research/simulation-literature.md](docs/research/simulation-literature.md) | Cited prior art with adopt / avoid / defer verdicts |
| `docs/plans/` | In-flight plans only; a plan is deleted in its feature's final commit |

## Stack facts not readable from config

- **The engine is a sibling folder** (`../Entity-Cornponent-System-Engine`),
  consumed as a `file:` dependency. Its `exports` point at TypeScript sources,
  so Vite and Vitest transpile it directly and engine edits are picked up live.
  Workspace-scoped search does not reach it: read its files by absolute path.
  Its API catalog is the engine's `docs/agent/engine-api.md`.
- `@pierre/winkit` (floating windows hosting the panels) is likewise a `file:`
  sibling, `../../Packages/winkit`.
- **Engine ECS is Map-backed** (`Map<EntityId, T>`), not packed arrays: fine to
  low thousands. Past 10k, rewrite only the hottest components (position,
  needs) as typed arrays rather than replacing the engine.
- **Rendering is deliberately simple** (coloured squares on Canvas 2D) so the
  simulation, not the renderer, is the bottleneck. A WebGL instanced path can
  slot in behind the same render call.

## Layout

```
src/
  config.ts      Shared sim tunables (map, tick rate, needs, speeds, sight/memory/share, life cycle).
  main.tsx       Browser entry: canvas, fixed-timestep loop, input, mounts the Preact UI; rebuilds the session from a SetupConfig.
  sim/           Pure simulation, no DOM. simulation.ts (createSimulation) wires world + systems + spawn.
    systems/     One file per system; index.ts orders SYSTEMS.
    species/     One Species record per file (human, deer); shared.ts holds the schema.
    traits.ts    Individual-depth taxonomy (capacities, bodyparts, attributes, personality, skills).
    kill.ts      killCreature: the single death path.   spawn.ts: the one place a creature is created.
    spatial.ts   Hash grid over positions (world.enableSpatial).   setup.ts: SetupConfig / GenParams defaults.
  render/        Canvas 2D: camera, cached terrain raster, food overlay, culled creatures.
  metrics/       Pure, DOM-free: chart metrics (collector.ts) and the family-tree registry (genealogy.ts).
  ui/            Preact chrome only (toolbar, windows, charts, setup overlay, inspect, genealogy graph); never draws the world.
    persistence.ts  localStorage as one unversioned blob (lifesim.state).
test/            Vitest, one file per area (determinism, worldgen, creature, lifecycle, pair-bonds, death, metrics, genealogy, persistence).
```

## Conventions

- **Sim vs presentation split.** `src/sim/**` and `src/metrics/**` stay DOM-free
  so they run headless in tests. DOM lives only in `render/`, `ui/` and
  `main.tsx`. Preact renders the UI chrome; the Canvas 2D world loop stays
  vanilla and never goes through Preact. Charts are Chart.js mounted via a ref
  inside a Preact component.
- **Determinism first.** Simulation code draws randomness only from seeded
  mulberry32 streams: `ctx.rng` (spawn position and needs, wander), `ctx.lifeRng`
  (spawn sex and age, births, aging, mortality), plus the dedicated attribute,
  personality and food streams.
  A new concern gets its own stream so existing runs don't reshuffle. No
  `Math.random`, `Date.now` or wall-clock reads in `src/sim`, except the
  profiler's `performance.now()` timing, which never feeds sim state. Iterate component
  stores in natural (insertion = ascending-id) order. Bit-perfect cross-machine
  determinism is not a goal.
- **Systems** implement `SchedulableSystem<SimContext>`, declare order via
  `runAfter`, and are registered in `SYSTEMS` (`src/sim/systems/index.ts`).
- **Components** are hand-defined `ComponentDef`s (passthrough serialize)
  registered in `createSimulation`; hot loops mutate component values in place.
  `Memory`, `Bonds` and `KinMemory` hold `Set`/`Map` values that passthrough
  serialize does not round-trip through JSON.
- **Tunables.** Shared sim tunables live in `src/config.ts`; per-species numbers
  live in the species record (`src/sim/species/*.ts`); UI-only constants stay in
  their module.
- **Knowledge-based navigation.** Creatures steer to the nearest tile they
  *remember* (sight and sharing fill `Memory`) and wander to explore when nothing
  useful is known. Movement is a straight step with a wander detour when blocked;
  there is no obstacle-routing pathfinder.
- tsconfig bans TS enums, namespaces and constructor parameter properties
  (`erasableSyntaxOnly`); type-only imports must be `import type`.

## Invariants (never break)

- **Every position change goes through `world.move`** (see `stepBy` in
  `movement.ts`), or the spatial index goes stale. Neighbour queries (sharing,
  mate search, click-select) use `ctx.spatial.queryRect` (`sim.spatial` outside
  systems): the index `enableSpatial` returns, kept on the context because the
  engine's world no longer exposes it.
- **Entity references are branded `EntityId`s.** Ids stored in components
  (`Bonds`, `KinMemory`, `Life.mateId/motherId/fatherId`) are typed `EntityId`;
  "none" is `-1` (`MaybeEntityId`), narrowed with `=== -1`, not `< 0`. A plain
  number from the UI (the focus signal) is cast once at the boundary.
- **Kill creatures only via `killCreature`** (`src/sim/kill.ts`), never a bare
  `world.queueDestroy`. It dedupes per tick via `ctx.dying`, detaches the dead
  from partners' `Bonds`, starts their grief, queues the destroy and emits one
  `Died`. Bonds stay symmetric (`addBond` links and evicts both sides), so they
  hold only living ids.
- **Dying creatures stay in the stores until `world.endOfTick()`**: systems that
  run after the death systems (`death` → `mortality` → `reproduction`) skip ids
  in `ctx.dying`. Never read a live `.size` mid-tick for a budget or cap (known
  engine trap).
- **Persistence is unversioned until the app ships.** The whole UI save is one
  `lifesim.state` blob; a missing or corrupt blob resets to defaults, and
  missing sections fall back to theirs.
  Do not add versioning, backward compatibility or migrations while
  pre-production. Once a real release exists, add a `version` field and a
  migration path in the same change that alters the save shape.

## Adding new code

- **New behaviour**: a system file in `src/sim/systems/`, wired into `SYSTEMS`
  with the right `runAfter`.
- **New species**: a `Species` record (needs, satisfiers, speed, body plan,
  trait tuning) as a new file in `src/sim/species/`, listed in its `index.ts`;
  no new systems or classes.
- **New creature data**: a `ComponentDef` in `src/sim/components.ts`, registered
  in `createSimulation`.
- **New biome or resource**: extend `Biome` (and the `PASSABLE` / `IS_WATER` /
  `FORAGEABLE` lookups) in `src/sim/map.ts`, add a colour in
  `src/render/terrain-cache.ts`, and classify it in `generateWorld`.
