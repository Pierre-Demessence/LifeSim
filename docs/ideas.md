# Ideas backlog

Speculative mechanics and features that *could* realize the [vision](vision.md).
Nothing here is committed — each item is a candidate to be specced, adopted, or
dropped. Committed features live in [features.md](features.md); the ordered build
order lives in [roadmap.md](roadmap.md).

Every item must pass the **observability rule** (see the vision): only worth
simulating if it changes something the viewer can see.

## Progression & tech

- [ ] **Struggle → surplus → innovation loop** — scarcity = survival only; a banked surplus frees time to innovate, socialize, reproduce; a crash resets it. The emergent engine of the low-tech-to-progression arc.
- [ ] **Tech unlocks by doing** — digging stick → spear → fire → shelter → farming → pottery/storage, each a visible new action.
- [ ] **Fire** — cook food (better nutrition) and gain night safety.
- [ ] **Farming** — plant and tend bushes for controlled food instead of foraging.
- [ ] **Eras** — nomadic foraging → settled camp → village → town, gated by population + surplus + tech.
- [ ] **Processing chains** — raw → refined goods (e.g. wheat → flour → bread) and tools that speed tasks.

## Survival & food

- [ ] **Food tiers** — berries (low, safe) / roots (low, reliable) / meat (high, risky hunt) / fish (medium) / cooked (bonus once fire exists) / honey (mood). Better food → faster recovery, better mood, healthier offspring.
- [ ] **Spoilage** — meat spoils fast → pressure to eat, store, or preserve it quickly.
- [ ] **Preservation** — smoking/drying to store meat longer.

## Individual depth (bodies, attributes, personality)

The per-individual data substrate — declared as data in
[design/creature-data.md](design/creature-data.md); wiring rides the social layer
(roadmap step 8). Every item still earns its keep via the observability rule.

- [ ] **Bodyparts → capacities** — a species' body plan (eyes, ears, legs, heart…)
  feeds `[0,1]` capacities (Sight, Moving, Manipulation…) that systems read;
  injury/aging impairs a capacity (no eyes → can't navigate). Body plans are
  per-species data, so quadrupeds or a 4-armed morph are just data.
- [ ] **Attributes** — Strength / Agility / Endurance / Intelligence / Focus /
  Perception (integer 1..100), biasing physical and mental tasks; per-species
  medians and caps.
- [ ] **Personality axes** — bipolar `0..1` traits (Generous↔Greedy, Honest↔
  Deceitful, Brave↔Cowardly…) that *combine* to explain behaviour (hoarding needs
  Greed; stealing needs Greed **and** Deceit); inherited.
- [ ] **Utility-weighted decisions** *(keystone)* — replace the current hard
  need-priority with option-scoring, so attributes/personality become the weights;
  prerequisite for any personality-driven behaviour.
- [ ] **Depth toggle groups** — enable/disable heavy per-agent systems to trade
  population for depth (thousands-shallow vs. hundreds-deep); config-level first.

## Social & relationships

- [ ] **Opinion edges** — each agent remembers how it feels about others, nudged by shared events (ate together +, helped +, stole −, kin +). Friends cluster; enemies avoid.
- [ ] **Families / kinship** — parents, children, siblings tracked; kin bias cooperation. *(Parentage is now tracked — the genealogy registry keeps every creature's parents/children; the kin-biased **behaviour** is what remains.)*
- [ ] **Inherited opinions** — a child inherits a parent's friends *and* enemies → feuds that span generations.
- [ ] **Traits** — see **Personality axes** under *Individual depth*: bipolar axes
  that combine to bias decisions into visible, inherited personality.
- [ ] **Mood meter** — needs + social + events; low mood → wander off, refuse work, pick fights, or leave the tribe.

## Groups, tribes & leadership

- [ ] **Emergent tribes** — clusters of near + friendly + related agents coalesce into a named, coloured group with a territory.
- [ ] **Prestige-based chief** — the highest-prestige agent (age, strength, provisioning, allies) becomes leader.
- [ ] **Group goals** — the chief sets a shared goal (migrate, defend, stockpile) that others weight into their own decisions.
- [ ] **Deference trait + schism** — bold/low-deference agents ignore the chief and splinter into a new tribe.

## Economy & labour

- [ ] **Role specialization** — agents drift into forager/hunter/water-carrier/builder by aptitude + group need.
- [ ] **Sharing vs. hoarding** — generous agents give surplus to kin/friends and gain prestige; greedy ones hoard.
- [ ] **Communal stockpile** — a shared food/resource pile (worth raiding).
- [ ] **Barter / trade** — exchange of surplus goods between agents or groups.
- [ ] **Buildings & structures** — placeable structures with effects (storage, shelter, workshops) that labour builds.

## Conflict

- [ ] **Resource competition** — groups contest territory, water, and food.
- [ ] **Raids & fights** — attacks on rival stockpiles or territory; deaths.
- [ ] **Feuds & alliances** — remembered enemies drive feuds; friendly groups ally.

## Life cycle & inheritance

Reproduction, aging, and attribute **inheritance** have landed (roadmap step 4):
sexed proximity two-parent breeding with gestation, Hellin's-law multiples, a
decoupled aging clock (age in years), and old age as a Gompertz mortality hazard.
What remains here is the *behavioural* depth on top of that substrate.

- [ ] **Age stages behaviour** — the kid / adult / old stages exist as data
  (adults breed; render scales size by age), but stages are otherwise inert.
  Give them teeth: children can't work, elders decline.
- [ ] **Children need care** — can't work, must be provisioned → families matter.
- [ ] **Elders** — frail but hold knowledge (boost tech).
- [ ] **Old-age maluses** — falling energy/fertility with age (the natural home
  for tapering male breeding and modelling elder frailty), riding the same
  Gompertz aging curve.
- [ ] **Richer gene model** — genotype vs. phenotype, dominant/recessive and
  linked genes, over today's simple blend-plus-mutation of the attribute vectors.
- [ ] **Litter & clutch reproduction** — the reproduction strategy is a
  per-species tag; `singleton` (rare multiples via Hellin) is wired, `litter`
  (many at once) and `clutch` (eggs + incubation) are declared for future animals.

## Presentation & observation

- [ ] **Chronicle / history log** — record notable events (a chief elected, a war, a great forager dies) as readable stories.
- [x] **Statistics & graphs** — delivered as the observability panel: population (per species), activity mix by species, deaths by cause (incl. old age), a population pyramid (age × sex) and a per-species statistics readout (both species-filtered), and a live event ticker (incl. births); plus an in-sim year on the toolbar. (Later: per-group breakdowns, food over time.)
- [ ] **Extinction / population-crash signal** — surface a "last of a species" /
  crashing-population event so the viewer can *see* a badly-tuned world dying out
  (an observation, not an intervention — there is deliberately no safeguard).
- [ ] **Named agents & groups** — so the viewer can follow individuals and tribes.
- [ ] **God-tools (optional)** — light poke-the-sim powers (drop food, cause drought, bless an agent).

## Tooling & dev

- [x] **Movable window UI (winkit)** — reusable Preact window lib (drag / resize / minimize / close / persisted layout) that hosts the panels; app-agnostic, extracted to the `@pierre/winkit` package and consumed as a dependency.
- [x] **Runtime map tuning** — delivered as the **setup screen**: a pre-game panel of sliders over the world-generation knobs (seed, biome scale, sea level, mountain level, beach band, rivers, latitude temperature, island falloff, map size) and starting populations, with a **live map preview**, named presets, and localStorage persistence (the chosen config is saved and the map rebuilt on reload — the recipe, not the map). A **New simulation** button returns to it.

## Coordination techniques (implementation)

- [x] **Field of view + remembered knowledge** — delivered (roadmap step 3): creatures reveal nearby resources within a sight radius, remember the nearest as last seen (a remembered bush may be gone on arrival), and merge memories with nearby same-species creatures; an unmet need with nothing remembered triggers exploration instead of a beeline. Specced in [plans/done/knowledge-based-navigation.md](plans/done/knowledge-based-navigation.md). Still open: a **town** as an immobile entity that merges memories with passers-by, and per-team remembered **terrain** for obstacle-routing (rides A\* in roadmap step 7).
- [ ] **Directed exploration** — exploring today is the random wander. Candidates: head for the nearest unexplored frontier, or a cheap curiosity heuristic. Matters for starvation risk: an unlucky explorer with no useful memory should not simply die (tune with sight radius and explore aggressiveness).
- [ ] **Stigmergy / trails** — agents coordinate by leaving marks in the world (SimAnt-style pheromone trails) rather than explicit messaging — cheap and observable.
