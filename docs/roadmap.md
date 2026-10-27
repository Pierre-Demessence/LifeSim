# Roadmap

Next ID: M9

The ordered build order for LifeSim. The [vision](vision.md) says what it aims
at, [features.md](features.md) what already works, and [backlog.md](backlog.md)
holds the candidate mechanics each milestone is specced from. Items are coarse;
each is planned in detail when its turn comes. The first item is what's next.

Order rule: build what the most things depend on first, and settle
expensive-to-reverse decisions before building on them.

## M5 Temperature *(environment)*

A need modifier driven by terrain (cold drains energy), which gives shelter and
fire a reason to exist. Day/night and seasons are later extensions.

Done when: creatures in cold biomes visibly lose energy faster, and that changes
where they survive.

## M6 Richer resources *(environment)*

Promote the tile resources worth watching into entities (trees that grow, bushes
that fruit), guided by the observability rule.

Done when: trees and fruiting bushes grow, ripen and die as entities on the
map, and foragers visibly follow where food ripens.

## M7 Animals *(ecosystem)*

Herbivores that graze first (the proof deer exists), then predators and prey,
then herding, all as parametrized species on the shared creature substrate.
Predators bring the first moving target, and with it obstacle routing: A\* with
a per-tick path budget and cache (JPS only if profiling says so), fed by a
per-team remembered-terrain map.

Done when: predators hunt prey and both coexist in a default world for several
generations, and chasing creatures route around obstacles.

## M8 Social & emergent layer *(the vision payoff)*

Built on the creature substrate and generations. Its keystone is utility-scored
decisions (backlog B11), so personality becomes the tilts that make behaviour
explainable; the per-individual data it rides on is designed in
[design/creature-data.md](design/creature-data.md). Pair bonds, kin cohesion,
close-kin avoidance and the genealogy graph already exist. Sub-items, in
roughly this order:

- M8.1 Relationships and opinions → families.
- M8.2 Tribes → leadership → group goals.
- M8.3 Economy: roles, sharing vs. hoarding, stockpiles.
- M8.4 Tech progression (fire → shelter → farming → storage), gated by the
  struggle → surplus loop.
- M8.5 Conflict: territory, raids, feuds, alliances.
- M8.6 Chronicle and statistics, built on the event stream: the "watchable"
  payoff.

Done when: groups, leaders and feuds arise from per-agent rules without
scripting, and the chronicle tells their story.
