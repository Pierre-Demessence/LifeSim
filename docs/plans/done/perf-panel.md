# Perf panel — a dedicated performance window

Status: **built** (`tsc` clean, 25/25 tests incl. determinism, build OK,
peer-reviewed LGTM) — awaiting Pierre's playtest.

Promote the two frame-timing numbers currently crammed into the toolbar
(`fps (low) · sim Xms`) into a proper **Perf** window: full frame statistics, a
live frame-time graph, a sim-vs-render split, and a **per-system cost
breakdown** ("what is consuming the most") — the headline feature. Reuses the
existing winkit `<Window>` + Chart.js foundation from the
[observability panel](done/observability-panel.md), so it slots in beside
Population / Activity / Deaths.

---

## Goal

Make performance **legible and diagnosable at a glance**, the same way the
observability panel made population dynamics legible. When fps drops, the panel
should answer *why*: is it the renderer or the sim, and which system inside the
sim.

### In scope

- **New `perf` panel** (winkit `<Window>`), toggled from the toolbar like the
  other panels.
- **Frame-stats header** — surface the full `FrameStats` readout that already
  exists but is hidden: avg fps, 1% low, 0.1% low, instantaneous fps, min/max
  frame time. Plus live population / entity count.
- **Live frame-time graph** (Chart.js line) fed from `FrameStats.history` —
  rolling per-frame durations with a 16.7 ms (60 fps) budget reference line.
- **Sim-vs-render split** — separate `render` frame time from the whole-frame
  wall time so the panel shows sim ms, render ms, and idle/other against the
  budget. (Today only whole-frame and sim are measured; render is not isolated.)
- **Per-system cost breakdown** — a live bar per system showing **average ms**
  with a **peak marker** (mirroring how the frame stats surface lows), gated so
  the instrumentation only runs while the panel is open.
- **Steps-per-frame + long-frame (hitch) counter** — how many sim steps ran this
  frame (explains fast-mode drops) and a count of frames over the hitch
  threshold in the recent window.
- **Toolbar cleanup** — remove the inline `fps (low) · sim ms` text entirely,
  leaving just a **Perf toggle button**; keep `tick · pop`.

### Out of scope (later)

- **JS heap graph** (`performance.memory`) — Chromium-only and coarse; a cheap
  fast-follow once the panel exists, not v1.
- **Named ad-hoc counters** (`FrameStats.setCounter`) for query/entity gauges —
  add instrumentation points as needs arise.
- **Spatial-grid occupancy heatmap** (cells used, avg entities/cell) — valuable
  for density tuning but its own feature.
- **Flame graph / per-system-per-tick timeline** — overkill for a local game.
- Persisting perf history across reloads — the window is a live monitor.

---

## Locked decisions

- **One panel, reuse the pattern.** New `PanelId = 'perf'`, a `<Window>` in
  [App.tsx](../../src/ui/App.tsx) with a `persistKey`, a `PANEL_TOGGLES` entry in
  [Toolbar.tsx](../../src/ui/Toolbar.tsx), and Chart.js via the existing
  `useChart` hook. No new charting dependency.
- **Frame data already exists — expose, don't recompute.** `renderStats` and
  `simStats` are `FrameStats` with avg/1%-low/0.1%-low/min/max/`history` already
  computed in [main.tsx](../../src/main.tsx). The panel reads them; the loop just
  needs to publish more of what it already has (via a small perf-snapshot signal
  rather than one signal per number).
- **Per-system timing is a side-channel — determinism is untouched.** Timings are
  wall-clock measurements that never feed back into sim state, so they are
  **excluded from `stateHash`** and the determinism test stays green. Wire it by
  wrapping each system's `run` at `scheduler.add` in
  [simulation.ts](../../src/sim/simulation.ts), accumulating per-system cost into
  a `name → FrameStats` map exposed on the `Simulation`. No engine change needed.
- **Instrumentation is gated.** Per-system timing adds two `performance.now()`
  calls per system per step. The wrapper is a no-op (single boolean check) unless
  a `profiling` flag is on, and the flag is driven by whether the Perf panel is
  open — so at high speed multipliers with the panel closed there is zero
  overhead.
- **Render timing is measured separately.** Add a `renderStats` sibling that
  times just the `renderScene` call, so the split (sim / render / other) is real
  and not inferred.
- **Publish on the existing UI throttle.** The perf snapshot is written on the
  same `UI_UPDATE_MS` cadence as the current fps update — no new timer, no extra
  re-render pressure.
- **Budget is measured, not hardcoded.** The frame budget is the monitor's
  refresh interval (75 Hz → 13.3 ms, not an assumed 16.7 ms), derived live from a
  low percentile of recent frame times (the fastest typical frames ≈ one refresh
  interval). The graph's budget reference line uses this same measured value.
- **A hitch is `> 3× the measured budget`.** Any frame slower than three times
  the measured refresh interval counts as a hitch, so it auto-adapts to 60 / 75 /
  144 Hz displays. `HITCH_BUDGET_MULTIPLE` is a tunable constant in `config.ts`.
- **Toolbar = Perf toggle only.** No fps text remains in the toolbar; all detail
  lives in the panel.
- **Per-system bars show avg + peak.** Rendered as lightweight HTML bars (reusing
  the `ls-track`/`ls-fill` pattern from the inspect panel), not a Chart.js chart —
  the peak is a marker inside each bar.

---

## Build order

### Layer 1 — Expose the frame stats we already have

- [x] Add a `perfSnapshot` signal to [store.ts](../../src/ui/store.ts) carrying
      avg/1%-low/0.1%-low/instant fps, min/max frame ms, sim ms, render ms,
      steps-this-frame, and a short frame-time history slice.
- [x] In [main.tsx](../../src/main.tsx): add a `drawStats` FrameStats timing
      the `renderScene` call; publish the full snapshot on the `UI_UPDATE_MS`
      throttle (gated on the panel being open). `uiFps`/`uiFpsLow`/`uiSimMs` are
      folded into the snapshot and removed.
- [x] Add `PanelId = 'perf'`, a `PANEL_TOGGLES` entry, and a `<Window>` in
      [App.tsx](../../src/ui/App.tsx) with a `PerfPanel` component rendering the
      stats header + budget bar.

### Layer 2 — Live frame-time graph

- [x] `PerfPanel` mounts a Chart.js line, fed from the `FrameStats.history` in
      the snapshot, with a reference line at the **measured** budget.
- [x] Show the sim / render / other split in the stats header against budget.

### Layer 3 — Per-system breakdown (headline feature)

- [x] In [simulation.ts](../../src/sim/simulation.ts): wrap each system at
      `scheduler.add` with a timer that accumulates into a per-system `FrameStats`
      map; expose it on the `Simulation` (`sim.profiler` with `enabled` flag +
      `timings` accessor). No-op when disabled.
- [x] Drive `enabled` from the Perf panel's open state.
- [x] `PerfPanel` renders live per-system avg-ms bars with a peak marker, plus
      steps-per-frame and a long-frame (hitch) count.

### Layer 4 — Toolbar cleanup + polish

- [x] Trim the toolbar to just the Perf toggle (no fps text); keep `tick · pop`.
- [x] Verify: `tsc` clean, determinism + existing tests green (timing excluded
      from `stateHash`), build OK.
- [x] Update [docs/features.md](../features.md) with the Perf panel entry.

---

## Resolved questions

- **Toolbar** → Perf toggle button only; no fps text remains.
- **Per-system bar** → average ms with a peak marker.
- **Hitch threshold** → `> 3×` the *measured* frame budget (refresh interval
  derived live), not a fixed ms — correctly handles non-60 Hz displays.
