# Roadmap

The long-living, ordered build order for LifeSim: *what to build in what order.*
The [vision](vision.md) says what we're aiming at, [ideas.md](ideas.md) holds the
speculative mechanics, and [features.md](features.md) lists what already works.
Items here are deliberately coarse; each is specced in detail when its turn comes.

## How the order is chosen

1. **Build what the most things depend on first.** Terrain sits under everything;
   the creature core sits under both people and animals; generations sit under the
   whole social layer.
2. **Settle expensive-to-reverse decisions before building on them.** The "gate"
   items below are architectural calls to make *before* their step, so later
   systems don't bake in the wrong assumption.

Items are checked off as they land. Because the list is ordered, the first
unchecked item is what's next. Done items also appear in
[features.md](features.md).

## Build order

- [x] **1. Terrain generation** *(substrate)* — biomes as tiles (plains, forest,
  river, sea, rock). Deterministic. Tiles carry resources (a forest tile holds
  wood and depletes to plain; grass holds bushes/fruit); the *interesting* ones
  become real entities later.
  - **Gate — tile-resource model:** decide the tile's data shape (biome + resource
    type / amount / regrow + room for temperature) before food, temperature, or
    animals read it.
- [x] **2. Creature core (the "robust agent" work)** *(substrate)* — a creature is
  an ECS entity: position + movement + needs + health + a need-priority decision
  system, where a **species is a bundle of data, not a hardcoded class.**
  - **Gate — unified creature model:** people and animals share the same substrate
    (movement, needs, pathfinding, death) and differ by *components / parameters*
    (diet, need-set, action-set, speed, a species tag). Species-specific behaviour
    is a tagged component/system, not a parallel creature class. Decide this before
    animals.
  - **Habit — emit events** *(done)*: systems raise events ("died", "ate", "born")
    from the start, so the chronicle and statistics can hook in later without a
    retrofit.
- [x] **3. Spatial infrastructure & knowledge-based navigation** *(plumbing)* — a
  spatial hash grid over creature positions (neighbour queries for sharing, mate
  search, selection) and **no-omniscience navigation**: creatures see resources
  within a sight radius, remember the nearest (bounded), share memories with
  nearby same-species creatures, and head for what they remember — exploring
  when they know nothing. See the no-omniscience rule in [vision.md](vision.md).
  Obstacle routing (A\* + per-team terrain memory) has no consumer yet and rides
  step 7.
- [x] **4. Reproduction, aging, life-cycle** *(plumbing)* — sexed proximity
  two-parent reproduction with gestation and trait **inheritance** (both parents
  blended + mutated); aging on a clock decoupled from metabolism (age in years),
  with old age modelled as a rising **Gompertz** mortality hazard. **No
  anti-extinction safeguard** — surplus-gated breeding self-limits population, and
  a badly-tuned world is *meant* to be able to die out. Unlocks *two* later steps:
  animal population dynamics **and** the whole social-history layer (no
  generations → no families, feuds, or history). See
  [design/creature-data.md](design/creature-data.md) for the inherited data.
- [ ] **5. Temperature** *(environment)* — a need-modifier driven by terrain (cold
  drains energy), which is what gives *shelter* and *fire* a reason to exist.
  Day/night and seasons are later extensions.
- [ ] **6. Richer resources** *(environment)* — promote the tile-resources worth
  watching into entities (trees that grow, bushes that fruit), guided by the
  observability rule.
- [ ] **7. Animals** *(ecosystem)* — herbivores that graze first (a proof deer
  exists), then predators/prey, then herding. All ride the creature core from
  step 2 as parametrized species. Predator/prey brings the first *moving*
  target, so it also brings obstacle routing: A\* with a per-tick path budget +
  cache (JPS only if profiling says so), fed by a **per-team** remembered-terrain
  map (remembered as last seen; per-individual terrain memory does not scale).
- [ ] **8. Social & emergent layer** *(the vision payoff)* — built on robust agents
  (step 2) and generations (step 4). The per-individual data it rides on
  (bodyparts→capacities, attributes, personality axes, skills) is already declared
  as data — see [design/creature-data.md](design/creature-data.md) — and its
  **keystone** is upgrading the decision system from hard need-priority to
  utility-weighted scoring, so personality becomes the tilts that make behaviour
  explainable. Each item is specced from [ideas.md](ideas.md), in roughly this
  order. Item 1 is started: persistent pair bonds governed by the first wired
  personality axes (Fidelity, Possessiveness), kin cohesion, close-kin
  avoidance, and a genealogy graph.
  1. Relationships / opinions → families.
  2. Tribes → leadership → group goals.
  3. Economy: roles, sharing vs. hoarding, stockpiles.
  4. Tech progression (fire → shelter → farming → storage), gated by the
     struggle→surplus loop.
  5. Conflict: territory, raids, feuds, alliances.
  6. Chronicle + statistics (built on the events from step 2) — the "watchable"
     payoff.

## Gates (decide before their step)

- [x] **Tile-resource model** — before step 1's dependents (food, temperature,
  animals). *(Decided: biome + elevation/temperature/moisture per tile; resources
  as a separate layer.)*
- [x] **Unified creature model** (people + animals = one substrate, different
  components) — before step 7 (animals). *(Decided: species = data record; generic
  systems.)*
- [x] **Spatial index + A\* timing** — before steps 7 (animals) and 8
  (neighbour-query social). *(Decided: spatial index on from the start, movement
  via `world.move`; navigation is knowledge-based per the no-omniscience rule;
  A\* waits for the first moving target in step 7.)*

## Parked (pull in when it bites)

- **Depth toggle groups** — enable/disable heavy per-agent systems (body,
  personality, …) so depth×count is a *dial*: thousands-shallow or hundreds-deep.
  Config-level first, runtime later. See
  [design/creature-data.md](design/creature-data.md).
- **Save/load & serialization** — none yet; matters once a run is worth keeping.
  Set/Map-valued components (`Memory`, `Bonds`, `KinMemory`) need real
  serializers first.
- **Simulation LOD / performance** — coarse-simulate distant agents; only when agent
  counts actually hurt.
