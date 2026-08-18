# Window lib (`winkit`) + panelized observability UI

Status: **built** (tsc clean, 18/18 tests, build OK, peer-reviewed LGTM) —
awaiting Pierre's visual playtest.

Generalize the movable/resizable panel pattern (built ad-hoc twice before) into a
small, **app-agnostic** Preact window library living in `src/winkit/`, then
rebuild the observability UI as windows: each chart, the event ticker, and the
inspect panel become their own resizable windows, driven by a fixed toolbar. Also
fixes the blank activity chart (rebuilt with real space).

The lib is self-contained so it can later be lifted into its own repo unchanged.

---

## Goal

1. **`winkit`** — a reusable Preact window system: floating panels with drag,
   resize, minimize, close, focus-to-front z-order, and optional localStorage
   layout persistence. Knows nothing about LifeSim.
2. **Panelize the UI** — each observability chart (Population, Activity, Deaths),
   the Event ticker, and Inspect become `winkit` windows; a fixed **toolbar**
   (speed + tick/pop/fps + a toggle per window) opens/closes them.
3. **Fix the activity chart** (currently blank) while rebuilding it in a window.

### In scope

- **`src/winkit/`** library (barrel `index.ts` = public API):
  - `<WindowLayer>` — coordinate space + z-order manager (click brings to front).
  - `<Window>` — title bar (drag + minimize + close), body (`children`), resize
    handle; controlled `open` by the parent; optional `persistKey` for
    localStorage position/size/minimized persistence.
  - `useDrag` / `useResize` hooks, exported types, scoped `wk-`-prefixed CSS
    themeable via CSS variables, and a folder `README.md` documenting the API.
- **App integration** (`src/ui/`):
  - A fixed **Toolbar** (speed controls + stats + a button per toggleable window).
  - Window open-state as **signals** (app-owned); `<WindowLayer>` renders the open
    windows with chart/ticker/inspect content inside.
  - Rebuild `Charts` content as per-window components; fix the activity bar.

### Out of scope (later)

- Docking / snapping / tabbed windows — v1 is free-floating only.
- Extraction of `winkit` to its own repo — only once it proves itself here.
- Map-tuning panel / live editor — future windows on this same system.

---

## Locked decisions

- **`winkit` is a standalone lib** in `src/winkit/`, depending only on Preact,
  with zero LifeSim coupling — extraction-ready.
- **State split**: the app owns which windows are open (signals + toolbar); the
  lib owns each window's drag/resize/minimize/z-order.
- **Persistence in v1**: `<Window persistKey>` saves/restores position, size, and
  minimized state to localStorage (a web primitive, no app coupling).
- **Fixed top toolbar**: speed (pause/1×/fast) + tick/pop/fps + one toggle per
  window. The toolbar is app-level (it knows which windows exist).
- **Custom, not a library** (WinBox etc.) — integrates natively with Preact +
  signals, no vanilla-DOM bridge.

---

## Design notes

### `winkit` public API

```tsx
// index.ts
export { WindowLayer } from './WindowLayer';
export { Window } from './Window';
export type { Point, Size, WindowProps } from './types';

interface WindowProps {
  title: string;
  open: boolean; //             parent-controlled visibility
  defaultPosition?: Point;
  defaultSize?: Size;
  minSize?: Size;
  persistKey?: string; //       localStorage key for layout persistence
  onClose?: () => void;
  children?: ComponentChildren;
}
```

- **`WindowLayer`** holds a z-order context: `focus(id) → zIndex` (incrementing
  counter). A `Window` calls `focus` on pointer-down so the active window rises.
- **`Window`** manages its own `position` / `size` / `minimized` via internal
  state, seeded from `defaultPosition/Size` or restored from `persistKey`. Drag
  from the title bar; resize from a bottom-right handle (respect `minSize`);
  minimize collapses the body; close calls `onClose`. Changes persist (debounced)
  when `persistKey` is set. Window stays within the viewport bounds.
- **Styling**: `winkit.css`, all classes `wk-*`, colors via CSS variables
  (`--wk-bg`, `--wk-border`, `--wk-title`, …) with sensible dark defaults the app
  can override. Chart canvases inside use `responsive: true` +
  `maintainAspectRatio: false`, so Chart.js resizes with the window.

### App integration (`src/ui/`)

- `store.ts` gains a `panels` signal (e.g. `{ population, activity, deaths,
  events, inspect }` booleans) — app-owned open state.
- `Toolbar.tsx` (fixed, non-closable): speed buttons + `tick·pop·fps` + a toggle
  button per panel.
- `App.tsx`: renders `<Toolbar>` + `<WindowLayer>` containing a `<Window>` per
  open panel, each wrapping its content component (`PopulationChart`,
  `ActivityChart`, `DeathsChart`, `EventTicker`, `InspectPanel`).
- Chart components each own one Chart.js instance (ref + effect), updating on
  `uiSampleVersion`. The **activity chart is rebuilt** with a verified horizontal
  stacked-bar config now that it has room; if it was a sizing issue, the resizable
  window fixes it.
- The old fixed HUD bar and single collapsible charts panel are removed; inspect
  becomes a window (auto-open on selection).

### Migration

- Delete the current `Charts.tsx` single-panel + `ls-charts*` styles; split into
  per-chart components.
- `Hud.tsx` → `Toolbar.tsx` (adds window toggles). `InspectPanel.tsx` becomes a
  window body. `EventTicker.tsx` becomes a window body.
- `styles.css` keeps app chrome (toolbar, hint); window chrome moves to
  `winkit/winkit.css`.

---

## Subtasks

- [x] `src/winkit/`: `types.ts`, `WindowLayer.tsx` (z-order context),
      `Window.tsx` (drag/resize/minimize/close), `useDrag`/`useResize`,
      `winkit.css`, `index.ts` barrel, `README.md`.
- [x] Layout persistence: `persistKey` load/save (localStorage, debounced, bounded).
- [x] `store.ts`: `panels` open-state signals.
- [x] `Toolbar.tsx`: speed + stats + per-window toggles; remove old HUD bar.
- [x] Split charts into `PopulationChart` / `ActivityChart` / `DeathsChart`
      components; **fix the activity bar**; `EventTicker` + `InspectPanel` as
      window bodies.
- [x] `App.tsx`: `<WindowLayer>` + a `<Window>` per open panel; inspect auto-opens
      on select.
- [x] Validate: `npx tsc --noEmit`, `npm test`, `npm run build`; hand off for
      Pierre's visual playtest.
- [x] Peer-review loop (subagent), fix findings, re-review to LGTM.
