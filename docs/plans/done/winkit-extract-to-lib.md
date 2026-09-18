# Migrate LifeSim off local `src/winkit` to the extracted `@pierre/winkit` lib

winkit was extracted to its own package at `S:\Dev\Web\Packages\winkit` (built with
tsup → `dist/`, published-style, consumed via `file:`). This migration removes the
local `src/winkit/` copy and points LifeSim at the package.

## Subtasks
- [x] Add `@pierre/winkit` as a `file:../../Packages/winkit` dependency.
- [x] Redirect `src/ui/App.tsx` (`Window`, `WindowLayer`) and `src/ui/persistence.ts`
      (`StorageLike` type) to import from `@pierre/winkit`.
- [x] Add explicit `import '@pierre/winkit/styles.css'` (the local barrel's side-effect
      CSS import goes away with the folder).
- [x] Broaden Vite `server.fs.allow` so the sibling `Packages/` CSS resolves in dev.
- [x] Delete `src/winkit/`.
- [x] Green: `npx tsc --noEmit`, `npm test` (61/61), `npm run build`.
- [x] Update `docs/codebase.md` (drop the local winkit row) + `docs/tech-stack.md`
      (add the `@pierre/winkit` row) + repo memory.
- [x] Peer review.
