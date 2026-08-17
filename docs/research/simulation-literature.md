# Simulation literature — research notes & verdicts for LifeSim

_Last updated: 2026-08-17. Original sources verified 2026-08-16; the Theme 6
Steam sources verified 2026-08-17. Every claim carries a source link; a claim
without one is flagged as unverified._

Purpose: distil prior art (technical + design) into **actionable "adopt / avoid /
defer" verdicts for LifeSim**, tied to our milestones (M1 = current foundation,
M2 food, M3 reproduction/population, M6 animals, M7 factions). This is a
decision aid, not a literature review — read the verdict blocks first.

---

## Cross-cutting takeaways (the short version)

1. **Our M1 water flow-field is textbook-correct.** "Instead of running A* once
   per enemy, run [BFS/Dijkstra] once, and it calculates the path for all
   enemies… sometimes called a flow field." ([Red Blob Games, Flow Field
   Pathfinding](https://www.redblobgames.com/pathfinding/tower-defense/)) The
   "paths to one of several destinations" trick (add a virtual node joining all
   goals) is exactly our multi-source BFS to _any_ water tile. (same source)
2. **Pathfinding is THE scaling bottleneck — confirmed by the DF author.** A*"depending
   on their numbers and complexity of the path, can cause a heavy load on a
   computer." ([Wikipedia, Dwarf
   Fortress](https://en.wikipedia.org/wiki/Dwarf_Fortress)) Budget it, cache it,
   and prefer shared flow fields over per-agent A* wherever agents share goals.
3. **Our utility AI = The Sims lineage, and it scales.** Needs combined with an
   object/action's satisfaction score to pick an action "was one of the first
   visible uses of utility AI." Utility behaviours "sort themselves out by
   priority based on the scores," so adding a behaviour doesn't require slotting
   it into a big tree — this scales to "tens or even hundreds of behaviours."
   ([Wikipedia, Utility
   system](https://en.wikipedia.org/wiki/Utility_system))
4. **LifeSim _is_ an agent-based / individual-based model (ABM/IBM).** Adopt ABM
   discipline: the ODD description protocol and **test-driven validation** ("allows
   automatic validation using unit test tools"). ([Wikipedia, Agent-based
   model](https://en.wikipedia.org/wiki/Agent-based_model)) Our determinism +
   Vitest harness already matches this.
5. **Discrete agents can go extinct where equations wouldn't (the "atto-fox
   problem").** Continuous predator-prey models recover from near-zero, but "chance
   fluctuations of the discrete numbers of individuals might cause the rabbits to
   actually go extinct." ([Wikipedia, Lotka–Volterra
   equations](https://en.wikipedia.org/wiki/Lotka%E2%80%93Volterra_equations))
   This is our "population crashes to zero" risk made precise → M3 needs
   minimum-viable-population / tuning safeguards.
6. **Depth × count is real and physical.** DF simulates "individually detailed
   limbs, each with damageable bone, fat, nerves, muscle and skin" and fluid at
   7 levels/tile — and is famously CPU-bound. ([Wikipedia,
   DF](https://en.wikipedia.org/wiki/Dwarf_Fortress)) Model individual _elements_
   deeply only where it pays; keep the masses shallow.
7. **Positioning: god-observer, not colony-manager.** LifeSim's headline
   comparison has moved from DF / RimWorld / Song-of-Syx (player-directed
   colonies) to the observe-and-nudge sandboxes — WorldBox, Ages of Conflict,
   Fantasy World Manager — where you set up a world and watch it self-organize.
   The distinctive bet is bottom-up _individual_ depth those references lack.
   (See Theme 6 and [vision.md](../vision.md).)

---

## Theme 1 — Performance / scaling (DOD, ECS, simulation LOD)

**Findings**

- ECS stores "data for all instances of a component contiguously… in physical
  memory, enabling efficient memory access for systems that operate over many
  entities." ([Wikipedia,
  ECS](https://en.wikipedia.org/wiki/Entity_component_system)) Unity's DOTS uses
  **archetypes** = tables with columns of components. (same)
- Data-oriented design is "a program optimization approach motivated by efficient
  usage of the CPU cache"; its main example is the **structure of arrays**,
  "contrasted with the array of structures typical of object-oriented designs."
  ([Wikipedia,
  DOD](https://en.wikipedia.org/wiki/Data-oriented_design)) Motive: main memory
  is "hundreds of clock cycles away," so locality of reference controls
  performance. (same)
- ABM scaling is genuinely hard on serial CPUs: "emergent behavior in large-scale
  ABMs is dependent on population size, [so] scalability restrictions may hinder
  model validation." GPUs (data-parallel) have enabled "simulation of millions of
  agents at tens of frames per second." ([Wikipedia,
  ABM](https://en.wikipedia.org/wiki/Agent-based_model))

**Verdict for LifeSim**

- **Adopt (mental model):** our engine's `Map<id, object>` component store is the
  _array-of-structures_ layout DOD warns about. Fine at M1's 1–3k. **Defer** a
  Structure-of-Arrays rewrite of only the hottest components (Position, Needs) to
  typed arrays until we actually chase 10k+ — that's the documented lever, and it
  localizes the change.
- **Adopt (now, cheap):** keep per-agent per-tick work tiny and allocation-free
  (already doing this). Population size drives both emergence _and_ cost, so treat
  agent count as a first-class budget.
- **Defer (big win, later):** **simulation LOD** — simulate off-screen / distant
  agents coarsely. This is the single highest-leverage scaling idea for reaching
  "thousands feel alive" and is how colony sims stay affordable; not needed until
  the map/agent count grows. GPU compute is a far-future escape hatch, not a web
  V1 path.

---

## Theme 2 — Pathfinding at scale

**Findings**

- Algorithm choice by problem shape: "If you want to find paths **from or to all
  locations**, use Breadth First Search or Dijkstra… If you want to find paths **to
  one location, or the closest of several goals**, use Greedy Best First Search or
  A*." ([Red Blob Games,
  A*](https://www.redblobgames.com/pathfinding/a-star/introduction.html))
- Many-agents-one-goal → compute once, serve all: a flow field is "the negative
  gradient of the distance field," and for units not centred in a cell "you can
  interpolate the flow arrows." ([Red Blob,
  Flow Fields](https://www.redblobgames.com/pathfinding/tower-defense/))
- Nearest-of-many-sources is a solved pattern: "if you want paths to one of
  several locations… add edges from each of your destinations to an extra
  destination node." (same) → this _is_ our multi-source water BFS.
- A* perf advice: "the best thing to do is to eliminate unnecessary locations in
  your graph… use the simplest algorithm you can." ([Red Blob,
  A*](https://www.redblobgames.com/pathfinding/a-star/introduction.html))
- **Jump Point Search** optimizes A* on uniform-cost grids, "potentially reducing
  its running time by an order of magnitude" while preserving optimality — but is
  limited to uniform-cost grids and same-size agents. ([Wikipedia,
  JPS](https://en.wikipedia.org/wiki/Jump_point_search))

**Verdict for LifeSim**

- **Keep (M1):** the static water flow-field — it's the canonical
  many-agents-shared-goal solution.
- **Adopt (M2 food):** since food is finite + regrowing but still _many static
  sources at any instant_, use a **periodically-rebuilt multi-source BFS
  "distance-to-any-food" field** rather than per-agent A*. Rebuild every N ticks
  or on depletion events. Cheap, scales, and is the documented pattern.
- **Adopt (M6 animals / dynamic single targets):** introduce __A_ with a per-tick
  path budget + path cache_*for routing to a _specific moving_ target (fleeing
  prey, a chosen item). Add **JPS** only if profiling shows A* is hot and the grid
  stays uniform-cost. Reserve A* for cases a flow field can't express.
- **Avoid:** per-agent A* every tick for shared destinations — the DF author's
  own stated bottleneck.

---

## Theme 3 — AI architecture (utility / behavior trees / GOAP / job boards)

**Findings**

- Utility AI: "using numbers, formulas, and scores to rate the relative benefit of
  possible actions… select[ing] the behavior which scores the highest." The Sims
  (2000) combined a need with an object's satisfaction score — "one of the first
  visible uses of utility AI." ([Wikipedia,
  Utility system](https://en.wikipedia.org/wiki/Utility_system))
- Utility's scaling advantage: behaviours "sort themselves out by priority based
  on the scores," so the designer isn't required to place each new behaviour in a
  tree of "what could be thousands of behavior nodes" — offloading prioritisation
  "into the execution of the system itself." (same) The Infinite Axis Utility
  System was presented as "AI at Massive Scale" (Mark & Lewis, GDC 2015). (same)
- Behaviour trees: selector (fallback) + sequence nodes ticked left→right;
  "visually intuitive and easy to design, test, and debug," used in Halo,
  Bioshock, Spore; classical BTs had scalability issues later addressed by
  **event-driven BTs**. ([Wikipedia, Behavior
  tree](https://en.wikipedia.org/wiki/Behavior_tree_(artificial_intelligence,_robotics_and_control)))
- Hybrids exist: "Building Utility Decisions into Your Existing Behavior Tree"
  repurposes BT selectors to use utility math. ([Wikipedia, Utility
  system](https://en.wikipedia.org/wiki/Utility_system))
- **GOAP (goal-oriented action planning)** — _unverified this session_ (Jeff
  Orkin's canonical page failed to load). Widely documented as a planner that
  searches an action space to reach a goal (F.E.A.R., 2005). Treat as further
  reading; do not implement from memory without re-verifying a source.

**Verdict for LifeSim**

- **Keep + grow (core):** utility AI is the right backbone for thousands of
  need-driven agents — it's literally The Sims model and is marketed "at massive
  scale." Our thirst/energy → action scoring is a valid seed.
- **Adopt (when actions gain steps):** add **response curves** (map a need value to
  a score non-linearly) so priorities feel less binary than today's thresholds.
  (Dave Mark's _Behavioral Mathematics_, cited in the utility page.)
- **Defer / optional:** a small **behaviour-tree or hierarchical layer** _inside_ a
  chosen action (e.g., "gather → walk → harvest → deposit") if action sequences
  get complex — utility picks _what_, BT sequences _how_.
- **Avoid at scale:** running a **GOAP planner for every agent every tick** — too
  costly for thousands; if we ever want planning, restrict it to a few special
  agents. Re-verify GOAP from source before any implementation.
- **Defer (M3+):** a **job-board / work-priority system** (RimWorld-style, see
  Theme 5) — the natural home for "gather wood," "haul," "build" once tasks exist.

---

## Theme 4 — Population & ecosystem dynamics

**Findings**

- An ABM simulates "autonomous agents… to understand the behavior of a system and
  what governs its outcomes"; higher-level properties **emerge** from lower-level
  behaviours; in ecology it's called an **individual-based model (IBM)**.
  ([Wikipedia, ABM](https://en.wikipedia.org/wiki/Agent-based_model))
- ABM agents are "boundedly rational… acting in what [they perceive] as [their]
  own interests, such as reproduction… using heuristics or simple decision-making
  rules." (same) — i.e., exactly our utility agents.
- Prior art at our exact scope: **Sugarscape** (Epstein & Axtell, 1996) simulated
  "seasonal migrations, pollution, sexual reproduction, combat, and transmission
  of disease and even culture." (same) Feasibility of the LifeSim wishlist is
  well-established.
- Validation matters: **test-driven development "has been adapted for agent-based
  model validation… [which] allows an automatic validation using unit test
  tools"**; the **ODD (Overview, Design concepts, Details)** protocol is the
  standard way to describe a model. (same)
- Predator-prey (Lotka–Volterra): "predators thrive when prey is plentiful but…
  outstrip their food supply and decline. As the predator population is low, the
  prey population will increase again" → oscillation. ([Wikipedia,
  LV](https://en.wikipedia.org/wiki/Lotka%E2%80%93Volterra_equations))
- LV assumptions are unrealistic (unlimited prey food; single variable per
  species; "no spatial or age distribution"), but the oscillation/equilibrium
  behaviours "often extend to variants… in which these assumptions are relaxed."
  (same)
- The **atto-fox problem**: discreteness can drive real extinction where the
  continuous model recovers from near-zero. (same) And the **paradox of
  enrichment**: "making the environment better for the prey benefits the predator,
  not the prey." (same)
- **Boids** flocking = three local steering rules (separation, alignment,
  cohesion); naïve cost is O(n²) but drops "to nearly O(n) by the use of a
  suitable spatial data structure." ([Reynolds,
  Boids](https://www.red3d.com/cwr/boids/))

**Verdict for LifeSim**

- **Adopt (framing):** treat LifeSim explicitly as an ABM/IBM; write an ODD-style
  description in docs when M3 lands, and keep the TDD/determinism harness (already
  in place) as our V&V.
- **Adopt (M3 population):** expect and _want_ predator-prey-style oscillations,
  but add **anti-extinction safeguards** (minimum viable population, resource
  regrowth floors, birth-rate tuning) because our discrete agents are subject to
  the atto-fox effect — this is the concrete cause of "population crashes to zero."
- **Note (tuning trap):** paradox of enrichment — buffing food may just grow the
  predators; tune the _whole loop_, not one rate.
- **Adopt (M6 animals):** boids-style local steering for herding/fleeing, **driven
  through a spatial index** to stay ~O(n) — reinforcing Theme 1's spatial-index
  point. (Our M1 deliberately skipped the ECS spatial index; animals are when we
  turn it on — and then movement must switch to `world.move`, per repo notes.)

---

## Theme 5 — How DF / RimWorld abstract depth to stay performant

**Findings**

- DF proves the deep end of the curve: "each dwarf has individually detailed
  limbs, each with damageable bone, fat, nerves, muscle and skin"; water is
  simulated "like falling sand… up to seven levels" per tile plus a temperature
  system. ([Wikipedia, DF](https://en.wikipedia.org/wiki/Dwarf_Fortress))
- DF's author on the cost: A* pathfinding "depending on their numbers and
  complexity… can cause a heavy load on a computer," and the game is widely
  reported as CPU-bound ("will crush your CPU because creating history is hard").
  (same) His design philosophy: "modeling on individual elements, rather than
  entire systems… with the outcomes being under his control." (same)
- RimWorld's key idea is a **"storyteller" director**: events are "procedurally
  generated by a 'storyteller' algorithm" that "analyze[s] the player's current
  situation and choose[s] events based on what it assesses will make the most
  interesting narrative" — Cassandra (rising/falling tension), Phoebe (downtime),
  Randy (random). ([Wikipedia,
  RimWorld](https://en.wikipedia.org/wiki/RimWorld))
- RimWorld pawns have needs (food, rest, shelter, recreation) and a **mood meter**
  "affected by needs, personality traits, and backstories"; unmet needs cause
  "mental breaks." Colonists are "not directly controlled… given tasks and orders…
  with a priority system." (same)
- RimWorld ships reproduction/genetics content (Biotech: pregnancy, families,
  genes/xenohumans) and has needed explicit **performance overhauls** even at its
  hundreds-of-pawns scale. (same)

**Verdict for LifeSim**

- **Adopt (philosophy, now):** DF's "model individual _elements_, not whole
  systems" — add depth surgically where it creates visible emergence, and keep the
  masses cheap. This is the discipline that keeps depth×count affordable.
- **Defer (M2–M3):** RimWorld's **needs→mood** enrichment (a mood/las­t-straw meter
  above raw needs) is a natural extension of our current needs, and its
  **task-priority job system** is the target architecture once jobs exist.
- **Defer (game layer, far future):** a **"storyteller/director"** meta-layer over
  the pure sim is the proven way to turn an autonomous simulation into something
  watchable and game-like — explicitly a _later_ concern, but worth designing
  toward (keep the sim observable and event-emitting so a director can hook in).
- **Avoid (for now):** DF-tier body-part/fluid/temperature depth — it's the exact
  thing that makes DF CPU-bound and caps its unit count. Only revisit if we ever
  deliberately trade count for depth.

---

## Theme 6 — The god-observer sandbox lineage (positioning)

**Framing:** LifeSim's headline comparison has shifted from the
colony-management lineage (DF / RimWorld / Song of Syx, where the player gives
orders) to the **observe-and-nudge** lineage — set up a world, then watch it run.
This theme captures the three reference games that define that lineage and what
to take from each.

**Findings**

- **WorldBox** frames itself as a sandbox "petri dish": "Living world. Creatures
  have traits and needs. Animals will look for food. Greedy kings will try to get
  more lands"; "Races will form kingdoms, colonize new lands"; and a "Diplomacy
  system… Kingdoms will fight… Towns will rebel. Empires will fall. **It's your
  choice to help or watch them fight.**" ([Steam,
  WorldBox](https://store.steampowered.com/app/1206560/WorldBox__God_Simulator/))
  Per-creature depth is shallow; emergence is at the civilization level.
- **Ages of Conflict** is explicitly observation-first: "observe customized AI
  nations battle it out… featuring alliances, revolts, puppet states… **NOTE:
  This is not a Strategy Game.**" It records the run: "View the whole **History**
  of your simulations and Statistics… the world can continue to change for
  thousands of years." ([Steam, Ages of
  Conflict](https://store.steampowered.com/app/2186320/Ages_of_Conflict_World_War_Simulator/))
  Abstraction is nation-level — there are no individuals.
- **Fantasy World Manager** positions as "the ultimate, gamified **tool** for
  creating, simulating, and **observing** living fantasy worlds," with heroes,
  quests, cultures, religions and factions. ([Steam,
  FWM](https://store.steampowered.com/app/3447280/Fantasy_World_Manager/)) More
  authored / RPG content than bottom-up emergence.

**Verdict for LifeSim**

- **Adopt (positioning):** the **god-observer** frame — set up, watch, optionally
  poke; no direct unit control, no win condition. This is the through-line of all
  three references and the correct headline for LifeSim (see
  [vision.md](../vision.md)).
- **Adopt (the gap none of them fill):** **bottom-up individual depth.** WorldBox
  is shallow per agent and Ages of Conflict has no individuals; LifeSim's
  distinctive bet is DF-grade individuals (family / friends / enemies / jobs)
  driving civilization-level emergence. This is also the expensive bet (Theme 1)
  — gate it behind the observability rule.
- **Adopt (later milestone):** a **recorded history / chronicle + statistics**, as
  in Ages of Conflict and DF's Legends mode. Keep the sim event-emitting so a
  chronicle can hook in; low cost, high "make it watchable" payoff.
- **Defer (control model):** how much **god-interference** to allow (WorldBox's
  heavy powers vs. Ages of Conflict's setup-then-watch) is an open question —
  keep the sim externally controllable but decide the amount later.

---

## Sources

| # | Source | Used for |
| - | --- | --- |
| 1 | [Wikipedia — Entity component system](https://en.wikipedia.org/wiki/Entity_component_system) | ECS contiguous storage, archetypes |
| 2 | [Wikipedia — Data-oriented design](https://en.wikipedia.org/wiki/Data-oriented_design) | SoA vs AoS, cache locality |
| 3 | [Red Blob Games — Introduction to A*](https://www.redblobgames.com/pathfinding/a-star/introduction.html) | algorithm selection, A* perf |
| 4 | [Red Blob Games — Flow Field Pathfinding](https://www.redblobgames.com/pathfinding/tower-defense/) | flow fields, distance-to-any |
| 5 | [Wikipedia — Jump point search](https://en.wikipedia.org/wiki/Jump_point_search) | grid A* speed-up |
| 6 | [Wikipedia — Utility system](https://en.wikipedia.org/wiki/Utility_system) | utility AI, The Sims, IAUS |
| 7 | [Wikipedia — Behavior tree](https://en.wikipedia.org/wiki/Behavior_tree_(artificial_intelligence,_robotics_and_control)) | BT nodes, event-driven BTs |
| 8 | [Wikipedia — Agent-based model](https://en.wikipedia.org/wiki/Agent-based_model) | ABM/IBM, Sugarscape, ODD, TDD validation, GPU scaling |
| 9 | [Wikipedia — Lotka–Volterra equations](https://en.wikipedia.org/wiki/Lotka%E2%80%93Volterra_equations) | predator-prey, atto-fox, paradox of enrichment |
| 10 | [Reynolds — Boids](https://www.red3d.com/cwr/boids/) | flocking rules, O(n) via spatial index |
| 11 | [Wikipedia — Dwarf Fortress](https://en.wikipedia.org/wiki/Dwarf_Fortress) | deep-sim cost, pathfinding bottleneck |
| 12 | [Wikipedia — RimWorld](https://en.wikipedia.org/wiki/RimWorld) | storyteller, needs/mood, job priorities |
| 13 | [Steam — WorldBox](https://store.steampowered.com/app/1206560/WorldBox__God_Simulator/) | god-observer sandbox, civ-level emergence |
| 14 | [Steam — Ages of Conflict](https://store.steampowered.com/app/2186320/Ages_of_Conflict_World_War_Simulator/) | observe-not-strategy, recorded history |
| 15 | [Steam — Fantasy World Manager](https://store.steampowered.com/app/3447280/Fantasy_World_Manager/) | world-observing tool, authored content |

**Not verified this session:** GOAP (Jeff Orkin's page 404'd) — treat as further
reading; re-verify from source before implementing.

**Further reading (not fetched this session):** **Sugarscape** (already source #8)
as the academic template for emergent tribes / trade / migration from simple
agents; **SimAnt** (stigmergy — pheromone trails as cheap indirect coordination);
**Dawn of Man / The Universim / Sapiens** (the low-tech→progression arc);
**Crusader Kings** (character traits + relationships + inherited feuds as an
emergent-drama model); **Dwarf Fortress "Legends mode"** (centuries of
auto-generated readable history — the chronicle appeal). Plus the earlier list:
Dave Mark & Kevin Dill GDC utility-AI talks; GameAIPro free chapters (flow-field
tiles, BT starter kit); Factorio "Friday Facts" dev blog (UPS/perf engineering);
Steve Grand's _Creatures_ (deep per-agent biochemistry — cautionary prior art for
the digestion idea).
