# Milestone 1 — Foundation: map, wandering agents, needs, death

_Last updated: 2026-08-16 · Owner: Pierre_

Status: **complete** (2026-08-16) — playtest confirmed. Archived in
`docs/plans/done/`.

---

## Overarching vision (context — not this milestone)

An autonomous life simulation in the spirit of Dwarf Fortress / RimWorld / Song
of Syx, but simulation-first (no "game" layer yet). Long-term goals:

- Thousands of individually-simulated agents with needs (thirst, hunger, energy,
  later social).
- A tile map with terrain + resources (water, trees, stone) that agents gather.
- Agents build structures with effects (housing, storage, processing chains such
  as wheat → flour, tool crafting).
- Population dynamics: reproduction when resources allow, death from starvation
  and old age.
- Simulated animals (flee, fight back, hunt).
- Competing "teams" so their strategies can be compared.

**Governing constraint:** depth × count is a fixed compute budget. We keep the
per-agent per-tick hot loop tiny and push expensive work (pathfinding, world
scans) to "only occasionally", so we can hold thousands of agents.

### Locked decisions

- **Scale target:** 1,000–3,000 agents comfortable in V1; room to grow.
- **Engine:** reuse `@pierre/ecs` (sibling folder, `file:` dependency).
- **Determinism:** pragmatic — one seeded RNG, fixed system + iteration order.
  Not chasing bit-perfect cross-machine reproducibility (float caveat accepted).
- **Loop:** simulation at a fixed 10 ticks/sec, rendering at display rate
  (~60fps), fully decoupled.
- **Rendering:** Canvas2D to start, behind the engine's swappable `Renderer`
  interface. WebGL/WebGPU deferred until agent count demands it.

---

## Milestone 1 scope

A watchable, tunable sandbox: a terrain map, a single population of agents that
wander, get thirsty/hungry/tired, walk to water to drink, and die if a need
bottoms out — with tools to see *why* each agent is doing what it does.

### In scope

- Project scaffold (Vite + TypeScript, `@pierre/ecs` dependency, tsconfig, lint).
- Deterministic foundation: seeded RNG, fixed-timestep sim loop, stable ordering.
- 256×256 tile map: grass / water / dirt-stone / tree, deterministically generated.
- Agents with position + three satisfaction meters (thirst, hunger, energy).
- Utility-AI decision system (time-sliced): wander / seek water / drink / rest.
- Static water flow-field so "seek water" costs no per-agent pathfinding.
- Death when a meter stays empty past a grace period.
- Canvas2D rendering: static map cached to an offscreen buffer, agents drawn on
  top with view-culling; agent colour reflects current action.
- Debug/inspect UI: click an agent → needs bars + action + target + id; sim
  controls (pause / 1× / fast); tick counter, population count, FPS.

### Out of scope (later milestones)

- Food sources + eating (hunger loop closes in M2), general A* + path budget.
- Reproduction, aging, population growth (M3+).
- Storage, buildings, processing chains (M4+).
- Animals (M5+). Teams/factions and competition (M6+). Save/load UI.

---

## Design notes

### Determinism foundation

- A single seeded RNG (engine `rng` module) created from one seed constant. All
  random draws (map gen, spawn positions, wander direction) pull from it in a
  fixed order. **No `Math.random()` in sim code.**
- System order is fixed via the engine scheduler.
- When a decision consumes RNG while iterating agents, iterate in a **stable
  order** (by entity id), not raw `Map` iteration order, so destroy/respawn can't
  perturb the sequence.
- Validation hook: hash of world state at tick N should match across runs with
  the same seed (same machine).

### Simulation / render decoupling

- Fixed-timestep accumulator: run sim ticks at 10 Hz regardless of frame rate.
- Separate `requestAnimationFrame` render loop.
- Speed control scales ticks processed per real second (pause = 0, 1× = 10/s,
  fast = e.g. 40/s), with a max-ticks-per-frame cap to avoid spiral-of-death.

### Map

- `Uint8Array` terrain layer, one byte per tile (256×256 = 65,536 bytes).
- Tile kinds: Grass, Water, DirtStone, Tree. Water is drinkable; Tree/DirtStone
  are impassable obstacles.
- Deterministic generation (seeded): a few "lakes" (seed points flooded to a
  radius), grass elsewhere, scattered trees + dirt/stone patches. Simple and good
  enough; nicer noise can come later.

### Agents (components)

- `Position` (engine transform) — tile/world coordinates.
- `Needs` — `{ thirst, hunger, energy }`, each a 0–100 **satisfaction** meter
  (100 = full, 0 = critical). Meters decay downward each tick.
- `Brain` — `{ action, targetX, targetY, sinceEmptyTicks }`; action ∈
  `Wander | SeekWater | Drink | Rest | Idle`.
- Render colour is derived from `action` (no stored component needed).
- No team tag, no age in M1.

### Systems (fixed order, per sim tick)

1. **NeedsDecay** — decrement each meter by its per-tick rate (tunable constants).
2. **Decision (utility AI, time-sliced)** — when idle/arrived or every N ticks:
   score options from current needs (lowest meter wins, with thresholds), set
   `action` + target. Staggered so agents don't all re-decide on the same tick.
3. **Movement** — step toward target. `SeekWater` follows the precomputed static
   **water flow-field** (multi-source BFS distance-to-nearest-water, computed once
   at map-gen; each land tile stores the direction that steps closest to water).
   `Wander` steps in a seeded random direction. Obstacles (tree/stone) blocked.
4. **Drink** — when adjacent to water with `action = Drink`, refill thirst toward
   100 over a short duration.
5. **Rest** — when `action = Rest`, refill energy (in place for M1).
6. **Death** — a meter at 0 increments `sinceEmptyTicks`; past the grace period,
   `queueDestroy(agent)`. (No mid-tick `.size` budget reads in M1, so the
   deferred-destroy count trap does not apply here — noted for later milestones.)

### Rendering

- Render the static terrain once to an offscreen canvas; blit it each frame
  (re-render only if terrain changes — it doesn't in M1).
- Draw agents as small squares on top, view-culled to the camera rect.
- Camera: basic pan + zoom (engine `camera` module); default framing shows the
  whole map.

### Debug / inspect UI (HTML overlay)

- Click → spatial query for the agent under the cursor → side panel: id, action,
  target, and thirst/hunger/energy bars.
- Controls: pause / 1× / fast; live tick counter, population count, FPS readout.

---

## Task checklist

- [x] Read the real APIs of the engine modules we'll wire (`rng`, `tilemap`,
      `spatial`, `pathfinding`/flow-field helpers, `render-canvas2d`, `camera`,
      `tick`, `world`, `scheduler`) from their source/docs before coding — do not
      assume signatures.
- [x] Scaffold project: Vite + TypeScript, `@pierre/ecs` `file:` dependency,
      tsconfig (match Pierre's conventions: `erasableSyntaxOnly`,
      `verbatimModuleSyntax`, `import type`), eslint, `.gitignore`.
- [x] Deterministic core: seeded RNG wiring + fixed-timestep sim loop + speed
      control, with a state-hash validation check.
- [x] Map: terrain typed-array + deterministic generation + render-to-offscreen.
- [x] Water flow-field: multi-source BFS distance/direction field at map-gen.
- [x] Agent components + spawn (spawn N agents deterministically).
- [x] Systems: NeedsDecay → Decision → Movement → Drink → Rest → Death, in order.
- [x] Canvas2D rendering of map + culled agents, colour-by-action, camera pan/zoom.
- [x] Inspect UI + sim controls + counters (tick / population / FPS).
- [x] Validate: determinism + survival covered by tests; in-browser playtest
      confirmed smooth at the default population. (A strict 2,000-agent / 60fps
      measurement is deferred — revisit if a perf ceiling is needed.)
- [x] Create the baseline mandatory docs (README, `docs/INDEX.md`,
      `docs/tech-stack.md`, `docs/codebase.md`, `docs/features.md`,
      `docs/agent/README.md`) as the scaffold settles.
- [x] Peer-review pass (subagent, read-only) → fix findings → re-review to LGTM.

## Validation criteria

- Deterministic: two runs with the same seed produce the same state hash at a
  fixed tick (same machine).
- Performance: 1,000–3,000 agents simulate at 10 Hz without dropping render
  below ~60fps on the dev machine.
- Behaviour: agents wander, seek + drink water to recover thirst, and die when a
  need is starved past the grace period. All observable in the inspect UI.

## Open questions (can default; override anytime)

- Tick-to-clock mapping (how many ticks = one "day") — only matters once aging /
  day-night arrives (M3). Default: decide then.
- Map size — 256² for M1; revisit when pathfinding/animals arrive.
