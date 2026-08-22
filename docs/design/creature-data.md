# Creature data model (design)

_The paper design for individual depth: every data **axis** a creature can carry,
how deep each one goes, how it plugs into a system, and which **toggle group** it
belongs to. This is design intent — most of it is **not implemented yet**.
Implemented creature data lives in [`src/sim/components.ts`](../../src/sim/components.ts)
and [`src/sim/species/`](../../src/sim/species/); committed features in
[features.md](../features.md); the ordered build order in [roadmap.md](../roadmap.md);
speculative mechanics in [ideas.md](../ideas.md)._

## Why this doc exists

LifeSim wants Dwarf-Fortress-grade individual depth (bodyparts, attributes,
personality) **and** thousands of agents. Those pull against each other. The
resolution is two ideas:

1. **Depth × count is a dial, not a fixed budget.** Heavy per-agent systems are
   independently toggleable. Turn them off to run thousands of shallow agents;
   turn them on to study hundreds of deep ones. (Reframes the "fixed budget" rule
   in [vision.md](../vision.md).)
2. **Design the whole taxonomy now; store a field only when a system reads it.**
   A data field with no reader is pure memory cost and zero emergence. This doc is
   the full map; implementation adds one axis at a time.

## Governing principles

- **Observability rule (unchanged).** A field is only worth storing if it changes
  a decision, movement, colour, or log entry the viewer can see. Corollary for
  this doc: **every attribute must surface in the inspect panel as a reason** —
  "foraging because: high hunger + forager aptitude + greedy" — or it failed the
  rule.
- **Depth = the deepest reader.** Store the coarse number the sim acts on, not the
  fine anatomy behind it. Big Five (5 numbers), not 50 facets, until a system
  reads facets. A dozen bodyparts, not individual toes.
- **Declare the taxonomy now; allocate when read.** Two separate costs.
  _Declaring_ an axis (a `const` object + union type + per-species range table, the
  way [`components.ts`](../../src/sim/components.ts) already declares `NeedType` /
  `Action` / `Satisfier`) is free at runtime and keeps the design refactor-visible
  so it is not forgotten. _Allocating_ a per-creature `Float32Array` and ticking a
  system is the cost that waits for a reader. Declare all of it; wire one axis at a
  time.
- **Capacities are the interface, substrate is private.** Systems read derived
  **capacities/aptitudes**, never raw parts. This is the seam that makes body
  detail toggleable: off → capacities default to 1.0; on → parts compute them.

## Toggle groups

Each group is a set of components + systems that can be enabled/disabled
together. Config-level toggle first (choose groups, rebuild); runtime toggle is a
later nice-to-have (needs lazy component init for already-spawned creatures).

| Group | Adds | Cost driver | Default at high pop |
| --- | --- | --- | --- |
| `attributes` | 6 stat multipliers | tiny (one array read) | on |
| `capacities` | ~8 derived multipliers | small | on (defaults 1.0) |
| `body` | bodyparts substrate + injury | medium (part→capacity recompute) | off |
| `personality` | 7 bipolar axes | medium (utility scoring) | off |
| `skills` | learn-by-doing aptitudes | small–medium | off |

## The axes

### 1. Body → capacities

Three pieces, so body layout is **per species** — a quadruped, a 2-armed human,
and a 4-armed human morph are all just different body plans over one catalog.
**Not** DF-depth: no toes, no tissue layers, no per-part temperature.

**Capacity catalog (global, 9).** The interface systems read — values in `[0,1]`,
each the product/min of the parts that provide it (Rimworld model):
`Consciousness`, `Sight`, `Hearing`, `Moving`, `Manipulation`, `Eating`,
`Talking`, `Breathing`, `BloodPumping`.

**Part-type catalog (global).** Every part type that can exist and the capacity it
feeds. New animal parts (Wing, Hoof, Tail…) are added here. `Smell`/`Digestion`
are named but deferred (no reader yet). A **structural** part provides no
capacity — it is a hit location whose destruction is lethal or disables the parts
it hosts; kept even while inert.

| Part type | Provides | Notes |
| --- | --- | --- |
| Brain | Consciousness | destruction lethal |
| Eye | Sight | paired → redundancy |
| Ear | Hearing | paired |
| Nose | _(Smell — deferred)_ | |
| Mouth | Eating, Talking | |
| Neck | structural | hosts head; destruction lethal |
| Torso | structural | hosts heart/lungs/stomach; destruction lethal |
| Heart | BloodPumping | destruction lethal |
| Lung | Breathing | paired |
| Stomach | _(Digestion — deferred)_ | |
| Arm | Manipulation | count varies (0 for hooved) |
| Leg | Moving | count varies (2 biped, 4 quadruped) |

**Body plan (per species / morph).** A `(part type → count)` list; this is what
makes species differ and enables morphs. Redundancy falls out of count.

| Species / morph | Body plan (beyond the shared core: Brain, Eye×2, Ear×2, Nose, Mouth, Neck, Torso, Heart, Lung×2, Stomach) |
| --- | --- |
| Human | Arm×2, Leg×2 |
| Deer (quadruped) | Arm×0, Leg×4 |
| Human — 4-arm morph (example) | Arm×4, Leg×2 |

**Plugs into (today):** `Sight` gates `sightRadius` in
[`sight.ts`](../../src/sim/systems/sight.ts); `Moving` scales `speed` in
[`movement.ts`](../../src/sim/systems/movement.ts); `Talking` gates `shareRadius`
in [`share.ts`](../../src/sim/systems/share.ts). "No eyes → can't navigate" is
observable with the existing sight system.

**Representation:** the body plan lives on the `Species` record (a `readonly
(part → count)` map); `capacities: Float32Array` (length 9) is cached per creature
and recomputed from the plan + per-part health only when a part changes. With the
`body` group off, capacities are all 1.0 and nothing writes them. Capacities ship
before the body substrate; substrate only pays once injury/aging/combat writes
parts.

### 2. Attributes

DF-style stat multipliers — the exact starting set is **6**, each mapped to a
system that already exists or is near. Expand toward DF's ~19 only as readers
appear.

| Attribute | Reads into |
| --- | --- |
| Strength | carry capacity, future combat |
| Agility | `speed` / dodge |
| Endurance | need decay rate, stamina |
| Intelligence | skill learn rate |
| Focus | task-switch resistance |
| Perception | effective `sightRadius` (with the `Sight` capacity) |

**Scale.** Integer `1..100` for every attribute and species — grounded and easy to
finetune.

**Distribution.** Values spawn from a **bell curve** (median common, extremes
rare). Two intuitive knobs shape it: `centerMass` (≈0.78 — the share landing near
the median) and `extremeMass` (≈0.004 — the share landing in _one_ extreme end
band, i.e. 0.4%; the opposite end is symmetric, so ~0.8% are extreme overall). Attributes and personality keep **separate** knob sets so they
tune apart. Per species, each trait may optionally shift its **median** and tighten
its **min/max caps** (deer Intelligence has a low median capped at 25).

**Representation:** `attributes: Uint16Array` (length 6). Schema in
[`traits.ts`](../../src/sim/traits.ts); per-species tuning is the `attributes`
field on each `Species` record (e.g. [`species/deer.ts`](../../src/sim/species/deer.ts));
drawn at spawn via `sampleTrait` in
[`distribution.ts`](../../src/sim/distribution.ts).

**Wired (first axis).** `AttributesDef` is allocated per creature and rolled at
spawn from a decorrelated genetics rng; `Agility` scales movement speed
([`movement.ts`](../../src/sim/systems/movement.ts)) so fast/slow individuals
visibly differ, and all six values show in the inspect panel. Attributes are
folded into the state hash, so the determinism guarantee covers them.

### 3. Personality (the "why did it do that" payoff)

The highest-emergence axis and the one that most needs a prerequisite. Modelled as
**bipolar axes**: one `0..1` float per axis, `0` and `1` are opposite poles (e.g.
`0` = totally disloyal, `1` = totally loyal). This collapses the earlier
Big-Five-plus-Values split into one flat, directly-readable set — Big Five stays
the academic backing; the sim reads named axes.

**Axes (starter list, 9).** Both poles are behaviourally meaningful.

| Axis (0 ↔ 1) | Nudges |
| --- | --- |
| Greedy ↔ Generous | how much surplus it wants / shares |
| Honest ↔ Deceitful | acquire legitimately vs. take from others |
| Brave ↔ Cowardly | fight vs. flee a threat |
| Lazy ↔ Industrious | rest vs. work when no need is urgent |
| Callous ↔ Empathetic | ignore vs. help others in need |
| Solitary ↔ Social | wander alone vs. seek company |
| Cautious ↔ Curious | stay safe vs. explore the unknown |
| Promiscuous ↔ Faithful (`Fidelity`) | seek partners beyond a current bond? **(wired)** |
| Sharing ↔ Possessive (`Possessiveness`) | accept a mate already bonded to another? **(wired)** |

**Decisions combine several axes** — this is the point. Hoard amount is a function
of Greed alone (_"I want barely enough vs. a lot"_); **stealing** needs Greed
**and** Deceit (_"since I want it, I take it from someone rather than get it
legitimately"_). A greedy-but-honest creature over-hoards; a greedy-and-deceitful
one steals. That composition is what makes behaviour explainable in the inspect
panel.

**Prerequisite:** personality is the _weights_ on a **utility-scored** decision.
Today [`decision.ts`](../../src/sim/systems/decision.ts) is hard need-priority —
personality does nothing there. The keystone work is turning decisions into
"score several options, pick the best," after which these axes become the tilts
that produce explainable behaviour. **Exception (already wired):** `Fidelity` and
`Possessiveness` feed a _local_ probabilistic choice in reproduction (mate
selection), which needs no utility-decision refactor — see
[pair-bonds-and-fidelity](../plans/done/pair-bonds-and-fidelity.md).

**Scale & distribution.** Each axis is `0..1`, drawn from the same bell-curve
sampler as attributes but with its own knob set (`PERSONALITY_DISTRIBUTION`) and
optional per-species median/caps plus an additive **per-sex** phenotype offset
(`personality` / `personalitySexBias` on each `Species` record; humans lean
faithful with a mild asymmetry, deer promiscuous).

**Representation:** `personality: Float32Array` (length 9), sampled at spawn on a
dedicated rng stream and **inherited** (parent blend + mutation on the life rng).
`Fidelity`/`Possessiveness` are the first two axes read by a system; the rest stay
declared-until-read.

### 4. Skills / aptitudes

Learn-by-doing values that drive role specialization. Downstream of attributes
(learn rate) + a job/role system, so this lands last. Exact starter set (**5**),
one per role a creature can drift into:

`Foraging`, `Hunting`, `WaterCarrying`, `Building`, `Crafting`.

**Representation:** `skills: Float32Array` (length 5). Rises with use, biased by
Intelligence.

## Genetics & inheritance

All axes share one mechanism: draw from the species-tuned bell curve at spawn via
`sampleTrait(ctx.rng, …)`; on reproduction, blend the two parents and apply a
small seeded mutation. This keeps determinism (all randomness through `ctx.rng`)
and gives the population standing variation the moment an axis is enabled.

**Live for attributes (roadmap step 4).** Reproduction now runs this mechanism:
an offspring's `AttributesDef` is the blend of both parents' attribute vectors
plus a small mutation, drawn on the dedicated life rng stream (`seed+4`) so births
don't shift the spawn/needs streams. Personality stays declared-only, so it does
not inherit yet. A richer gene model (genotype/phenotype, dominant/recessive) is a
parked idea in [ideas.md](../ideas.md).

## Dependency order (emergence per effort)

1. **Attributes** — _wired_ (Agility scales speed; shown in the inspect panel).
2. **Capacities** — plug `Sight`/`Moving` into existing systems; first
   "impaired creature struggles" story (body substrate can come later).
3. **Utility-weighted decisions + Big Five** — the keystone; unlocks the
   explainable chronicle ("stole because greedy").
4. **Skills + roles**, then **body substrate** (needs injury/aging/combat to
   matter).

Several existing [ideas.md](../ideas.md) items — Traits, Mood meter, Role
specialization, Prestige-chief, Sharing-vs-hoarding — are **payoffs of this
substrate**, not separate scope. This model is the shared foundation under them.

## Decisions & open questions

Settled:

- **Toggle = config-level for now** (choose groups, rebuild); runtime mid-sim
  toggling is a later nice-to-have (needs lazy component init).
- **Scales:** capacities and personality are `0..1`; **attributes are integer
  `1..100`** for every attribute and species.
- **Distribution:** a bell curve (median common, extremes rare) with two intuitive
  knobs (`centerMass`, `extremeMass`) plus optional per-species median/caps;
  attributes and personality carry separate knob sets.
- **Code layout:** schema/catalogs in [`traits.ts`](../../src/sim/traits.ts),
  actual per-species data (one file each) in
  [`species/`](../../src/sim/species/), sampling maths in
  [`distribution.ts`](../../src/sim/distribution.ts).
- **Wiring: attributes first (done).** `AttributesDef` is allocated + rolled at
  spawn and read by movement (Agility→speed); the rest of the taxonomy stays
  declared-only until its system lands.

Open:

- **Knob + median tuning.** The default knobs (`centerMass 0.78` /
  `extremeMass 0.004` per end) and the deer medians are first guesses — refine
  once a system reads them and the spread is visible.
- **Facet expansion.** When (if) do the 7 personality axes split into finer
  facets, and which decision forces that?

## References

Prior art this model draws on (adapted, not copied):

- **Bodyparts → capacities** — RimWorld's capacity model:
  <https://rimworldwiki.com/wiki/Capacity>
- **Attributes** — Dwarf Fortress attributes:
  <https://dwarffortresswiki.org/index.php/Attribute>
- **Personality axes + the bell-curve distribution** — Dwarf Fortress personality
  facets (median-common, extremes-rare; per-species median shifts and caps):
  <https://dwarffortresswiki.org/index.php/Personality_facet>
