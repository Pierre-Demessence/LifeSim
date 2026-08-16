# Tech stack

| Area | Choice | Minimum |
| --- | --- | --- |
| Language | TypeScript (strict, `erasableSyntaxOnly`, `verbatimModuleSyntax`) | 5.9 |
| ECS engine | `@pierre/ecs` (local `file:` sibling dependency) | pre-release |
| Bundler / dev server | Vite | 8 |
| Tests | Vitest (node environment) | 4 |
| Rendering | HTML5 Canvas 2D (hand-drawn; swappable) | — |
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
