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
| Needs | Thirst, hunger, energy satisfaction meters that decay each tick. | High |
| Utility AI | Agents act on the most-urgent need (seek water / seek food / rest / wander). | High |
| Water flow-field | Precomputed BFS field; water-seeking needs zero per-agent pathfinding. | High |
| Food & foraging (M2) | Bushes on grassland/forest that deplete when eaten and regrow on a timer; a rebuilt "distance-to-any-food" flow-field routes agents. | High |
| Drink / eat / rest / death | Thirst at water, hunger at bushes, energy while resting; death when any need bottoms out (all three lethal). | High |
| Carrying capacity (M2) | Emergent — bush density × regrow rate sets how many agents the map sustains; overshoot starves some. | Medium |
| Rendering | Cached terrain blit + food overlay + culled agent squares, coloured by action. | Medium |
| Inspect + controls | Click-to-inspect an agent; tick / population / FPS readouts; speed control. | Medium |
