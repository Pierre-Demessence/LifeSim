# Observability v2 — dates, population pyramid, per-species filter, stats

Status: **built.** tsc clean, 50/50 tests, build OK. Awaiting Pierre's playtest.

Follow-up to roadmap step 4 (reproduction/aging), giving the
tools to actually *study* the generational sim.

Adds four things Pierre asked for after playtesting the life-cycle:

1. **In-sim date.** Show the current **year** alongside the tick counter (start at
   year 1). Year = `floor(tick / TICKS_PER_YEAR) + 1`. Ticks stay for precision;
   years make "how many generations have passed" legible.
2. **Population pyramid** (per species) — a diverging horizontal bar of age
   brackets, males one side / females the other, for the **selected** species.
3. **Per-species filter.** A species dropdown (shared signal) drives the pyramid
   **and** the deaths-by-cause chart, so each shows one species at a time instead
   of all at once.
4. **Statistics panel** (per selected species) — youngest/oldest/average age, live
   counts (total, males, females, pregnant), cumulative births & deaths, and the
   **% of deaths by cause since start**.

## Design

- **Shared selector.** `uiSelectedSpecies` signal (default 0); a small `<select>`
  rendered in the pyramid, deaths, and stats panels binds to it.
- **Collector changes** (pure, DOM-free, determinism-untouched):
  - Deaths become **per-species**: `deaths[species][cause][sample]` time-series +
    `deathAccum[species][cause]`, keyed off `SimEvent.species`.
  - Cumulative-since-start counters (not ring-buffered): `deathTotals[species][cause]`
    and `birthTotals[species]`, for the stats panel's percentages.
  - `snapshotPyramid(sim, speciesId)` → `{ labels, male[], female[] }`, bucketing
    living creatures into a fixed number of age brackets spanning
    `[0, mortalityRareYears]` (bracket size adapts per species).
  - `snapshotStats(sim, speciesId)` → live count/males/females/pregnant/
    youngest/oldest/average age + cumulative births/deaths/deaths-by-cause.
- **Charts.** `PyramidChart` (diverging bar: male values negated); `DeathsChart`
  reads `deaths[selected]` and grows a dropdown; new `StatsPanel` renders plain
  readouts on the sample cadence.
- **Panels.** New `pyramid` + `stats` window ids: added to `PanelId`,
  `DEFAULT_PANELS`, `PERSISTED_PANELS`, the toolbar toggles, and `App` windows.

## Build order

- [x] `uiSelectedSpecies` signal + `pyramid`/`stats` in `PanelId`; persistence defaults.
- [x] Collector: per-species deaths + cumulative totals + births; `snapshotPyramid`; `snapshotStats`.
- [x] `PyramidChart` + shared `SpeciesSelect`; wire the dropdown into deaths too.
- [x] `StatsPanel` component.
- [x] `App` windows + `Toolbar` toggles + **year** readout.
- [x] Update `metrics.test.ts` for per-species deaths; add pyramid/stats smoke tests.
- [x] Docs: features.md row; tick the statistics idea expansion in ideas.md.

## Open

- Pyramid bracket count (default ~10, adapts per species) — tune if too coarse/fine.
- Later date detail (months/days) is deferred; years only for now.

## Playtest fixes (2026-08-21)

- Pyramid x-axis is forced **symmetric** (`min/max = ±maxCount`) so the centre
  line no longer shifts when one sex outnumbers the other.
- The **activity** chart got the species dropdown too (population stays global —
  useful for prey/predator comparison later).
- Fixed an unrelated speed bug: the frame accumulator is now clamped to one
  frame's worth of ticks, so a very high multiplier the CPU can't keep up with no
  longer banks a backlog that keeps the sim fast after you lower the speed.
