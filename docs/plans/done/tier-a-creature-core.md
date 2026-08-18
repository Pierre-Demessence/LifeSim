# Tier A — Creature core: the unified, data-driven creature model

Status: **built** (tsc clean, 16/16 tests, build OK, peer-reviewed LGTM) —
awaiting Pierre's playtest. Per-tick cost is dominated by the pre-existing M2
regrow full-map scan (creature systems are cheap: 50 vs 500 creatures ≈ equal);
a regrow-queue optimization is a future perf item, not part of this work.

Second half of roadmap [Tier A](../roadmap.md) and its **unified-creature-model
gate**: turn the single hardcoded human agent into a **creature whose species is
a data bundle**, so people and animals later run the *same* systems and differ
only by data. Proven now by adding one trivial herbivore.

---

## Goal

Today, "what needs exist", "how urgent each is", "what satisfies it", and "what
is lethal" are hardcoded inside the systems. This work moves all of that into a
**Species descriptor**, so the decay / decision / movement / recover / death
systems become generic loops that run every creature. A second species (a
grazing herbivore) exercises the model to prove it actually generalizes.

Two habits are seeded now so later tiers don't need a retrofit:

- **Events** (`died` / `ate` / `born`) emitted from the start for the future
  chronicle and statistics.
- A **navigation seam**: creatures pursue a *target resolved through a strategy*,
  not a hardcoded global flow-field — so swapping omniscient navigation for
  knowledge-based navigation (field-of-view + team map, per the no-omniscience
  rule) is a contained change in Tier B, not a rewrite.

### In scope

- **Species registry**: plain data records keyed by a numeric id; each creature
  carries a `speciesId` component and systems read parameters from the record.
- **Data-driven needs**: a `NeedType` const-object + fixed-length need slots per
  creature; the species supplies per-need decay / seek-threshold / recovery /
  lethality / satisfier.
- **Satisfier strategies**: the data-driven action-set — `DrinkAtWater`,
  `ForageBush`, `GrazeGround`, `RestInPlace` — behind a navigation seam.
- **Events**: a deterministic `ctx.events` list drained each tick; `died`,
  `ate`/`drank` emitted now, `born` reserved.
- **One proof herbivore** (a "deer"): different needs/speed/diet (grazes
  grassland, no bush foraging), wanders, dies — same substrate, different data.
- **Rename** `agent` → `creature` throughout.

### Out of scope (later tiers)

- **Field-of-view + team map** (knowledge-based navigation) — Tier B; this work
  only leaves the seam for it.
- **Reproduction / aging / life-cycle** — Tier B step 4 (`born` event reserved).
- **Predators / fleeing / moving-target A\*** — needs the spatial gate; the
  `GrazeGround` diet is the only new one now.
- **Temperature need** — Tier C (adding it later = one `NeedType` entry + species
  config, no system change — that is the point of this refactor).
- **Herding, relationships, tribes** — Tier D.

---

## Locked decisions

- **Refactor + one proof species.** A model proven only by the species it was
  extracted from looks validated but isn't; a second species on the same systems
  is the cheap proof that "differ by data" holds.
- **Data-driven need slots** (array indexed by `NeedType`) + per-species config,
  not a fixed `{thirst, hunger, energy}` struct. The decay / decision / death
  systems iterate active needs generically.
- **Species = numeric id + registry record** (serialization-friendly), not a
  parallel class per species and not a giant `if species === …` branch.
- **Emit events now** via a deterministic per-tick `ctx.events` list.
- **Navigation seam now, knowledge later.** Goals resolve through a satisfier
  strategy; the strategy currently reads the global flow-field, but movement
  never hardcodes need→flow-field.
- **Rename** `agent` → `creature`.

---

## Design notes

### Need slots (`NeedType`)

```ts
export const NeedType = { Thirst: 0, Hunger: 1, Energy: 2 } as const;
export const NEED_COUNT = 3;
```

The `Needs` component becomes a fixed-length `Float32Array(NEED_COUNT)` of
satisfaction values in `[0, NEEDS_MAX]`. A species that lacks a need sets its
decay to 0 and satisfier to `None`, so the generic loops simply never act on it.
Adding a need later (e.g. temperature comfort) is a new `NeedType` entry +
per-species config — no system rewrite.

### Species descriptor + registry (`src/sim/species.ts`, new)

```ts
export const Satisfier = {
  None: 0,
  DrinkAtWater: 1, // seek water flow-field, drink adjacent to water
  ForageBush: 2, //  seek food flow-field, eat a bush on the tile
  GrazeGround: 3, // graze while on a grassland tile (herbivore diet)
  RestInPlace: 4, // recover energy by staying put
} as const;

export interface NeedConfig {
  decay: number; //   per-tick decay
  seekAt: number; //  act once the value drops below this
  recover: number; // per-tick recovery at the satisfier
  lethal: boolean; // empty past the grace period kills
  satisfier: number; // how it is satisfied
}

export interface Species {
  readonly id: number;
  readonly name: string;
  readonly speed: number; //         tiles per tick
  readonly wanderRadius: number;
  readonly deathGraceTicks: number;
  readonly color: string; //         render tint
  readonly needs: readonly NeedConfig[]; // length NEED_COUNT
}

export const SpeciesId = { Human: 0, Deer: 1 } as const;
export const SPECIES: readonly Species[] = [HUMAN, DEER];
```

Each creature carries a `speciesId` numeric component; systems do
`SPECIES[speciesId]` to read parameters. `HUMAN` reproduces today's tuning
(thirst/hunger/energy, forage bushes). `DEER` proves generalization: faster,
grazes grassland for hunger (`GrazeGround`, no bush foraging), still drinks and
rests.

### Brain + generic systems

```ts
export const Action = { Idle: 0, Wander: 1, Seek: 2, Recover: 3 } as const;
interface Brain {
  action: ActionId;
  activeNeed: number; // NeedType being serviced, or -1
  targetX: number; targetY: number;
  sinceEmptyTicks: number;
}
```

- **needsDecay** — loop each creature's active needs, decay by
  `species.needs[k].decay`.
- **decision** — most-urgent active need below its `seekAt` wins (deterministic
  tie order by ascending `NeedType`); set `activeNeed` + `action = Seek` (or
  `Recover` for in-place satisfiers), else wander.
- **movement** — for a `Seek`, ask the satisfier strategy for the next step (the
  **navigation seam**): `DrinkAtWater` → water flow-field, `ForageBush` → food
  flow-field, `GrazeGround` → head to / graze on grassland, `RestInPlace` →
  straight to `Recover`. Arriving flips to `Recover`.
- **recover** (merges drink/rest, keeps eat/graze) — apply
  `species.needs[k].recover`; `ForageBush` also depletes the bush + schedules
  regrow; emit `ate`/`drank`; return to `Idle` when full.
- **death** — a creature dies if any *lethal* active need stays at 0 past
  `species.deathGraceTicks`; emit `died`.

### Events

```ts
export const EventType = { Died: 0, Ate: 1, Drank: 2, Born: 3 } as const;
export interface SimEvent { type: number; entity: number; tick: number; x: number; y: number }
```

`ctx.events` is cleared at the start of each `step`, systems push during the
tick (deterministic order: system order × ascending-id iteration), and the
simulation exposes a drain for future consumers. A test asserts a starvation
death emits a `Died` event.

### Rendering

Creatures are filled by **species color** (so humans and deer read at a glance);
the inspect panel still shows the current action + per-need bars labelled by
`NeedType`.

### Determinism

Need slots iterate by fixed `NeedType` index; events are produced in
system-order; species registry is static; herbivore spawn uses the seeded RNG.
The state hash folds the need array in `NeedType` order.

---

## Reuse impact / migration

- [src/sim/components.ts](../../src/sim/components.ts) — `NeedType`, `Needs`
  (Float32Array), new `Action` set, `Brain.activeNeed`, `SpeciesIdDef`,
  `CreatureTag`.
- [src/sim/species.ts](../../src/sim/species.ts) — **new**: `Species`, registry,
  HUMAN + DEER.
- systems — decay/decision/movement/consume/death rewritten as generic loops;
  `food.ts` eat becomes the `ForageBush` recover; add graze.
- [src/sim/simulation.ts](../../src/sim/simulation.ts) — spawn humans + deer with
  `speciesId`; init needs from species; `ctx.events`; drain.
- render/overlay/hash — species color, `NeedType`-labelled inspect, need-array
  hash.
- tests — update for the need array; add creature-model tests (two species run;
  deer grazes and survives; humans still survive; death emits an event).

---

## Subtasks

- [x] `NeedType` + need-slot `Needs` (Float32Array) in `components.ts`.
- [x] `src/sim/species.ts`: `Satisfier`, `NeedConfig`, `Species`, `SPECIES`
      registry (HUMAN + DEER), `SpeciesId`.
- [x] `Action` set + `Brain.activeNeed`; `SpeciesIdDef` + `CreatureTag`.
- [x] Rewrite needsDecay / decision as generic active-need loops.
- [x] Movement behind the satisfier navigation seam (water / food / graze / rest).
- [x] Recover system (merge drink/rest; keep bush eat; add graze); emit events.
- [x] Generic death from per-species lethal needs; emit `died`.
- [x] `ctx.events` + `sim.events`; wire clear-per-tick into the loop.
- [x] Spawn humans + deer; init needs from species (config for deer count).
- [x] Rename `agent` → `creature`; species-color rendering; species/need inspect.
- [x] Update hash + determinism test; add creature-model + event tests.
- [x] Validate: `npx tsc --noEmit`, `npm test` (16/16), `npm run build`; hand off.
- [x] Peer-review loop (subagent), fix findings (docs sync + Recover comment),
      re-review to LGTM.
