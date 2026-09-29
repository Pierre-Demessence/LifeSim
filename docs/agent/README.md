# Agent operational notes — LifeSim

Concise, machine-oriented facts for AI agents working in this repo. Read on
demand; keep updated when related scripts/configs change.

## What this is

Autonomous life sim — a **god-observer sandbox** (watch autonomous agents
self-organize; the player does not command them). TypeScript on the `@pierre/ecs`
engine. Target: 1,000–3,000 agents, deterministic. See `docs/vision.md` for the
direction.

## Commands

- `npm test` — Vitest (determinism + behaviour). Fast, headless.
- `npx tsc --noEmit` — type-check.
- `npm run build` — type-check + Vite production bundle.
- **Do NOT start the dev server** (`npm run dev`). Pierre owns playtest / browser
  E2E for his game projects. Run only test / typecheck / build, then hand off.

## Key facts

- **The engine is a SIBLING folder** (`../Entity-Cornponent-System-Engine`),
  outside this workspace. Workspace-scoped search tools do NOT reach it — read
  its files by absolute path. Its API surface catalog is at the engine's
  `docs/agent/engine-api.md`.
- **Engine ECS is Map-backed** (`Map<EntityId, T>`), not packed arrays — fine to
  low-thousands. If chasing 10k+, rewrite only the hottest components (position,
  needs) as typed arrays; don't discard the engine.
- **Determinism (pragmatic):** all randomness via seeded mulberry32 streams —
  `ctx.rng` (spawn/needs/wander), `ctx.lifeRng` (births, aging, mortality), plus
  dedicated streams in `createSimulation` (attributes, personality) and
  `createFoodLayer`; no `Math.random` / `Date.now` in `src/sim`. Iterate stores in
  natural order. Bit-perfect cross-machine determinism is explicitly NOT a goal.
- **Spatial index is ON:** `createSimulation` enables a `ContinuousSpatial` hash
  grid (`src/sim/spatial.ts`) over positions before spawning. Every position
  change MUST go through `world.move` (see `stepBy` in `movement.ts`), or the
  index goes stale. Neighbour queries (share, mate search, click-select) use
  `world.spatial.queryRect`.
- **Single death path:** kill creatures only via `killCreature` (`src/sim/kill.ts`),
  never a bare `world.queueDestroy`. It dedupes per tick via `ctx.dying`, detaches
  the dead from partners' `Bonds` and starts their grief. Bonds stay symmetric
  (`addBond` links and evicts both sides), so they hold only living ids. Dying
  creatures stay in stores until `world.endOfTick()`; later systems must skip
  `ctx.dying`. Never read a live `.size` mid-tick for a budget/cap
  (known engine trap).

## Invariants

- `src/sim/**` stays DOM-free (headless-testable). DOM lives only in
  `render/`, `ui/`, `main.tsx`.
- New systems register in `src/sim/systems/index.ts` (`SYSTEMS`) with correct
  `runAfter`.
- Shared sim tunables live in `src/config.ts`; per-species numbers live in the
  species record (`src/sim/species/*.ts`). UI-only constants stay local to their
  module.
- tsconfig bans TS enums, namespaces, and constructor parameter properties
  (`erasableSyntaxOnly`); type-only imports must be `import type`.
- **Persistence (`src/ui/persistence.ts`) is UNVERSIONED and has NO migration
  until the app ships.** The whole UI save lives in one `lifesim.state` blob; a
  missing/corrupt/partial blob just resets to defaults. Do NOT add versioning,
  backward-compat, or a migration step while pre-production. When a real
  release exists and save-shape changes matter, THEN add a `version` field and
  a migration path in the same change.
