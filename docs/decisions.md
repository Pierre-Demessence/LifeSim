# Decisions

Why things are this way and not the obvious alternative. Conventions and
invariants an agent must follow live in [AGENTS.md](../AGENTS.md).

## A species is a data record, not a class

People and animals share one substrate: movement, needs, navigation, death and
reproduction are generic systems, and a species differs only by its `Species`
record (need set, satisfiers, speed, diet, life and reproduction tuning, trait
medians). A new species is a new file in `src/sim/species/`, never new systems.

Rejected: a class or parallel system set per creature kind. It duplicates the
substrate and makes every later social mechanic species-specific.

## Tiles carry terrain fields; resources are a separate layer

A tile holds its biome plus elevation, temperature and moisture. Resources that
change (food bushes) live in their own layer (`src/sim/food.ts`), and the ones
worth watching become entities later (roadmap M6).

Rejected: storing resource amounts and regrow state in the tile itself, which
couples static generation to dynamic simulation state.

## The map is finite and configurable

Map size is a setup value. Rivers and seas are global structures, the target
population occupies a small area, and goal-seeking on an unbounded map forces a
windowed or hierarchical spatial layer. The noise is evaluated at absolute
coordinates, so streaming stays possible (backlog B63).

Rejected: an infinite or chunk-streamed world from the start.

## Navigation is knowledge-based, with no shared distance fields

Creatures head for the nearest tile they remember (seen or told) and explore
when they know of nothing, per the no-omniscience rule in
[vision.md](vision.md). Movement is a straight step with a wander detour.

Rejected:

- Flow fields to the nearest water or food (the textbook many-agents pattern,
  recommended by the research doc): they hand every creature global knowledge.
  The water flow-field survives only to pick water-reachable spawn tiles.
- Per-agent A\* now: no consumer yet. A\* arrives with the first moving target
  (predators, M7), with a per-tick path budget and cache, fed by a per-team
  remembered-terrain map, since per-individual terrain memory does not scale.

## The spatial index is on from the start

A hash grid over positions is enabled in `createSimulation`, so every position
change goes through `world.move`. Sharing, mate search and click-select all need
neighbour queries.

Rejected: brute-force neighbour scans until animals arrive, which would mean
retrofitting every movement call later.

## No anti-extinction safeguard

Surplus-gated breeding self-limits population, and a badly tuned world is meant
to be able to die out: extinction is an observable outcome, not a failure to
hide. `MAX_POPULATION` only suppresses conceptions as a performance ceiling.

Rejected: minimum-viable-population floors, regrowth floors or automatic
respawn (recommended by the research doc against the "atto-fox" effect). An
opt-in immigration knob, default off, stays possible (backlog B55).

## Mating runs on two sex-neutral axes: Fidelity and Possessiveness

Fidelity is "once bonded, do I seek others?"; Possessiveness is "will I mate
with someone already bonded?". Both are sex-neutral personality axes; any
male/female asymmetry is a per-sex phenotype offset in the species record.
Monogamy, polygyny, polyandry and free-for-all emerge from the pair: polygyny is
low-Fidelity males plus low-Possessiveness females; a faithful species is a
tight cap on Fidelity. Partners are a capped set (`Bonds`), so a creature with
several partners actively re-seeks all of them; `Life.mateId` is only the father
of the current pregnancy.

Rejected:

- A single "Loyalty" axis, or named polygyny / polyandry axes: they cannot
  express a monogamist who strays. Group loyalty (desertion, betrayal) is a
  separate future axis (backlog B51).
- Sex-specific logic in `reproduction.ts`.
- A single `partnerId` field, which remembers only the last mate.

## Decisions move to utility scoring, not planners or trees

The keystone of the social layer (M8) is turning hard need-priority into
utility scoring (backlog B11), so attributes and personality become the weights
and each choice is explainable in the inspect panel.

Rejected: a GOAP planner per agent (too costly for thousands of agents every
tick) and behaviour trees as the backbone. A small sequence layer inside one
chosen action stays an option once actions gain steps.
