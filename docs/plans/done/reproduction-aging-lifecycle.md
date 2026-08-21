# Step 4 — Reproduction, aging & life-cycle

Status: **built.** tsc clean, 48/48 tests (incl. new lifecycle suite: determinism
with reproduction, Hellin, Gompertz fit, old-age death, sustained population),
build OK. Awaiting Pierre's playtest.

Realizes roadmap [step 4](../roadmap.md). Adds the generational layer: creatures
age, mature, reproduce (passing traits to offspring), and die of old age. This is
the first place the genetics designed in
[design/creature-data.md](../design/creature-data.md) actually runs, and it
unlocks the whole social-history layer (roadmap step 8) — no generations, no
families or feuds.

## The design in one sentence

Two mature creatures of **opposite sex** that are near each other and **well-fed**
conceive; after a species **gestation period** the mother bears one or more
offspring (multiples via Hellin's law) that **inherit a blend of both parents'
attributes** (plus a small mutation). Every creature ages on a **dedicated aging
clock**, and natural death is an **age-rising mortality hazard** (Gompertz) rather
than a fixed lifespan — so most die around a species' typical age but rare
individuals reach epic ages. All tuned **per species**.

## Key decisions (settled in brainstorm)

- **No anti-extinction safeguard.** Extinction is legitimate feedback about tuning.
  The regulator is *surplus-gated* reproduction (below): population tracks the
  world's carrying capacity on its own. We add extinction **observability** (a
  "last of a species" / population-crash event) — an observation, never an
  intervention. An immigration/respawn knob is *parked* (default off) for anyone
  who later wants a never-empty sandbox.
- **Reproduction is proximity two-parent, sexed, with gestation.** A birth needs a
  mature **male + female** of the same species near each other, both well-fed and
  off-cooldown. Conception makes the **mother pregnant**; after a species
  **gestation period** she bears the offspring **near herself** (the father may be
  far by then), then enters a post-birth cooldown. A pregnant mother cannot conceive
  again. This reuses the existing proximity machinery
  ([share.ts](../../src/sim/systems/share.ts) already queries same-species
  neighbours) and gives real **mother/father parentage** (surfaced in the `Born`
  event now; a persistent kinship component waits for step 8) **without** building
  mate-seeking — the deferred moving-target navigation (roadmap step 3, Layer 3).
- **Inheritance is blend-plus-mutation.** Offspring attributes = a blend of both
  parents' attribute vectors + a small seeded mutation, drawn on a **dedicated
  deterministic rng stream** (like the existing `attrRng` at `seed+3`) so birth
  rolls do not shift the spawn/needs streams. Personality is declared-but-unwired,
  so it simply does not inherit yet. A richer gene model (genotype vs phenotype,
  dominant/recessive, linked genes) is parked in [ideas.md](../ideas.md).

## The timescale model (the crux)

A creature's needs cycle in **hours** while its life spans **decades** — a ratio
of roughly 1:30,000. No single playback speed can show both the daily rhythm and
the lifespan at a watchable pace; you switch speed to switch scale (watch a
heartbeat in seconds, a glacier in a time-lapse). Brute-forcing it with more ticks
per year also hits the TPS/perf ceiling.

**Resolution — decouple the two clocks.** Needs stay tuned for on-screen *rhythm*
(≈ today's pace; treat them as an abstract *metabolism rate*, not "meals per day").
Aging gets **one independent, configurable dial**, `TICKS_PER_YEAR`, chosen purely
for a watchable generational pace. Age is displayed in **years** (the only time
unit the viewer sees); no hour/day calendar is exposed (a day-night *visual* can
come later as pure ambience, on its own cycle). The only casualty is
"meals-per-year", which is biologically absurd but **never surfaced** — the viewer
judges behaviour by rhythm and age by the number, through different channels, so
the mismatch costs nothing.

- **Two clocks, kept separate:** `SIM_HZ` (real ticks computed per real second =
  pacing/perf, unchanged at 10) vs `TICKS_PER_YEAR` (in-sim years, the aging dial).
  The speed multiplier scales the former.
- **Chosen dial:** `TICKS_PER_YEAR ≈ 700` ("fast dynasties"). At `SIM_HZ = 10`: one
  in-sim year ≈ 70 s at 1× / ~9 s at 8×; a full ~72-year human life ≈ 84 min at 1×
  / ~10.5 min at 8×; adulthood (18) ≈ 2.6 min at 8×. Slow = watch behaviour, fast =
  watch dynasties, and a year costs only ~700 ticks so generations never need
  insane TPS.

## Per-species tuning (proposed — under discussion)

Most life-cycle numbers live on the `Species` record, like the existing needs and
attribute tables. Deer are short-lived, mature fast, and breed often; humans are
the opposite.

### Reproduction — strategy: `singleton` (both current species)

Reproduction config is a **per-species tagged strategy**, so future animals slot in
without reworking the system:

- **`singleton`** (human, deer) — normally one offspring; multiples follow
  **Hellin's law**: with a single `twinRate` *p*, P(≥2) = *p*, P(≥3) = *p²*,
  P(≥4) = *p³* … (roll: `count = 1; while (rng() < p) count++`). One knob per
  species reproduces the documented human twin/triplet/quad rates.
- **`litter`** *(declared, not built)* — a mean litter size + spread for animals
  that bear many at once (wolves, rabbits).
- **`clutch`** *(future)* — egg-layers: clutch size + **incubation** replacing
  gestation.

| Field (real units → ticks) | Human | Deer (Red Deer) |
| --- | --- | --- |
| maturity age | 18 yr | 2 yr |
| female breeding cutoff (menopause) | 50 yr | — (none) |
| gestation | 270 days (9 mo) | 250 days |
| post-birth cooldown | 730 days (2 yr) | 90 days |
| `twinRate` *p* (Hellin) | 0.03 → triplets ≈0.09%, quads ≈0.0027% | ~0.01 (very rare twins) |
| surplus to conceive | needs above a shared default (~60% of `NEEDS_MAX`) | same |

Males have no breeding cutoff (they breed until natural death; future **old-age
maluses** — falling energy/attractiveness — will taper it). For now conception has
**no needs cost** (surplus is a gate, not spent) and gestation has **no drawback on
the mother** — both are deferred hooks. Gestation/cooldown are authored in **days**,
maturity/menopause in **years**, all derived to ticks via `TICKS_PER_YEAR`.

### Aging & mortality — rising hazard, not a fixed lifespan

Natural death is a **Gompertz mortality hazard**: the chance of dying of old age
**rises with age**, checked every ~1 in-sim month (staggered by id, like
sight/share). This is the standard demographic law and it naturally produces a
**long thin tail** — most die near a species' typical age, a rare few reach epic
ages, with **no hard cap**. (This *replaces* a fixed rolled lifespan; need-death
stays separate and already exists.)

Each species authors the curve as **two real-life percentiles**; the Gompertz
parameters are fitted once at startup:

| Percentile | Human | Deer |
| --- | --- | --- |
| median (50% dead of old age by) | ~80 yr | ~12 yr |
| rare-max (99% by) | ~100 yr (→ ~1% reach 100) | ~18 yr |

Old-age death is cheap: one `exp` + one `rng` per creature per monthly check
(≈ negligible at thousands of agents); on death → `queueDestroy` + old-age `Died`
event. **Old stage** (for size/observability + future maluses) is a separate
per-species band (human ~55 yr, deer ~10 yr).

**Starting population** spawns with a spread of ages so breeding begins immediately;
the distribution shape (flat vs young-skewed pyramid) is a **config knob**.

## Stages (observable, mostly inert for now)

Stage is derived from age + species thresholds: **kid** (`age < maturity`),
**adult**, **old** (`age ≥ old-stage`). Kids cannot reproduce; the female
**menopause** cutoff stops female breeding at its own age. Otherwise kids and elders
do not yet behave differently — child-care, elder knowledge boosts, and **old-age
maluses** (declining energy/fertility that will taper male breeding) are deferred
(roadmap step 8 / [ideas.md](../ideas.md)).

## Performance valve (not a safeguard)

A global `MAX_POPULATION` config cap **suppresses new births** above it (never kills
a creature). This is a pure perf guard so a deer boom cannot blow past the ~thousands
budget — explicitly *not* anti-extinction. Per-species carrying capacity still
emerges from food.

## Observability (every field earns its keep)

- Inspect panel shows **age in years** and **stage**, plus reproduction state
  (cooldown / "too old to breed").
- Render scales creature **size by age** (small kid → full adult) so a young
  population reads at a glance.
- Events: a **`Born`** event (parents + child), old-age **`Died`**, and a
  population-crash / **last-of-species** event for the ticker.

## Data & determinism sketch

- Per-creature `sex` (0/1, rolled ~50/50 at spawn on its own rng stream).
- A `Life`/`Reproduction` component: `birthTick` (Uint32); `cooldownUntilTick`
  (Uint32); pregnancy state (`pregnantUntilTick`, `pendingOffspring`, `mateId`,
  cleared when not pregnant). Age is **derived** (`currentTick − birthTick`) — no
  per-tick write; **no** stored lifespan (mortality is the hazard roll).
- Reproduction runs on a cadence over the proximity query in ascending-id order;
  conception, the `twinRate`/Hellin roll, the gestation timer, and the Gompertz
  mortality roll all draw from the **dedicated birth rng stream** (e.g. `seed+4`)
  so they do not shift the spawn/needs/attribute streams; all folded into the
  state hash.
- New `Born` event (carries `motherId` + `fatherId` + count); new old-age `Died`
  cause.

## Build order (checklist)

- [x] Add `TICKS_PER_YEAR`, a `sex` field, and per-species reproduction
      (strategy/`twinRate`/maturity/menopause/gestation/cooldown) + mortality
      (two-percentile) config to the `Species` records (human + deer).
- [x] `Life` component (sex + birth/cooldown/pregnancy) + register; spawn rolls
      `sex` + `birthTick`; initial population gets a config-shaped spread of ages
      (`START_AGE_SKEW`).
- [x] Fit each species' **Gompertz** params from its two percentiles at startup
      (in [distribution.ts](../../src/sim/distribution.ts)); **mortality** system
      (monthly staggered hazard roll → `queueDestroy` + old-age `Died`); folded into hash.
- [x] **Reproduction** system: proximity, opposite-sex mature + surplus +
      off-cooldown → conceive (offspring count via Hellin, set gestation);
      **birth** at term spawns offspring near the mother with blended-plus-mutated
      attributes, sets cooldown, emits `Born` (mother/father).
- [x] `MAX_POPULATION` perf valve (suppress conception above cap).
- [x] Observability: age, stage, sex, pregnancy in inspect; size-by-age render;
      `Born` / old-age `Died` ticker + deaths-chart bucket.
- [x] Tests: determinism green; a reproduction integration test (sustained,
      ongoing births); Hellin + Gompertz maths tests.
- [x] Docs: roadmap step 4 ticked; [features.md](../features.md) row added;
      attributes-inherit noted in [creature-data.md](../design/creature-data.md);
      richer-gene-model, `litter`/`clutch`, old-age-maluses, and extinction-
      observability added to [ideas.md](../ideas.md).

## Decisions (resolved)

- **Perf cap is global** (`MAX_POPULATION`); per-species carrying capacity still
  emerges from food.
- **Starting ages are young-skewed** (`age = rareAge · rng^START_AGE_SKEW`,
  skew 2); the shape is a config knob (1 = uniform).
- **Mortality checks every ~in-sim month**, staggered by id.
- **A last-of-species / crash signal** is deferred to a small observability
  follow-up (idea logged); the mechanic itself needs no safeguard.
