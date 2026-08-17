# Milestone 2 — Food & eating: closing the hunger loop

_Last updated: 2026-08-16 · Owner: Pierre_

Status: **complete** (2026-08-16) — green (tsc + 5/5 tests + build), peer-reviewed
LGTM. Archived in `docs/plans/done/`.

Rationale for the key choices is grounded in
[docs/research/simulation-literature.md](../research/simulation-literature.md);
citations there.

---

## Goal

Give agents a third survivable need loop: they get hungry, walk to **forageable
food** that depletes and regrows, eat, and now **die of hunger** if they can't.
This makes food a finite, contested resource and introduces the first notion of
**carrying capacity** (how many agents the map's food can sustain) — the
groundwork for population dynamics in M3.

### In scope

- A **food resource layer** (separate from static terrain): forageable "bushes"
  on grass that hold an amount, deplete when eaten, and regrow on a timer.
- A **rebuilt multi-source food flow-field** ("distance-to-any-food"), refreshed
  on a fixed cadence — no per-agent pathfinding. (Research Theme 2 verdict.)
- Decision upgrade: choose the **most-urgent need** among thirst / hunger / energy
  (a small step toward utility scoring), adding `SeekFood`.
- New systems: `Eat` (consume + deplete + schedule regrow) and `Regrow`.
- Death: **hunger becomes lethal** (alongside thirst and energy).
- Rendering: a cheap **food overlay** on top of the static terrain blit + legend.

### Out of scope (later milestones)

- Reproduction, aging, population growth — **M3** (and with it the atto-fox /
  minimum-viable-population safeguards flagged in research Theme 4).
- General A* + path budget (kept for **M6** moving targets: fleeing animals).
- Food *types* / nutrition, cooking, storage, processing chains — **M4/M5**.
- Response-curve utility scoring — deferred; M2 uses most-urgent-need selection.

---

## Locked decisions (research-informed)

- **Food model:** forageable bushes that deplete + regrow (scarcity + competition),
  not abundant-static food.
- **Pathfinding to food:** periodically-rebuilt multi-source BFS flow-field, NOT
  per-agent A*. Food is "many static-at-any-instant sources," the exact case
  flow-fields win. (Red Blob "distance-to-any"; DF author's A*-is-the-bottleneck
  warning.)
- **Hunger lethal:** yes.
- **Carrying capacity is emergent + tunable:** bush density × regrow rate sets how
  many agents the map sustains; over-population → some starve (a *wanted* emergent
  behaviour to watch).

---

## Design notes

### Food layer (dynamic, separate from terrain)

- Keep the M1 terrain array **static** (so the cached terrain canvas stays valid).
- Add `FoodLayer { amount: Uint16Array; regrowAt: Int32Array }`, sized `MAP_W*MAP_H`.
  - `amount[t]` = units of food on tile `t` (0 = none/depleted).
  - `regrowAt[t]` = tick at which a depleted tile refills (`-1` when not pending).
- Map-gen: deterministically place bushes on a fraction of **grass** tiles (seeded
  RNG stream), each with `amount = BUSH_CAPACITY`.

### Food flow-field (rebuilt)

- `computeFoodFlow(terrain, food)` — multi-source BFS identical in shape to the
  water field, but **sources = passable tiles with `amount > 0`** (agents stand
  *on* the food to eat, so `dist == 0` means "eat here").
- Rebuild on a **fixed schedule** (`tick % FOOD_FLOW_REBUILD_TICKS === 0`) so it
  stays deterministic and cheap (one O(tiles) BFS every N ticks). No event-driven
  rebuilds in M2 (keeps determinism trivial).

### Decision (most-urgent need)

- Compute each need's urgency = `threshold - value` when below its seek threshold.
- Pick the **highest urgency** → `SeekWater` / `SeekFood` / `Rest`; if none is
  below threshold, `Wander`. (Ties broken by a fixed need order for determinism.)
- Still cheap, runs every tick, no world scans (targets come from flow-fields).

### Systems (fixed order)

`needsDecay → decision → movement → drink → eat → rest → regrow → death`

- **movement:** `SeekFood` follows the food flow-field (`dist==0` → `Eat`;
  `dist<0` → `Idle`; else step along `dir`).
- **eat (new):** if `Eat` and standing on a tile with `amount > 0`: `hunger +=
  EAT_RATE` (clamp), `amount -= EAT_CONSUME`; when `hunger` full → `Idle`; when a
  tile's `amount` reaches 0 → set `regrowAt = tick + FOOD_REGROW_TICKS`.
- **regrow (new):** tiles with `0 <= regrowAt <= tick` refill to `BUSH_CAPACITY`,
  `regrowAt = -1`. (Deterministic; can scan pending tiles or the whole layer.)
- **death:** now `thirst<=0 || hunger<=0 || energy<=0` past the grace period.

### Rendering

- Terrain blit unchanged. After it, draw a **food overlay**: for visible tiles
  with `amount > 0`, a small green mark (size/opacity optionally scaled by
  amount). Cull to the camera rect; cheap.
- Legend/inspect: `Eat`/`Seek food` actions already colour-coded via the action
  set; add food colour to the hint.

### Determinism

- Food placement, flow-field rebuild cadence, eating, and regrow are all
  deterministic. Extend `computeStateHash` to fold in a cheap **food-layer
  checksum** so the determinism test also covers food state.

---

## Task checklist

- [x] `FoodLayer` type + deterministic bush placement at map-gen.
- [x] `computeFoodFlow` (multi-source BFS) + fixed-cadence rebuild wiring.
- [x] Decision upgrade: most-urgent-need selection incl. `SeekFood`.
- [x] Movement: `SeekFood` follows the food flow-field.
- [x] `eat` system (consume + deplete + schedule regrow) and `rest` ordering.
- [x] `regrow` system.
- [x] Death: make hunger lethal.
- [x] Food overlay rendering + legend/inspect tweak.
- [x] Config: hunger decay/threshold/eat rates, bush density, capacity, regrow,
      rebuild cadence.
- [x] Extend state hash with a food-layer checksum.
- [x] Tests: same-seed determinism (incl. food), agents eat + survive, food
      depletes + regrows, and over-population → some starve (carrying capacity).
- [x] Update docs: `features.md` (M2), `codebase.md` (food module + new systems),
      repo memory; tick this checklist.
- [x] Peer-review pass (subagent, read-only) → fix → re-review to LGTM.

## Validation criteria

- Deterministic: same seed → identical state hash (agents + food) at a fixed tick.
- Behaviour: agents visibly seek + eat food and recover hunger; bushes deplete and
  regrow; with abundant food the population is stable, and when initial population
  exceeds the food's carrying capacity, some agents starve.
- Performance: still 1,000–3,000 agents at 10 Hz without dropping render ~60fps;
  periodic flow-field rebuild causes no visible hitch.

## Deferred to later (noted here so we don't lose it)

- **M3 reproduction must add anti-extinction safeguards** (minimum viable
  population, resource floors, birth-rate tuning) — discrete agents are subject to
  the "atto-fox" extinction effect (research Theme 4).
- **A\*/JPS** arrives with **M6** moving targets (fleeing prey), not for food.
