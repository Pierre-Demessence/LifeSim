# Pair bonds & fidelity

Status: **built** (all stages: personality plumbing, bonds + fidelity, cohesion,
observability). Green — tsc, 61/61 tests, build; peer-reviewed per stage. Stages
1+2+5 committed (`21cd9e1`); stages 3+4 (cohesion) + the in-world partner link
awaiting commit + Pierre's playtest. Optional leftover: a
widow-re-pair-after-grieving test.

The first slice of roadmap **step 8** (relationships → families), pulled early to
fix a concrete problem: family trees are a mess because reproduction ignores any
past pairing — a creature breeds with whoever is nearest and fertile, so one early
human fathered seven children with seven different partners. This adds a
**persistent partner bond** plus the **personality** that governs how strongly a
creature sticks to it, so monogamous-leaning populations settle into stable pairs
(clean trees) while polygamy stays fully possible (we also simulate animals).

This is also two firsts:

- the **first time a personality axis is wired** (attributes are wired; personality
  is still declared-only in [`traits.ts`](../../src/sim/traits.ts)); and
- the first time personality feeds a **decision** — but only a *local* mate-choice
  roll, **not** the global decision loop, so it does **not** need the
  utility-weighted-decision keystone
  ([creature-data.md](../design/creature-data.md)) first.

## The crux: mating behaviour is two questions, not one

Pierre's own reasoning: "Loyalty" is the wrong single knob, because an *unfaithful*
partner is not someone who chose polygamy — it's someone who chose monogamy and
then broke it. That splits cleanly into **two independent dispositions**, each a
personality axis:

1. **Fidelity** — *once I have a partner, do I seek others?* High = I stop looking
   and re-mate with my existing partner; low = I keep taking new mates regardless.
   (The "cheating monogamist" is *low Fidelity* — nothing about preferring many.)
2. **Possessiveness** — *will I mate with someone who is already bonded to another?*
   High = I refuse a taken partner (I want them to myself); low = I don't mind
   sharing.

Both are defined **sex-neutrally**; the historical asymmetry Pierre wants is just a
different **starting median per sex/species**, never hardcoded logic.

### Why not name the axes Polygyny / Polyandry

Because those are *population-level outcomes*, and they **emerge** from the two
axes above rather than needing to be modelled directly:

| Arrangement | How it emerges from the two axes |
| --- | --- |
| **Monogamy** | Everyone high Fidelity → nobody seeks beyond the first bond. |
| **Polygyny** (one male, many females) | Males low Fidelity (want more) + females low Possessiveness (accept an already-mated male). Each wife can still be high-Fidelity herself. |
| **Polyandry** (one female, many males) | Females low Fidelity + males low Possessiveness. |
| **Free-for-all** (primate-style) | Everyone low Fidelity. |

The "men historically took multiple wives more than the reverse" asymmetry is
reproduced by setting, say, a slightly lower male Fidelity median and/or lower
female Possessiveness median — as tunable per-sex data, while the simulation stays
free to evolve any arrangement. Faithful birds vs. free-for-all primates is just a
tight species cap on Fidelity.

### Why not a general "Loyalty"

A general *loyalty to the group* (betraying the tribe, deserting) is a **different**
future axis and must not be conflated with mate fidelity (Pierre's point). It is
listed under Deferred, not built here.

## Data model

### Personality axes (schema)

Add two axes to the `Personality` catalog in
[`traits.ts`](../../src/sim/traits.ts) (bipolar `0..1`, named by the `1` pole like
the rest):

- `Fidelity` — 0 = promiscuous ↔ 1 = faithful.
- `Possessiveness` — 0 = sharing ↔ 1 = possessive.

`PERSONALITY_COUNT` grows accordingly. The other five general axes stay
declared-only; only these two get read this milestone.

### Allocating the personality array (first time)

Personality has been declared but never allocated. This milestone adds
`PersonalityDef` (`Float32Array`, length `PERSONALITY_COUNT`) in
[`components.ts`](../../src/sim/components.ts), allocated + sampled at spawn like
`AttributesDef`:

- **Sampling:** per-axis `sampleTrait(rng, PERSONALITY_DISTRIBUTION, tuning)` with
  optional per-species median/caps (the `personality` field already on each
  `Species` record, neutral today).
- **Decorrelated rng:** draw personality on a **dedicated stream** (e.g.
  `seed+5`) so adding it does **not** perturb the existing spawn/needs (`seed+1`),
  attribute (`seed+3`) or life-mutation (`seed+4`) streams — existing seeds
  reproduce.
- **Inheritance:** on birth, child personality = parent blend + small seeded
  mutation on the life rng (`seed+4`), mirroring attribute inheritance in
  [`reproduction.ts`](../../src/sim/systems/reproduction.ts). Faithful parents tend
  to faithful children; species caps bound the drift.
- **Hash:** fold personality into the state hash
  ([`hash.ts`](../../src/sim/hash.ts)) so determinism covers it (floats,
  ascending-id, same as needs).

### The bond: a persistent multi-bond set

Add a `BondsDef` component — a small `Set<number>` of partner ids per creature,
capped at `BOND_MAX` (evict oldest on overflow), modelled on the existing
`MemoryDef` set (insertion-order deterministic). The existing `mateId` on `Life`
stays exactly as-is (the father of the *current* pregnancy, cleared at birth); the
bond set is the **persistent** relationship that "faithful" re-mates with and that
cohesion steers toward.

**Why a set, not a single field:** a harem holder must be able to *actively
re-seek* all of its partners, not merely be sought by them. With a single field the
holder only remembers its last mate; the set lets the algorithm below always prefer
*any* reachable existing bond. Most creatures hold 0–2 bonds, so it stays tiny.

Also add `grievingUntilTick` to `Life` (−1 = not grieving): set when a bonded
partner dies, it suppresses **new**-bond formation for a per-species span (humans
≈ 1 year, animals short/none). Founders start with an empty bond set, so the first
generation pairs up freely and then **sticks** — the direct fix for "seven
children, seven partners."

Fold bond ids (sorted, deterministic) and `grievingUntilTick` into the state hash.

## Mate selection rework

All in [`reproduction.ts`](../../src/sim/systems/reproduction.ts), reusing the
existing single-chosen-mate + single-roll pattern that `kinAvoidance` already
uses (keeps rng draws minimal and deterministic — **one** extra draw, on the
already-deterministic ascending-id path):

When fertile female **F** looks for a mate:

1. **Prefer an existing bond.** Among reachable eligible males, if any is already
   in F's bond set, pick the nearest such partner and re-mate. This fires
   regardless of Fidelity — re-mating with an established partner is always the
   preferred move — so it keeps both faithful couples *and* a harem holder's
   existing harem reproducing (and, with cohesion below, clustered).
2. **Otherwise consider a new bond.** If no existing bond is reachable, F may form
   a **new** bond, with probability ≈ `1 − F.Fidelity` (faithful F declines and
   waits; promiscuous F proceeds) — and not at all while `grievingUntilTick` is
   active. If proceeding, find the nearest eligible male, then apply **one**
   acceptance roll before accepting him:
   - if that male already has bonds of his own, reject with a probability
     combining **F's Possessiveness** (F dislikes a taken male) and **his
     Fidelity** (a faithful bonded male won't stray) — reject → skip this attempt;
   - the existing `kinAvoidance` roll still applies (sequenced after, same rng).
3. **On conception**, add the pairing to **both** bond sets (F and M).

So `Fidelity` gates **new-bond formation** (a faithful creature forms one bond and
then almost never fires step 2 again → monogamy; a promiscuous one keeps adding
bonds → a growing harem), while **existing bonds are always preferred** in step 1.
A **dead** partner is pruned from the set (a widow re-pairs after grieving).

Determinism: `findMate` gains rng draws, but only on the deterministic
ascending-id iteration and only for the single chosen mate, so the state-hash test
still holds. Rolling **per candidate** (skip a taken male to find an untaken one
further away) is a deferred refinement — MVP declines the attempt instead.

## Bond cohesion (why fidelity needs it)

Fidelity is **self-defeating on its own**: nothing today stops a bonded pair from
wandering to opposite ends of the map, after which a faithful partner keeps
skipping step 2 forever, waiting for a mate it can never reach — the faithful
sub-population quietly stops breeding. The fix is also the **first seed of
grouping**: bonded creatures tend to stay near each other.

Cohesion must obey the **no-omniscience** pillar ([vision.md](../vision.md)): a
creature does **not** know its partner's true position. Instead it remembers the
last place it *saw* each bonded individual — the exact memory-of-place mechanic
already used for water/food (the sight system fills memory; proximity sharing
spreads it). This reuses the knowledge-based-navigation machinery (Layer 2), so it
is architecturally consistent, not a new subsystem.

- **Bond-position memory:** per creature, a small map `bonded id → (last-seen tile,
  tick)` for its mate-bonds and, while young, its parents (`motherId`/`fatherId`).
  Seeded at bonding/birth (they are co-located then), refreshed by the **sight**
  system whenever a bonded individual falls inside the FoV disc, and spread by
  gossip below. Bounded (bonds are capped + two parents), so it stays tiny.
- **Cohesion steering** in [`movement.ts`](../../src/sim/systems/movement.ts), on
  the idle/wander branch only — an **unmet need always wins** (cohesion never
  overrides `Seek`/`Recover`). If the nearest bonded individual's last-known
  position is beyond a comfort distance, bias the wander step toward it instead of
  random wander. The remembered position may be **stale** — the creature walks
  there, may not find them, and re-plans (same as a remembered bush that is gone).
  Never omniscient. Young children likewise drift toward a parent's last-known
  position, so offspring cluster into family.
- **Gossip (shared only among co-bonded):** when the **share** system runs between
  two nearby creatures, they exchange the last-known position of any individual `X`
  they are *both* bonded to, keeping the fresher (higher-tick) entry. A wife does
  not tell her husband where her father is — he is not bonded to her father, so he
  never receives it. Emergent payoff: because families cluster, a creature that
  drifts a little tends to meet relatives who share a bond and can point it back —
  the family **self-heals** its cohesion through gossip.

Cheap (a steering vector toward a remembered position, no pathfinding),
deterministic, and rides the existing navigation seam. Strength and comfort
distance are per-species knobs — tight for pair-bonders, loose or off for roamers.
This is the one piece that touches movement, so it carries the most interaction
risk (it competes with explore-when-nothing-known) and can be staged behind the
bond/fidelity work.

## Species & sex tuning

- **Species caps** on Fidelity/Possessiveness give the range Pierre wants: birds
  ≈ capped-faithful, primates ≈ capped-promiscuous, humans wide-open. Tuned as the
  `personality` field on each `Species` record.
- **Per-sex medians (from the start).** The historical asymmetry is reproduced
  without hardcoding sex roles — e.g. a slightly lower male Fidelity median and/or
  lower female Possessiveness median. Today trait tuning is per-species only, so
  this adds a small hook: the species `personality` tuning may carry a per-sex
  median (or median delta) for an axis, applied at spawn from the creature's sex.
- **Per-species grieving cooldown** (`grievingDays` on the species repro data):
  humans ≈ 1 year, most animals short or zero.
- **Per-species cohesion** strength + comfort distance (tight for pair-bonders,
  loose/off for roamers).

## Observability (the cardinal rule)

Every wired axis must be visible, or it failed the observability rule:

- **Inspect panel:** show the creature's personality values (at least Fidelity &
  Possessiveness) and its current **Partners: #id, #id…** (or "none"). This is what
  makes "why did these two pair" legible.
- **Event + ticker:** emit a `Bonded` event when a *new* bond forms (distinct from
  `Born`) so the ticker shows pairings.
- **Render (nice-to-have):** draw a thin link between the selected creature and its
  bonded partners, like the remembered-tiles overlay — instantly shows pairs vs.
  harems (and families clustering, once cohesion is in).

## Build order

- [x] `Fidelity` + `Possessiveness` added to `Personality` in `traits.ts`
  (+`PERSONALITY_NAMES` for the inspect panel).
- [x] `PersonalityDef` component; allocate + sample at spawn on a decorrelated rng
  (`seed+5`); species caps honoured. *(Per-sex medians land in stage 2 with the
  reproduction tuning, where they are observable/testable.)*
- [x] Personality inheritance (parent blend + mutation) at birth.
- [x] Fold personality into the state hash; determinism test still green.
- [x] `BondsDef` capped set + `Life.grievingUntilTick`; empty for founders; add
  both ways on conception; prune dead partners; set grieving on partner death.
- [x] `findMate` rework: prefer-existing-bond → else Fidelity-gated new bond +
  Possessiveness acceptance roll; keep `kinAvoidance`.
- [x] Per-sex + per-species tuning: human faithful-leaning medians + mild
  asymmetry + 1-year grieving; deer promiscuous.
- [x] Bond-position memory (`bonded id → last-seen tile`, mate-bonds +
  young-child parents); seeded at bonding/birth; refreshed by the **sight** system;
  co-bonded **gossip** in the **share** system (fill-missing).
- [x] Bond cohesion in `decision.ts` (steer the idle wander target toward a bonded
  individual's last-known position; need always wins; young child → parent);
  per-species comfort distance (human 4, deer free-roaming).
- [x] `Bonded` event emitted on new-bond formation + a ticker line.
- [x] Inspect panel: personality values + current partners; also reads **dead**
  creatures from the genealogy record, and a genealogy-node / partner click
  **re-focuses the whole app**.
- [x] Population **personality-trends** chart (mean per axis over time, per
  species; the general axes hidden by default).
- [x] In-world render link between a selected creature and its living partners.
- [~] Tests: determinism holds (existing test, now covering kin memory); mothers
  re-mate with the same partner and multi-partner mothers still occur; bonds wire
  both ways; **cohesion keeps bonded pairs together** (mean distance ≈9 tiles).
  *(Widow re-pair-after-grieving test still to add.)*
- [x] Docs: `features.md` rows, `creature-data.md` (personality → first two axes
  wired). *(`codebase.md` update pending the memory/cohesion stages.)*

## Deferred

- **Per-candidate search** in `findMate` (skip a taken male for an untaken one
  further away) instead of declining the attempt.
- **General group Loyalty** (desertion, betrayal) — a *separate* future axis, not
  mate fidelity.
- **Mate-guarding / jealousy conflict** — possessive creatures acting against a
  rival (needs the conflict layer, step 8.5).
- **Opinions / relationship graph** (higher opinion of kin, help/avoid-harming
  family) — the broader step-8 payoff this bond is the seed of.
- **Utility-weighted decision integration** — once the decision keystone lands,
  bond/family can tilt the main action scoring, not just mate choice.

## Settled with Pierre

- **Two axes** (`Fidelity` + `Possessiveness`) — the full model.
- **Sex asymmetry from the start** — per-sex medians on the personality tuning.
- **Grieving cooldown** — small and **per-species** (humans ≈ 1 year, animals
  short/none); a widow re-pairs only after it.
- **Multi-bond set** now (not a single field) — so a harem holder actively
  re-seeks all its partners, not just its last.
- **Bond cohesion** is in scope — fidelity backfires without it, and it is the
  first seed of grouping. It is **memory-based, not omniscient**: a creature steers
  toward each bonded individual's **last-known position** (filled by sight, spread
  by gossip among co-bonded creatures), reusing the knowledge-nav machinery.
  Covers **young children → parent** too, and an **unmet need always overrides**
  cohesion.

## Resolved

All open questions are settled: two axes; sex asymmetry from the start; per-species
grieving; multi-bond set; cohesion in scope, **memory-based (no omniscience)** with
co-bonded gossip, covering young-child → parent, with an unmet need always taking
precedence over cohesion.
