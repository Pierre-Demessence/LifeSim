# Tech stack

| Area | Choice | Minimum |
| --- | --- | --- |
| Language | TypeScript (strict, `erasableSyntaxOnly`, `verbatimModuleSyntax`) | 5.9 |
| ECS engine | `@pierre/ecs` (local `file:` sibling dependency) | pre-release |
| Bundler / dev server | Vite | 8 |
| Tests | Vitest (node environment) | 4 |
| Rendering | HTML5 Canvas 2D (hand-drawn; swappable) | — |
| UI framework | Preact + `@preact/signals` (UI chrome only) | 10 |
| Window UI | `@pierre/winkit` (local `file:` sibling; floating panels) | 0.1 |
| Charts | Chart.js (canvas) | 4 |
| Runtime target | Modern evergreen browsers (ES2023, DOM) | — |

## Notes

- **No build step for the engine.** Its `package.json` `exports` point at
  TypeScript sources, which Vite/Vitest transpile directly. Edits in the engine
  are picked up live.
- **Rendering is deliberately simple** (colored squares) so the simulation, not
  the renderer, is the bottleneck. A WebGL instanced path can slot in behind the
  same render call if agent counts demand it.
- **Determinism** relies on the engine's seeded RNG (mulberry32); no
  `Math.random`, `Date.now`, or wall-clock reads inside simulation code.
- **UI framework boundary.** Preact renders only the UI chrome (HUD, panels,
  charts); the Canvas2D world loop and the pure sim never go through it. Charts
  use Chart.js mounted via a ref inside a Preact component.
