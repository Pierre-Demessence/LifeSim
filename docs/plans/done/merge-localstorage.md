# Merge localStorage into one entry

**Goal**: Replace the 8 `lifesim.*` localStorage keys with a single blob key
(`lifesim.state`) containing the setup config, presets, panel open/closed
state, and all window layouts.

## Why

The DevTools Application panel shows 7+ separate `lifesim.*` entries (active
setup, presets, panels, and one per window layout). They're all UI persistence
for the same app and are small, so one blob costs little and gives a single,
coherent "save slot".

## Design constraints

- winkit is a generic reusable window lib: it must NOT hard-code the app blob.
  It gets an optional `storage` adapter (defaults to `localStorage`), and the
  app routes window layouts into the blob via that adapter.
- Public API of `persistence.ts` (`loadActiveConfig`, `saveActiveConfig`,
  `loadPresets`, `savePreset`, `deletePreset`, `loadPanels`, `savePanels`)
  keeps its signatures — `main.tsx`, `Setup.tsx`, `store.ts` need no changes.
- Writes are read-modify-write on an in-memory blob singleton, so concurrent
  debounced window saves never clobber the setup/presets/panels sections.

## Blob shape

```ts
{ setup:  { active?, presets },
  ui:     { panels? },
  windows: { population, activity, deaths, events, inspect } } // per persistKey
```

PRE-PROD: the blob is deliberately UNVERSIONED. A missing/corrupt/partial blob
simply resets to defaults. No migration or backward-compat until there are real
saves to protect — add a version field + migration step only when the app ships
(see `docs/agent/README.md`).

## Tasks

- [x] Add `StorageLike` interface to `src/winkit/types.ts` + `storage` prop on `WindowProps`.
- [x] `src/winkit/Window.tsx`: default to `localStorage`, route `loadLayout`/`saveLayout` through the `storage` prop (captured once so identity is stable).
- [x] `src/ui/persistence.ts`: single blob + in-memory singleton + read-modify-write per section + `windowLayoutStorage` adapter (no versioning/migration — pre-prod).
- [x] `src/ui/App.tsx`: pass `storage={windowLayoutStorage}` to all five `Window`s.
- [x] Update docs: `persistence.ts` header, `docs/codebase.md`, `src/winkit/README.md`, `docs/agent/README.md`.
- [x] Peer review + fix findings (3 review passes; final = LGTM).

## Validation

- `npm run typecheck` / `npm run build` pass.
- `npm test` — 25 tests pass, incl. `test/persistence.test.ts` (blob
  round-trips, cross-reload persistence, corrupt/partial/wrong-typed blobs,
  adapter key filtering).
- Manual: DevTools → Application → Local Storage shows a single `lifesim.state`
  entry after the app runs (playtest owned by Pierre).
