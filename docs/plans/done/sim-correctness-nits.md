# Sim correctness fixes

Status: **done** — tsc clean, 68/68 tests, build OK, peer-reviewed LGTM.

Four small correctness gaps found in a project review. Each is local; together
they tighten the death path, the pair-bond invariant, and determinism coverage.

## Goals (EARS)

- WHEN a creature is killed by any cause, THE SYSTEM SHALL emit exactly one
  `Died` event for it, even if another death cause fires in the same tick.
- WHILE a creature is marked dying this tick, THE SYSTEM SHALL NOT let it
  conceive, give birth, or be chosen as a mate.
- WHEN a creature dies, THE SYSTEM SHALL remove it from every partner's bond set
  (both sexes) and start each surviving partner's grieving span at that tick.
- THE SYSTEM SHALL gate new conceptions on a population count taken at the start
  of the reproduction pass, excluding creatures dying this tick (no live `.size`
  read mid-tick).
- THE SYSTEM SHALL include each creature's remembered water/food tiles, goal
  tile, wander target and starvation counter in the state hash.

## Locked decisions

- One `killCreature(ctx, id, cause)` helper (`src/sim/kill.ts`) is the only
  death path; `death` and `mortality` both call it. A per-tick `ctx.dying` set
  (cleared in `step`) dedupes.
- Order becomes `recover → death → mortality → reproduction`, so reproduction
  sees every death of the tick. Runs reshuffle (lifeRng draw order changes);
  there are no golden hashes, only same-seed equality.
- Grief starts at the partner's death, not at the survivor's next fertile check.
  Reproduction no longer prunes dead bonds (the invariant makes them impossible).
- A mother dying at term loses the pregnancy (a dying creature takes no actions).

## Checklist

- [x] Failing tests: single `Died` per creature per tick; bond detach + grief on
      death; no birth/conception from a dying creature; hash sensitivity to
      memory / goal / target / starvation counter.
- [x] `ctx.dying` + `killCreature`; route `death.ts` and `mortality.ts` through it.
- [x] Reorder systems; reproduction skips dying creatures and dying mates;
      snapshot population for `MAX_POPULATION`; drop the bond-prune loop.
- [x] Extend `computeStateHash`.
- [x] `npx tsc --noEmit`, `npm test`, `npm run build`.
- [x] Update `docs/codebase.md` (kill.ts, system order note) and
      `docs/agent/README.md` (single death path invariant).
- [x] Peer review (subagent) until LGTM.
