# Features

## Current (Milestone 1 — Foundation)

| Feature | Description | Criticality |
| --- | --- | --- |
| Deterministic core | Seeded RNG, fixed system order, state-hash verified. | Critical |
| Fixed-timestep loop | Sim at 10 Hz decoupled from a 60fps render loop; pause / 1× / fast. | Critical |
| Terrain map | 256×256 tiles — grass, water, dirt, tree — deterministically generated. | High |
| Needs | Thirst, hunger, energy satisfaction meters that decay each tick. | High |
| Utility AI | Agents pick the most urgent action (seek water / rest / wander). | High |
| Water flow-field | Precomputed BFS field; water-seeking needs zero per-agent pathfinding. | High |
| Drink / rest / death | Thirst refills at water, energy while resting; death when a lethal need bottoms out. | High |
| Rendering | Cached terrain blit + culled agent squares, coloured by action. | Medium |
| Inspect + controls | Click-to-inspect an agent; tick / population / FPS readouts; speed control. | Medium |

## Roadmap (later milestones)

- **M2** — Food sources + eating (closes the hunger loop); general A* + path budget.
- **M3** — Reproduction, aging, population growth/decline dynamics.
- **M4** — Storage and buildings with effects.
- **M5** — Processing chains (e.g. wheat → flour), tools.
- **M6** — Animals (flee, fight back, hunt).
- **M7** — Teams/factions and resource competition.

Scope discipline: **depth × count is a fixed compute budget** — per-agent
per-tick work stays lean so the sim holds thousands of agents.
