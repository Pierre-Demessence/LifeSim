# Setup screen + runtime map tuning

Realizes the **Runtime map tuning** idea ([ideas.md](../ideas.md), "Tooling &
dev"), reframed per Pierre from a live-tuning window into a **setup phase that
runs before the simulation**: prepare/tune a map (and the sim's starting
parameters), then start the run. The chosen setup persists so a reload resumes
the same world, and a **New simulation** control returns to setup.

## Goal

1. **Parametrize generation** — world generation and the simulation build from an
   explicit `SetupConfig` (seed + map knobs + population knobs) instead of reading
   module-level `const`s from [config.ts](../../src/config.ts). Map *dimensions*
   (`width`/`height`) become part of the config too.
2. **Setup screen** — a full-screen overlay (not a winkit window) with a **live
   map preview**, sliders over the generation knobs (seed + randomize, biome
   scale, sea level, mountain level, beach band, river count, latitude
   temperature, island falloff, map size), a **Regenerate** action, a
   **Simulation** section (initial humans, initial deer, bush fraction), named
   **presets** (localStorage), and a **Start** button.
3. **Sim lifecycle** — `main.tsx` can build / tear down / rebuild the simulation
   from a `SetupConfig`. On load: if a saved config exists, rebuild that map and
   run; otherwise show Setup. A toolbar **New simulation** button returns to Setup.
4. **Persistence** — the active `SetupConfig` is saved to localStorage and the map
   is **rebuilt from it** on reload (store the recipe, not the 1 MB of arrays).
   Presets are named configs in localStorage.

### Key decisions (agreed)

- **Persist config, not the map.** Generation is a pure deterministic function of
  `(knobs, seed)`, so the config is the recipe and the map is the cake. Config is
  ~15 numbers; the map is 4×`w`×`h` bytes. Rebuild is milliseconds. Config carries
  a `version` so a future gen-algorithm change can invalidate/migrate old configs.
- **Seed is just another knob.** Same knobs + same seed → identical map; change
  only the seed to roll a different map in the same style.
- **One setup screen, two grouped sections** (Map, then Simulation) — not a
  multi-step wizard; the sim section is only a few number fields.
- **Full rebuild on Start / New simulation** — a brand-new world (fresh terrain,
  creatures, food, metrics, camera).

### In scope

- `SetupConfig` type + `DEFAULT_SETUP` (derived from current [config.ts](../../src/config.ts)).
- `generateWorld(params)` and `createSimulation(config)` take the config; map
  helpers read dimensions from the `WorldMap` (`map.w`/`map.h`) / passed params
  rather than `MAP_W`/`MAP_H`.
- `Setup.tsx` (map preview canvas + controls), presets module, toolbar **New
  simulation** button, `main.tsx` lifecycle refactor.
- localStorage persistence of the active config + named presets.

### Out of scope

- Streaming / chunked / infinite maps (map stays finite; size is a config value).
- Tuning sim-behaviour constants (need decay, speeds, etc.) — map + starting
  population only for now.
- Changing the deterministic-by-seed guarantees of the running sim.

## Approach — phased

Each phase ends green (`npx tsc --noEmit`, `npm test`, `npm run build`).

### Phase 1 — Parametrize generation (no UI)

- Add `SetupConfig` / `GenParams` type + `DEFAULT_SETUP` built from config consts.
- `generateWorld(params: GenParams)`: thread `width`/`height` + knobs through
  `classify` / `carveRivers` / `markBeaches`; `tileIndex`/`inBounds` take width
  (or a dims object). Behaviour identical to today when given `DEFAULT_SETUP`.
- `createSimulation(config: SetupConfig)`: build from the config object.
- Update `flowfield.ts`, `food.ts`, `render.ts` to read dimensions from the map
  instead of `MAP_W`/`MAP_H`.
- Update tests (`creature`, `determinism`, `metrics`, `worldgen`) to the new
  signatures. **Determinism test must still pass** with the default config.

### Phase 2 — Sim lifecycle in `main.tsx`

- Refactor `start()` so the sim + derived render state (terrain canvas, metrics,
  camera, stores) live in a holder that a `buildSim(config)` / `teardownSim()`
  pair can (re)create. Loop reads the current holder.

### Phase 3 — Setup screen UI

- `Setup.tsx`: map preview canvas (reuse `buildTerrainCanvas`), grouped sliders,
  Regenerate (debounced or explicit), Randomize seed, Simulation section, Start.
- Toolbar **New simulation** button; store signals `setupOpen` / `setupConfig`.
- Wire into `App.tsx` / `main.tsx`: Start → `buildSim` + run + persist; New
  simulation → `teardownSim` + show Setup pre-filled.

### Phase 4 — Persistence + presets

- Persist active config; on load rebuild-or-show-setup.
- Presets module: save current config under a name, list, load, delete
  (localStorage). Versioned.

## Checklist

- [x] Phase 1 — `SetupConfig` + `DEFAULT_SETUP`; parametrized `generateWorld` /
  `createSimulation`; map/flowfield/food/render read map dims; tests updated; green.
- [x] Phase 2 — `main.tsx` build/teardown/rebuild lifecycle; green.
- [x] Phase 3 — `Setup.tsx` + preview + controls; toolbar New-simulation; wired; green.
- [x] Phase 4 — active-config persistence + named presets; green.
- [x] Peer review (subagent) clean.
- [x] Docs updated (features/ideas/roadmap/codebase as needed).
