# Observability panel + Preact UI foundation

Status: **built** (tsc clean, 18/18 tests, build OK, peer-reviewed LGTM) —
awaiting Pierre's visual playtest. Bundle grew ~90KB gzip (Chart.js); trimmable
later by registering only the used chart types.

Make the sim **legible**: charts and an event log that show what the population
is doing and why it lives or dies — the "observable at a glance" vision pillar,
and a prerequisite for tuning the population dynamics of the next sim tier
(reproduction). Ships on a new **Preact** UI foundation that later carries the
runtime map-tuning panel and the live editor.

---

## Goal

Two things at once, because the second needs the first:

1. **Adopt Preact** as the framework for UI *chrome* (HUD, panels, charts,
   future editor), porting the current hand-rolled HUD to it. The Canvas2D world
   render loop and the pure sim stay untouched — the framework is strictly for
   the DOM overlay.
2. **Build the observability panel**: population over time (per species),
   per-species activity mix, deaths over time by cause, and a live event ticker.

### In scope

- **Preact + build config**: `preact`, `@preact/signals`, `@preact/preset-vite`;
  JSX via `jsxImportSource: "preact"`. A signals bridge streams live sim stats to
  the UI without touching the render loop.
- **Port the HUD** ([overlay.ts](../../src/ui/overlay.ts)) to Preact components
  (stats, speed controls, inspect panel, hint); delete `overlay.ts`.
- **Pure metrics collector** (`src/metrics/`, DOM-free): samples the sim into
  ring buffers each ~second and drains the event stream each tick. Reusable
  headlessly.
- **Cause of death**: add the triggering need to the `died` event.
- **Charts** (Chart.js, mounted via a ref inside a Preact component):
  population line (per species), per-species activity stacked bar, deaths-by-cause
  over time, plus a Preact **event ticker** list.

### Out of scope (later)

- **Runtime map-generation tuning panel** (sliders + presets) — next feature, on
  this same foundation.
- **Live editor** (spawn creatures, trigger events, god-tools) — later.
- **Activity/needs *over time* stacked-area, need-average charts, heatmaps** —
  fast-follows once v1 lands.
- Rendering the world through Preact — never; the Canvas2D loop stays vanilla.

---

## Locked decisions

- **Preact, not React** — same JSX/hooks ergonomics at ~4KB; no feature we'd miss
  for a local game. Adopt now while the only UI to port is the small HUD.
- **Framework for chrome only.** Canvas2D world render loop + input + the pure,
  deterministic sim are untouched. Standard "game canvas + framework overlay".
- **Chart.js**, mounted via a ref inside a Preact component — framework-agnostic,
  canvas-based (streams cheaply), covers our current + future chart types. Avoid
  React-only SVG chart libs.
- **Activity buckets by `activeNeed`**: Water / Food / Rest (from Seek+Recover),
  plus Wander and Idle — species-agnostic, no satisfier lookup. Tallied **per
  species**.
- **Metrics are display-only**: a pure collector that reads sim state + events and
  never feeds back, so determinism is preserved.

---

## Design notes

### Preact foundation

- Deps: `preact`, `@preact/signals` (runtime), `@preact/preset-vite` (dev, JSX +
  HMR). `tsconfig`: `"jsx": "react-jsx"`, `"jsxImportSource": "preact"` (JSX is
  compatible with `erasableSyntaxOnly` / `verbatimModuleSyntax`).
- **Boundary**: `main.ts` keeps creating the canvas, sim, camera, input, and the
  RAF loop. A sibling overlay `<div>` hosts the Preact app (`render(<App/>, …)`).
- **Signals bridge**: the loop writes live values (tick, population, fps, selected
  creature, speed) into `@preact/signals` at ~10 Hz (not every frame); components
  read the signals and re-render fine-grained. Chart data lives in the collector's
  buffers, pushed to Chart.js via `chart.update('none')` on each sample.

### Metrics collector (`src/metrics/collector.ts`, pure)

- `sample(sim, tick)` every `SAMPLE_TICKS` (e.g. 10 = 1/sim-second): push
  per-species population and per-species activity-bucket counts into fixed-length
  **ring buffers** (bounded memory, scrolling window).
- `ingestEvents(events, tick)` each tick: tally deaths by cause (and eat/drink if
  useful) into a per-interval bucket, flushed into the time-series on sample.
- Activity classifier: `(action, activeNeed) → bucket` — Idle→Idle, Wander→Wander,
  Seek/Recover→ {Thirst:Water, Hunger:Food, Energy:Rest}.
- Pure and DOM-free, so a headless script/test can drive it to dump/verify stats.

### Cause of death

- `SimEvent` gains an optional `need` field. `death.ts` records the lethal need
  that tripped the grace timer (the first lethal need at 0, ascending NeedType)
  on the `died` event. Sim state/hash unchanged (event payload only).

### Charts (Preact + Chart.js)

- A `<Charts>` panel with one `<canvas>` per chart; each chart created in a
  `useEffect` from a ref and updated when its buffer changes:
  - **Population** — line, one dataset per species.
  - **Activity by species** — horizontal stacked bar, one bar per species,
    segments = activity buckets.
  - **Deaths by cause** — line/stacked-area over time, one dataset per need.
  - **Event ticker** — a plain Preact list of the last N events ("Deer #42 starved
    of thirst"); the seed of the future chronicle.
- Collapsible panel (toggle) so it never blocks the view.

### main.ts wiring

- After each step: render canvas (unchanged), then (throttled) update signals and
  `metrics.sample(...)`, and `metrics.ingestEvents(sim.events, tick)` each tick.
- Selection/inspect flows through a signal instead of the imperative overlay.

---

## Reuse / migration impact

- [src/ui/overlay.ts](../../src/ui/overlay.ts) — **deleted**; replaced by Preact
  components (`src/ui/` `App.tsx`, `Hud.tsx`, `InspectPanel.tsx`, `Charts.tsx`,
  `EventTicker.tsx`) + a `styles.css`.
- [src/main.ts](../../src/main.ts) — mounts the Preact overlay + signals bridge;
  RAF loop, input, camera, canvas render unchanged.
- [src/sim/events.ts](../../src/sim/events.ts) + [src/sim/systems/death.ts](../../src/sim/systems/death.ts)
  — `need` on the `died` event.
- `src/metrics/` — new pure collector.
- `tsconfig.json`, `vite.config.ts`, `package.json` — JSX + deps.

---

## Subtasks

- [x] Add deps (`preact`, `@preact/signals`, `chart.js`); configure JSX in
      `tsconfig.json` + `vite.config.ts`.
- [x] Cause-of-death: `need` (+ `species`) on `SimEvent`; set it in `death.ts`.
- [x] `src/metrics/collector.ts`: ring buffers, `sample`, `ingestEvents`, activity
      classifier (pure) + a headless unit test.
- [x] Preact scaffold: `App.tsx` + signals store; mount into an overlay div in
      `main.tsx`; signals bridge from the RAF loop (throttled).
- [x] Port HUD → `Hud.tsx` (stats + speed controls), `InspectPanel.tsx`, hint;
      `styles.css`; delete `overlay.ts`.
- [x] `Charts.tsx`: population line, per-species activity stacked bar,
      deaths-by-cause — Chart.js via refs. `EventTicker.tsx` list.
- [x] Validate: `npx tsc --noEmit`, `npm test` (18/18), `npm run build`; hand off
      for Pierre's visual playtest.
- [x] Peer-review loop (subagent), fix findings (docs sync + deaths-dataset
      guard), re-review to LGTM.
