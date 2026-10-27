# Backlog

Next ID: B67

Everything not done: bugs, debt, ideas and deferred items. Ideas are candidates,
not commitments; each still has to pass the observability rule
([vision.md](vision.md)): only worth simulating if it changes something the
viewer can see. Tags name the roadmap milestone an item feeds.

## Bugs

- B1 Tests and build fail against the current engine: the engine's `enableSpatial` returns the index and `world.spatial` no longer exists, so every `world.spatial.queryRect` caller throws (29 tests); `tsc` also rejects plain numbers where the engine's branded `EntityId` is expected (`test/pair-bonds.test.ts`).
- B56 Missing test: a widowed creature re-pairs once its grieving span ends (`test/pair-bonds.test.ts`, `grievingUntilTick`).

## Progression & tech

- B2 Struggle → surplus → innovation loop: scarcity means survival only; a banked surplus frees time to innovate, socialize and reproduce; a crash resets it. The engine of the low-tech-to-progression arc. [M8.4]
- B3 Tech unlocks by doing: digging stick → spear → fire → shelter → farming → pottery/storage, each a visible new action. [M8.4]
- B4 Fire: cook food (better nutrition) and gain night safety. [M8.4]
- B5 Farming: plant and tend bushes for controlled food instead of foraging. [M8.4]
- B6 Eras: nomadic foraging → settled camp → village → town, gated by population, surplus and tech. [M8.4]
- B7 Processing chains: raw → refined goods (wheat → flour → bread) and tools that speed tasks.

## Survival & food

- B8 Food tiers: berries (low, safe), roots (low, reliable), meat (high, risky hunt), fish (medium), cooked (bonus once fire exists), honey (mood). Better food gives faster recovery, better mood, healthier offspring.
- B9 Spoilage: meat spoils fast, pushing creatures to eat, store or preserve it quickly.
- B10 Preservation: smoking or drying to store meat longer.

## Individual depth

The data model is in [design/creature-data.md](design/creature-data.md).

- B11 Utility-weighted decisions (keystone): replace hard need-priority in `decision.ts` with option scoring, so attributes and personality become the weights; prerequisite for personality-driven behaviour. [M8]
- B12 Bodyparts → capacities: per-species body plans feed `[0,1]` capacities (Sight, Moving, Manipulation…) that systems read; injury or aging impairs a capacity.
- B13 Remaining attributes: only Agility is read (speed); wire Strength, Endurance, Intelligence, Focus and Perception to the readers listed in the design doc.
- B14 Remaining personality axes: only `Fidelity` and `Possessiveness` are read; the other seven axes wait for utility-weighted decisions (B11).
- B15 Depth toggle groups: enable or disable heavy per-agent systems (body, personality, …) so depth × count is a dial (thousands shallow or hundreds deep); config-level first, runtime later.
- B16 Trait distribution tuning: the default bell-curve knobs (`centerMass 0.78`, `extremeMass 0.004`) and the deer medians are first guesses; refine once readers make the spread visible (`ATTRIBUTE_DISTRIBUTION` / `PERSONALITY_DISTRIBUTION` in `src/sim/traits.ts`, `src/sim/species/`).
- B17 Personality facets: decide when the nine axes split into finer facets, and which decision forces it.

## Social & relationships

- B18 Opinion edges: each agent remembers how it feels about others, nudged by shared events (ate together +, helped +, stole −, kin +); friends cluster, enemies avoid. [M8.1]
- B19 Kin-biased behaviour: parentage is tracked (genealogy registry, `Bonds`, `KinMemory`); kin should also bias cooperation. [M8.1]
- B20 Inherited opinions: a child inherits a parent's friends and enemies, giving feuds that span generations. [M8.1]
- B21 Mood meter: needs + social + events; low mood makes an agent wander off, refuse work, pick fights or leave the tribe.
- B50 Per-candidate mate search: when Possessiveness vetoes an already-bonded candidate, look for an unbonded one further away instead of abandoning the attempt (`findMate` in `src/sim/systems/reproduction.ts`).
- B51 Group Loyalty axis (desertion, betrayal), kept separate from mate Fidelity. [M8.2]
- B52 Mate-guarding & jealousy: possessive creatures act against rivals; needs the conflict layer. [M8.5]

## Groups, tribes & leadership

- B22 Emergent tribes: clusters of near, friendly and related agents coalesce into a named, coloured group with a territory. [M8.2]
- B23 Prestige-based chief: the highest-prestige agent (age, strength, provisioning, allies) becomes leader. [M8.2]
- B24 Group goals: the chief sets a shared goal (migrate, defend, stockpile) that others weight into their own decisions. [M8.2]
- B25 Deference trait + schism: bold, low-deference agents ignore the chief and splinter into a new tribe. [M8.2]

## Economy & labour

- B26 Role specialization: agents drift into forager, hunter, water-carrier or builder by aptitude and group need; rides the skills axis. [M8.3]
- B27 Sharing vs. hoarding: generous agents give surplus to kin and friends and gain prestige; greedy ones hoard. [M8.3]
- B28 Communal stockpile: a shared food and resource pile, worth raiding. [M8.3]
- B29 Barter / trade: exchange of surplus goods between agents or groups. [M8.3]
- B30 Buildings & structures: placeable structures with effects (storage, shelter, workshops) that labour builds.

## Conflict

- B31 Resource competition: groups contest territory, water and food. [M8.5]
- B32 Raids & fights: attacks on rival stockpiles or territory; deaths. [M8.5]
- B33 Feuds & alliances: remembered enemies drive feuds; friendly groups ally. [M8.5]

## Life cycle & inheritance

- B34 Age-stage behaviour: kid / adult / old stages exist as data (adults breed, render scales size by age) but are otherwise inert; children can't work, elders decline.
- B35 Children need care: they can't work and must be provisioned, so families matter.
- B36 Elders: frail but hold knowledge that boosts tech.
- B37 Old-age maluses: falling energy and fertility with age (tapering male breeding, elder frailty), riding the Gompertz aging curve.
- B38 Richer gene model: genotype vs. phenotype, dominant/recessive and linked genes, over today's blend-plus-mutation of attribute and personality vectors.
- B39 Litter & clutch reproduction: the strategy is a per-species tag; `singleton` is wired, `litter` and `clutch` (eggs + incubation) are declared for future animals. [M7]
- B53 Inbreeding depression: a fitness penalty for consanguinity; close-kin mate avoidance in `reproduction.ts` is the only effect today.
- B54 Reproduction costs: conception costs no needs and gestation has no drawback for the mother (`reproduction.ts`).
- B55 Immigration / respawn knob, default off, for a never-empty sandbox; the default stays no safeguard ([decisions.md](decisions.md)).

## Presentation & observation

- B40 Chronicle / history log: record notable events (a chief elected, a war, a great forager dies) as readable stories. [M8.6]
- B41 More statistics: per-group breakdowns and food over time in the observability panel. [M8.6]
- B42 Extinction / population-crash signal: surface a "last of a species" or crashing-population event so the viewer sees a badly-tuned world dying out (an observation, not an intervention).
- B43 Named agents & groups, so the viewer can follow individuals and tribes.
- B44 God-tools (optional): light powers to poke the sim (drop food, cause drought, bless an agent); the control model is still open ([vision.md](vision.md)).
- B57 Family-graph layout: better crossing minimisation than a couple of barycenter sweeps, and playtest-tuned default ancestor / descendant / collateral reach (`src/ui/genealogy-layout.ts`).
- B58 More charts: stacked-area activity or needs over time, need averages, heatmaps (`src/ui/Charts.tsx`).
- B59 Perf panel extras: JS heap graph (Chromium only), named counters, spatial-grid occupancy heatmap, per-system per-tick timeline (`src/ui/PerfPanel.tsx`).
- B60 Chart.js weighs about 90 KB gzipped; register only the chart types in use (`src/ui/Charts.tsx`).
- B61 Finer in-sim date (months and days; the toolbar shows years only).

## Navigation & coordination

- B45 Directed exploration: exploring is a random wander; head for the nearest unexplored frontier or use a cheap curiosity heuristic, so an unlucky explorer with no useful memory does not simply die.
- B46 Town memory hub: a town as an immobile entity that merges memories with passers-by.
- B47 Stigmergy / trails: agents coordinate by leaving marks in the world (SimAnt-style pheromone trails) rather than explicit messaging.

## Engine & infrastructure

- B48 Save/load & serialization: none yet; matters once a run is worth keeping. `Memory`, `Bonds` and `KinMemory` hold `Set`/`Map` values and need real serializers first.
- B49 Simulation LOD: coarse-simulate distant agents, only once agent counts hurt.
- B62 Map generation extras: more biomes (savanna, swamp, taiga), lakes and rivers distinct from ocean (both are `Biome.Ocean` in `src/sim/map.ts`), rain shadow, erosion.
- B63 Streamed or chunked maps: the noise is evaluated at absolute coordinates, so it is chunk-ready; only if the finite map becomes a limit ([decisions.md](decisions.md)).
- B64 Behaviour tunables on the setup screen (need decay, speeds); it tunes only the map and starting populations (`src/ui/Setup.tsx`).
- B65 Browser perf baseline: measure 2,000 agents at 60 fps; the only figure is headless, about 15 ms per tick at 7,000 creatures.
- B66 Competing teams whose strategies can be compared: an early long-term goal absent from the vision; keep or drop it.
