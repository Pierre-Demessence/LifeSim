# Genealogy layout v2 — bloodline, unions, cleaner layout

Status: **built.** tsc clean, 57/57 tests, build OK. Awaiting Pierre's playtest.

## Problems (from playtest)

1. **Irrelevant people.** The current graph walks parent↔child links symmetrically
   by hop count, which conflates **blood kin** with **affines/in-laws**: from a
   grandchild it goes up to the child's *spouse* (married in) and then the
   spouse's parents — at the same "distance" as a genuinely-relevant
   great-grandchild. In-law families sprawl.
2. **Messy layout.** Straight diagonal edges cross heavily; too many collaterals
   spread horizontally.

## The model: unions, not couples

Mating is **many-to-many** (no fixed pair bond yet — a creature can co-parent with
several partners; future harems/polygamy/serial partners keep it that way). So the
layout unit is **not a couple** but a **union**: a distinct `(motherId, fatherId)`
pair that produced children, plus that pair's **full-sibling** child set. A person
can belong to **many** unions (one per partner they had children with). This is how
genealogy tools model it and it handles monogamy, promiscuity, and harems alike.

- **Union node** (a small "bus bar"): both parents connect to it; all its children
  hang from it. A person with 3 partners simply has 3 union bars beneath them.
- Rendering edges as **parent → union bar → child** elbows (drop, across, drop)
  removes most crossings and reads like a real family tree.

## Traversal: bloodline + spouses as leaves

Replace the symmetric hop-BFS with a directed, typed walk from the focus:

- **Up** `ancestorDepth` generations (parents, grandparents, …).
- **Down** `descendantDepth` generations (children, grandchildren, …) — generous,
  so deep descent is visible ("more vertical").
- **Collaterals** bounded by a small separate `collateralBreadth` (siblings, and
  optionally first cousins/uncles via one up-then-down step) — "less horizontal".
- **Spouses-as-leaves:** when a shown person has children in view, include the
  child's **other parent as a leaf** (drawn for context via the union bar) but
  **never expanded** — no in-law parents or their other unions. This is the single
  rule that deletes the sprawl.

Separate reach knobs (ancestor depth / descendant depth / collateral breadth)
replace the single `radius`, giving the asymmetric "tall not wide" shape.

## Layout

- Generations = layers (as today: topological, parent above child).
- Within a layer, order by **union grouping** — keep a union's children contiguous
  and centre them under the midpoint of their two parents; keep siblings together.
- Barycenter sweeps over union groups (not individuals) to order layers.
- A person in multiple unions: place them once; their several union bars fan out
  beneath them, each centred on its own child group.
- Elbow edges through union bars.

## Build order

- [x] `genealogy-layout.ts`: directed bloodline traversal (up/down/collateral +
      spouse-leaves); build **union** groups; layer + barycenter ordering; emit
      nodes (with `leaf`) + unions.
- [x] `GenealogyPanel.tsx`: render union bus-bars + elbow edges; replace the single
      `reach` control with ancestor / descendant / collateral knobs; leaves dashed.
- [x] Tests: unions group full siblings, have an in-view parent, children one gen
      below parents; empty focus; determinism-free (pure).
- [x] Docs: features.md, codebase.md.

## Open

- Default depths (e.g. up 4 / down 5 / collateral 1) — tune in playtest.
- Whether to show union bars explicitly or imply them (start explicit — clearest
  for many-partner cases).
