# Genealogy tree

Status: **built.** tsc clean, 53/53 tests, build OK. Awaiting Pierre's playtest.

A **Genealogy** panel: click a creature to see its ancestors and descendants,
built on the reproduction/aging layer (roadmap step 4). Groundwork for the later
families/kinship social layer.

## The dead-people decision (the crux)

Dead creatures are fully removed from the ECS (`queueDestroy`). Keeping them *in
the sim* would force every system to skip them and grow the stores unbounded — the
wrong place. Instead a **display-only side-table** (like the metrics collector)
keeps a permanent copy of every creature, fed by the `born`/`died` events and
read-only against sim state, so it never touches the hot loop or the determinism
hash.

## What it stores

`src/metrics/genealogy.ts` — a `Person` per creature: `id, species, sex,
birthTick, motherId, fatherId, attributes (copied at birth), deathTick,
deathCause, childrenIds`. Only the **stable** data (identity, sex, birth, parents,
attributes, death) — not transient position/needs. Derived on demand: age-at-death
(`deathTick − birthTick`), cause, ancestor attributes, and descendants (the
children index). Founders (the initial population, which have no `born` event) are
seeded once as rootless people. **Unbounded** for now (records are tiny); prune
later only if a very long run's memory bites.

## The panel

`src/ui/GenealogyPanel.tsx` — an indented, clickable text tree: the focused person
(with attributes), then ancestors (parents → grandparents, capped at 4
generations) and descendants (children → …, also capped). Each node shows
`#id · sex · species · birth/death years · age · cause`, and clicking it re-roots
the tree on that person (so you can walk the lineage of the dead). Clicking a
creature in the world sets the initial focus (`uiGenealogyFocus` signal).

## Wiring

- `main.tsx`: each session builds a `createGenealogy()`, seeds founders, and calls
  `genealogy.record(sim)` per tick in `collectTick`; selecting a creature sets the
  focus; the registry is passed to `App`.
- New `genealogy` window id (toolbar toggle + persisted like the others).

## Deferred

- Graphical (SVG) tree; history pruning/caps; named agents; kin-biased behaviour
  (the social-layer payoff, roadmap step 8).
