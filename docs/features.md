# Features

LifeSim is a **god's-eye observer sandbox** (see [vision.md](vision.md)): you
watch autonomous agents self-organize rather than command them. The table below
is what exists today; the roadmap is the path toward the emergent-social layer
(tribes, leaders, economies, a history log) that is the long-term goal.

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

## Roadmap (near-term milestones)

- **M3** — Reproduction, aging, population growth/decline (with anti-extinction safeguards — see research Theme 4).
- **M4** — Storage and buildings with effects.
- **M5** — Processing chains (e.g. wheat → flour), tools.
- **M6** — Animals (flee, fight back, hunt); A*/JPS for moving targets.
- **M7** — Teams/factions and resource competition.

## Long-term direction (the emergent-social layer)

The near-term milestones are the survival + population substrate. On top of them,
the direction (see [vision.md](vision.md)) is the emergent-social layer that makes
the sim worth watching:

- **Relationships & families** — per-agent opinions, kinship, inherited feuds.
- **Tribes & leadership** — emergent groups, prestige-based chiefs, group goals, schisms.
- **Economy** — role specialization, sharing vs. hoarding, stockpiles, raids.
- **Tech progression** — a low-tech start advancing via the struggle→surplus loop (digging stick → fire → farming → …).
- **Food tiers** — berries/roots/meat/fish/cooked/sweet as observable incentives.
- **Mood & the chronicle** — a light mood meter and a readable history log of notable events.

## Design rules

- **Observability rule:** only simulate a variable if it changes a *visible*
  decision or behaviour. Food quality passes (agents visibly seek better food);
  a digestion system fails (invisible, tedious, changes no decision).
- **Depth × count is a fixed compute budget** — per-agent per-tick work stays lean
  so the sim holds thousands of agents.
