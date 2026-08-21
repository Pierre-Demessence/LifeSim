# Genealogy graph + consanguinity

Status: **built.** tsc clean, 56/56 tests, build OK. Awaiting Pierre's playtest.

## Part A — consanguinity (sim)

Breeding is currently unrestricted by kinship (a creature can mate with its
parent/sibling/child). Add **graded avoidance of close kin**:

- Add `motherId` / `fatherId` to the `Life` component (−1 for founders), set at
  birth. Cheap, deterministic, folded into the state hash. This lets the *sim*
  check relatedness in the hot loop (parentage previously lived only in the
  display-only genealogy table).
- In reproduction, once the nearest eligible male is found, compute a **relatedness
  penalty** and roll `ctx.lifeRng()` to possibly **avoid** the pairing this attempt:
  - parent ↔ child: heaviest (`INCEST_PARENT_CHILD_AVOID`).
  - siblings (share a parent): next (`INCEST_SIBLING_AVOID`).
  - cousins and beyond: unrestricted (their ancestors are often dead / out of the
    ECS, and cousin pairing is historically normal). Only close kin (r≈0.5) are
    checkable cheaply from stored parent ids.
- One `lifeRng` draw only when the found mate is close kin → deterministic.

## Part B — graphical family graph (UI)

A full family view is a **DAG, not a tree** — cousins share grandparents (a
diamond) even without inbreeding; incest just adds generation-skipping edges, never
cycles (a parent is always born before a child). So the view is a **layered graph**,
one node per person, no duplication.

- `src/ui/genealogy-layout.ts` (pure, testable): `buildFamilyGraph(genealogy,
  focusId, radius, maxNodes)` → BFS the kinship graph (parents + children) within
  `radius` relationship-steps from the focus, assign each person a **generation**
  (topological longest-path: `gen = max(parentGen)+1`, founders 0), order within
  each layer to reduce crossings (birth order + a couple of barycenter sweeps), and
  emit `nodes[{id, gen, x, y, person}]` + `edges[{child, parent}]`. Capped at
  `maxNodes` for pathological fan-outs (deer).
- `GenealogyPanel.tsx`: render the graph as **SVG** — nodes coloured by sex, the
  focus highlighted, parent→child edges (and mate-links between a child's two
  parents), each node labelled `#id · years · cause`. **Pan/zoom** via a transform
  group (drag + wheel). Click a node to re-root (`uiGenealogyFocus`). A radius
  control bounds how many relationship-steps out to show.

## Build order

- [x] `Life.motherId/fatherId` + set at birth + founders −1 + fold into hash.
- [x] Incest config constants; graded relatedness penalty + avoidance roll in reproduction.
- [x] Tests: determinism holds; parents recorded on the newborn Life.
- [x] `genealogy-layout.ts` pure builder + tests (generations, radius bound, cap).
- [x] `GenealogyPanel.tsx` SVG graph + pan/zoom + click-to-reroot + radius control.
- [x] Docs: features.md, codebase.md.

## Deferred

- Crossing-minimisation beyond a couple of barycenter sweeps; marriage/union nodes;
  inbreeding-depression fitness penalty; naming.
