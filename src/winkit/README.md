# winkit

A tiny, self-contained floating-window system for Preact. Drag, resize,
minimize, close, click-to-front stacking, and optional localStorage layout
persistence. Depends only on Preact — no coupling to any host app, so it can be
lifted into its own package unchanged.

## Usage

```tsx
import { Window, WindowLayer } from './winkit';

function App() {
  const open = useSignal(true);
  return (
    <WindowLayer>
      <Window
        title="Population"
        open={open.value}
        defaultPosition={{ x: 24, y: 64 }}
        defaultSize={{ w: 340, h: 240 }}
        minSize={{ w: 200, h: 140 }}
        persistKey="app.win.population"
        onClose={() => { open.value = false; }}
      >
        <MyChart />
      </Window>
    </WindowLayer>
  );
}
```

## API

- **`<WindowLayer>`** — a full-viewport, click-through container that hosts
  windows and manages their z-order. Empty areas pass pointer events through to
  whatever is behind (e.g. a `<canvas>`).
- **`<Window>`** — a floating panel. Props (`WindowProps`):
  - `title: string`
  - `open: boolean` — parent-controlled visibility. When false the window
    renders nothing but stays mounted, so its layout state (position/size/
    minimized) is kept.
  - `defaultPosition?`, `defaultSize?`, `minSize?`
  - `persistKey?: string` — when set, position/size/minimized persist to
    localStorage (minimized survives page reloads; reopening a window that was
    closed shows it restored, not minimized).
  - `storage?: StorageLike` — where the layout is persisted (`{ getItem,
    setItem }`). Defaults to `localStorage`; pass a stable object to route
    persistence elsewhere (e.g. a shared app save blob).
  - `onClose?: () => void`
  - `children`

The host app owns *which* windows are open; the lib owns each window's behavior.

## Theming

All classes are prefixed `wk-`. Colors come from CSS variables with dark
defaults — override on any ancestor:

```css
:root {
  --wk-bg: rgba(16, 20, 26, 0.95);
  --wk-border: #2a3138;
  --wk-title: #1b222a;
  --wk-fg: #e6e8ea;
}
```

## Scope

Free-floating windows only. Docking, snapping, and tabbing are intentionally out
of scope for now.
