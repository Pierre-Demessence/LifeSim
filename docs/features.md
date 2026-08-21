# Features

LifeSim is a **god's-eye observer sandbox** (see [vision.md](vision.md)): you
watch autonomous agents self-organize rather than command them. This page lists
what exists today. For where it's heading, see the [roadmap](roadmap.md) (build
order) and [ideas.md](ideas.md) (the backlog); for the design principles, see the
[vision](vision.md).

## Current (Milestones 1–2)

| Feature | Description | Criticality |
| --- | --- | --- |
| Deterministic core | Seeded RNG, fixed system order, state-hash verified (incl. food). | Critical |
| Fixed-timestep loop | Sim at 10 Hz decoupled from a 60fps render loop; pause / 1× / fast. | Critical |
| Terrain map | Configurable-size tiles with **biomes** (ocean, beach, grassland, forest, desert, tundra, mountain) from noise-driven elevation / temperature / moisture fields, plus seas and downhill-traced rivers. | High |
| Unified creature model | A creature is data, not a class: needs / diet / speed / lethality come from a **Species** record. Humans and a proof **deer** (grazes grassland) run the same systems. | High |
| Needs (data-driven) | Per-species need slots (thirst, hunger, energy) that decay each tick; adding a need is data, not a system rewrite. | High |
| Utility AI | Creatures act on the most-urgent active need via a per-species satisfier (drink / forage / graze / rest), else wander. | High |
| Water flow-field | Precomputed BFS field; water-seeking needs zero per-creature pathfinding. | High |
| Food & foraging (M2) | Bushes on grassland/forest that deplete when eaten and regrow on a timer; a rebuilt "distance-to-any-food" flow-field routes foragers. | High |
| Recover / death | Drink at water, forage bushes, graze grassland, rest in place; death when any lethal need bottoms out. | High |
| Individual attributes | Six per-creature stats (Strength, Agility, Endurance, Intelligence, Focus, Perception) rolled at spawn from a species-tuned bell curve (median common, extremes rare; per-species medians and caps). **Agility scales movement speed** so individuals visibly differ; all shown in the inspect panel. First wired layer of the [individual-depth data model](design/creature-data.md). | Medium |
| Events | Deterministic per-tick event stream (died / ate / drank) for the future chronicle & statistics. | Medium |
| Carrying capacity (M2) | Emergent — resource density × regrow sets how many creatures the map sustains; overshoot starves some. | Medium |
| Rendering | Cached terrain blit + food overlay + culled creature squares, coloured by species. | Medium |
| Inspect + controls | Click-to-inspect a creature (species, action, needs, attributes); tick / population readouts; speed control. | Medium |
| Observability panel | Preact + Chart.js charts: population over time (per species), activity mix by species, deaths by cause, and a live event ticker; fed by a pure (headless-usable) metrics collector. Each chart/ticker lives in its own draggable, resizable window whose layout **and open/closed state persist** across reloads. | Medium |
| Perf panel | Frame-timing window: fps (avg / 1% / 0.1% low), frame-time graph against the **measured** display budget, sim vs. render vs. other split, steps-per-frame, hitch count, and a **per-system cost breakdown** (avg + peak) so you can see what the sim spends its time on. Timing is a side-channel (determinism unaffected) and only runs while the panel is open. | Low |
| Setup screen & map tuning | Pre-game panel: tune world-generation knobs (seed, biome scale, sea level, map size, rivers, latitude/island falloff) and starting populations against a **live map preview**; named presets + localStorage persistence (config saved, map rebuilt on reload). A **New simulation** button returns to it. | Medium |
