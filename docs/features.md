# Features

## Current (Milestones 1–2)

| Feature | Description | Criticality |
| --- | --- | --- |
| Deterministic core | Seeded RNG, fixed system order, state-hash verified (incl. food). | Critical |
| Fixed-timestep loop | Sim at 10 Hz decoupled from a 60fps render loop; pause / 1× / fast. | Critical |
| Terrain map | 256×256 tiles — grass, water, dirt, tree — deterministically generated. | High |
| Needs | Thirst, hunger, energy satisfaction meters that decay each tick. | High |
| Utility AI | Agents act on the most-urgent need (seek water / seek food / rest / wander). | High |
| Water flow-field | Precomputed BFS field; water-seeking needs zero per-agent pathfinding. | High |
| Food & foraging (M2) | Bushes on grass that deplete when eaten and regrow on a timer; a rebuilt "distance-to-any-food" flow-field routes agents. | High |
| Drink / eat / rest / death | Thirst at water, hunger at bushes, energy while resting; death when any need bottoms out (all three lethal). | High |
| Carrying capacity (M2) | Emergent — bush density × regrow rate sets how many agents the map sustains; overshoot starves some. | Medium |
| Rendering | Cached terrain blit + food overlay + culled agent squares, coloured by action. | Medium |
| Inspect + controls | Click-to-inspect an agent; tick / population / FPS readouts; speed control. | Medium |

## Roadmap (later milestones)

- **M3** — Reproduction, aging, population growth/decline (with anti-extinction safeguards — see research Theme 4).
- **M4** — Storage and buildings with effects.
- **M5** — Processing chains (e.g. wheat → flour), tools.
- **M6** — Animals (flee, fight back, hunt); A*/JPS for moving targets.
- **M7** — Teams/factions and resource competition.

Scope discipline: **depth × count is a fixed compute budget** — per-agent
per-tick work stays lean so the sim holds thousands of agents.
