# Step 3 — Knowledge-based navigation & spatial infrastructure

Status: **done** — Layers 1 (spatial index) and 2a/2b (field of view, bounded
memory, proximity sharing) built, tested and peer-reviewed. Layer 3
is deferred: obstacle routing lives in [roadmap](../../roadmap.md) step 7, and
directed exploration plus towns-as-sharing-entities in
[ideas.md](../../ideas.md).

Realizes roadmap [step 3](../../roadmap.md) and its **spatial-index + A\* gate**,
and the **no-omniscience rule** from [vision.md](../../vision.md). Today navigation
is omniscient: a thirsty creature instantly knows the nearest water via a
map-wide flow-field, and food is found by re-flooding the **whole map** every
few ticks. This work replaces that with *creatures navigating off what they have
personally seen and remembered*, and lays the spatial plumbing the social layer
will later need.

The [creature-core work](tier-a-creature-core.md) already left the hook: the
`Seek` branch in [movement.ts](../../../src/sim/systems/movement.ts) routes through
a per-species **satisfier**, so swapping omniscient targets for
remembered-target navigation is a contained change, not a rewrite.

---

## The design in one sentence

Creatures (and, later, towns) are entities that carry a **remembered map of
things they have seen**; they navigate toward the nearest thing they remember,
**explore** when they remember nothing useful, and **merge memories** with nearby
same-team entities — with the details tuned per species.

## Two kinds of knowledge (they cost very differently)

- **Memory of *things*** (water spots, food, later other creatures) — a short
  per-creature list of `thing → coordinate`, remembered *as last seen*. A dozen
  entries per creature; per-individual is cheap. **This is Layer 2.**
- **Memory of the *land*** (which tiles are passable; where the river is) — a
  per-tile picture used by a real obstacle-routing pathfinder. Per-individual
  this is a full map-photocopy per creature (hundreds of MB at thousands of
  creatures), so it is stored **per team**, not per individual, and is deferred
  to **Layer 3** (it only matters once A\* exists to detour *with*).

Both are "remember as last seen": a creature may walk to remembered fruit and
find it eaten; a team may believe a river is impassable and take the long detour,
unaware someone built a bridge — learning the truth only on arrival.

---

## Build order

### Layer 1 — Spatial index (invisible plumbing)

- [x] Enable the engine's spatial hash grid over creature positions (opt-in
      today; M1 deliberately skipped it).
- [x] Switch movement from direct position writes to `world.move` (or explicit
      grid-sync) so the index cannot go stale — the invariant flagged in repo
      memory.
- [x] Replace the linear click-select scan with a grid neighbourhood query.
- [x] Keep grid iteration in deterministic (ascending-id) order; state-hash test
      stays green.

*Visible change: none. Unlocks "who is near me?" cheaply for Layer 2 and the
later social layer.*

### Layer 2 — Field of view + remembered *things* (the visible payoff)

**2a (built):**

- [x] **Sight**: each creature reveals resources within a per-species sight
      radius (`SIGHT_RADIUS` = 6, deer 7) every `SIGHT_SCAN_TICKS` = 5 ticks.
- [x] **Memory of things**: a per-creature `Memory` component of remembered
      water + food tile indices, never forgotten (revisit if it grows too large).
- [x] **Navigate toward the nearest remembered thing** that satisfies the active
      need; on arrival, verify and update memory (eaten bush → drop it, re-plan).
      The goal tile is cached on the brain so nearest-search runs only on
      (re)selection, not every tick.
- [x] **Explore** when no useful memory exists. v1 reuses the existing random
      wander (blank-slate start; survival tests pass at the chosen sight). A
      *directed* frontier explore is deferred (see open questions).
- [x] **Proximity sharing** (Layer 2b, built): on a `SHARE_TICKS` cadence, nearby
      same-species creatures merge memory `Set`s via the spatial grid (`shareRadius`
      per species). Each unordered pair merges once (lower id initiates), capped at
      `SHARE_MAX_PARTNERS` per creature; gossip spreads the rest over ticks. One
      mechanism — a town will later share the same way as an immobile entity.
- [x] **Inspect overlay**: clicking a creature shows counts of known water/food
      and plots its remembered tiles on the map (its world-as-believed).
- [x] Retire the whole-map periodic food flow-field — navigation is now
      memory-driven; `computeFoodFlow` removed (`computeWaterFlow` kept only for
      water-reachable spawn selection). Perf win: the 15-tick full-map BFS is gone.

*Visible change: creatures explore, discover, cluster toward found resources,
sometimes make futile trips; you can watch one individual's knowledge.*

### Layer 3 — Terrain memory + A\* for moving targets (deferred, not in this plan)

Tracked in [roadmap](../../roadmap.md) step 7, which introduces the first moving
target:

- Per-**team** discovered-terrain map (remembered as last seen) as the input to
  obstacle-routing.
- A\* (with a per-tick path budget + cache) for routing to a *single moving*
  target (fleeing prey, a chosen enemy). JPS only if profiling shows A\* is hot.

---

## Locked decisions

- **Build 1 → 2, defer 3.** Layer 1 is safe plumbing; Layer 2 is the payoff;
  Layer 3 has no consumer until animals.
- **Memory of *things* is per-individual; memory of *land* is per-team.** Purely a
  memory-cost split — per-individual terrain memory does not scale.
- **One sharing mechanism.** Creatures and (later) towns are entities with a
  remembered map; nearby same-team entities merge. A **town is just an immobile
  entity** that merges with passers-by — no separate "centralization" system.
- **Per-species knobs, not per-species code.** Sight radius, share radius, and
  (later) centralization are fields on the existing Species data record,
  consistent with "species = data, not class."
- **Bounded memory (nearest N).** Each creature keeps at most `MEMORY_MAX` (16)
  tiles per kind — the nearest to itself; farther/older ones are evicted. Started
  as "never forget", but proximity-sharing + never-forget balloons memory toward
  "every discovered tile", so it is capped (navigation only needs the closest
  known resource). Stale food is still forgotten on contact.
- **Walk-toward-remembered, not global flow-field, in the common case.** Route
  around obstacles by local bump-and-reroute (already how movement handles
  blocked steps) until A\* lands in Layer 3.
- **A\* deferred to animals.** Nothing today routes to a moving target.

---

## Open questions (to settle during the write-up / build)

Exploration strategy and starvation tuning remain open; they are deferred to
the *Directed exploration* entry in [ideas.md](../../ideas.md).

- **Exploration strategy**: random directed wander, head toward the nearest
  unexplored frontier, or a cheap curiosity heuristic? Affects starvation risk.
- **Starvation tuning**: an unlucky explorer must not just die — sight radius,
  starting memories, and explore aggressiveness need balancing.
- **Memory representation** *(2a: settled)*: per-creature `Set<number>` of tile
  indices, one for water and one for food (O(1) dedup/removal). The merge cost
  when two creatures meet (Layer 2b) is bounded to nearby pairs by the
  neighbourhood grid.
- **Reveal cadence**: every tick vs every N ticks; how sight interacts with the
  spatial grid (reveal resources vs. reveal other creatures).
- **Confirm the terrain-memory-per-team call** (vs. Pierre's original
  per-individual framing) — recommended for memory cost, flagged for veto.

---

## Notes

- **Perf**: flooding a guidance field from a *handful* of discovered tiles — or
  skipping the field entirely and stepping toward the nearest remembered point —
  is cheaper than today's whole-map food re-flood every 15 ticks, which repo
  memory flags as the current fixed hotspot. The vision change and the perf win
  point the same way.
- **Determinism**: field-of-view reveal, grid neighbourhood iteration, and memory
  merges must run in a fixed (ascending-id) order to keep the state-hash test in
  `test/determinism.test.ts` green. (`Set` iteration is insertion order, so
  memory-driven decisions stay deterministic.)
- **Deferred perf (backlog)**: resolved for now — `nearestTile` scans a creature's
  remembered set, which is capped at `MEMORY_MAX` (16), so it is O(16). Two perf
  fixes shipped after the 7k-creature playtest showed periodic freezes: (1)
  **stagger** sight + share by `(tick + id) % period` so per-tick cost spreads
  evenly instead of spiking when all creatures fire on the same tick; (2) the
  memory **cap** above, which also bounds share-merge cost. Measured ~15 ms/tick
  at 7000 creatures headless (within the 10 Hz budget).
- **Seam**: the `Satisfier` switch in `movement.ts` is where remembered-target
  navigation plugs in; `decision.ts` already chooses the active need.
