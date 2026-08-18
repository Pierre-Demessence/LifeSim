# Tier A — Map generation: parameterized biomes, seas & rivers

Status: **built** (tsc clean, 13/13 tests, build OK, peer-reviewed LGTM) —
awaiting Pierre's playtest. Rivers render as generic water (same as ocean) in v1.

First half of roadmap [Tier A "Terrain generation"](../roadmap.md) and its
**tile-resource-model gate**: replace the placeholder disc-scatter terrain with a
parameter-driven world (elevation, temperature, moisture → biomes) plus seas and
rivers, on a large finite, configurable, chunk-ready map.

---

## Goal

Generate a realistic-looking world the way DF / Minecraft do: independent
parameter fields (**elevation, temperature, moisture**) are computed from
deterministic noise, then **classified into biomes**, then **water is carved**
(seas below sea level, rivers traced downhill to the sea). Map size and biome
size are **independent config knobs**, so a tiny dev map still spans several
biomes and a huge map makes traversal costly.

All parameters are **stored per tile even if only some drive behaviour now**, so
temperature-as-a-need, rain-shadow, and richer resources slot in later with no
retrofit.

### In scope

- **Deterministic noise** (value noise + fractal/fBm) — our own, seeded; the
  engine ships none.
- **Three parameter fields** per tile: elevation, temperature, moisture.
- **Biome classification** via a small Whittaker-style table (~7 biomes).
- **Seas** (elevation below sea level) and **rivers** (steepest-descent traces
  from high-and-wet sources down to water).
- **New tile data model** (the gate): parallel typed arrays for biome +
  parameters; passability / water derived from biome.
- **Config knobs**: map size, biome scale, sea level, mountain level, river
  count, latitude-temperature weight, optional island edge-falloff.
- **Rendering**: one color per biome (optional light elevation shading).
- Adapt the existing terrain consumers (flow-fields, food layer, movement,
  overlay) to the new model, keeping their public helper names stable.
- Update the determinism test to fold the new fields.

### Out of scope (later tiers)

- **Temperature as a need-modifier** — Tier C step 5 (the field exists now; the
  behaviour comes later).
- **Richer resources as entities** (trees/bushes that grow) — Tier C step 6; the
  food layer stays a separate resource layer that reads biome.
- **True infinite / chunk streaming** — parked with sim-LOD; noise is written to
  be chunk-ready so this is a later "when it bites" refactor, not a rewrite.
- **Rain-shadow, erosion, seasons, day/night, lake-vs-ocean distinction** — future
  extensions the stored fields already accommodate.

---

## Locked decisions

- **Finite, large, configurable map — not truly infinite (yet).** Reasons that
  stand independent of any prior code: rivers/seas are inherently *global*
  structures; the population is bounded (1–3k agents occupy a small blob);
  goal-seeking over an unbounded map forces a windowed/hierarchical spatial layer
  no matter how it's designed. Noise is evaluated at absolute world coordinates so
  the generator is chunk-ready if streaming is ever pulled in.
- **Map size and biome size are separate knobs.** `MAP_W/MAP_H` sets the world;
  `BIOME_SCALE` (noise feature size) sets how big regions are. Tiny map + small
  scale = many biomes close together; huge map + large scale = continent-sized
  regions.
- **Pipeline:** fields → classify → carve water. Independent noise fields keep the
  model simple and each parameter individually tunable.
- **~7 starter biomes** spanning the extremes: Ocean, Beach, Grassland, Forest,
  Desert (hot+dry), Tundra (cold), Mountain (high). Extending is new table rows.
- **Rivers in v1**, kept simple: steepest-descent from a configurable number of
  high-and-wet sources until they reach water or a local minimum.
- **All parameters stored** (elevation/temperature/moisture as `Uint8`), even
  where unused today — future-proofing per the gate.

---

## Design notes

### Tile data model (the gate)

`TerrainMap` is replaced by a struct-of-typed-arrays world map (same shape the
codebase already favours):

```ts
interface WorldMap {
  readonly w: number;
  readonly h: number;
  readonly biome: Uint8Array;        // Biome per tile (drives everything visible)
  readonly elevation: Uint8Array;    // 0..255 quantized height
  readonly temperature: Uint8Array;  // 0..255; read by Tier C temperature need
  readonly moisture: Uint8Array;     // 0..255; read by future rain-shadow/resources
}
```

Resources stay a **separate layer** (the existing food-layer pattern): biome says
*where* bushes/trees may grow; the resource layer tracks *current amount / regrow*.

`Terrain` (enum) → `Biome` (const-object union, per tsconfig `erasableSyntaxOnly`).
Passability and water are **derived from biome** via small lookup arrays
(`PASSABLE[biome]`, `IS_WATER[biome]`), so `isPassable` / `isWater` /
`adjacentToWater` / `tileAt` keep working for downstream consumers.

### Noise (`src/sim/noise.ts`, new)

- Seeded 2D **value noise** (hashed integer lattice + smoothstep interpolation).
- **fBm** helper (sum of octaves; lacunarity + gain) for natural-looking fields.
- Pure function of `(x, y)` at absolute world coords → chunk-ready. No
  `Math.random`; seed derived from `SEED` + a per-field offset.

### Fields

- **Elevation** = fBm; optional **island edge-falloff** to guarantee ocean borders
  on a contained world (config, mild by default).
- **Temperature** = latitude gradient (hot middle → cold edges, weight
  configurable so tiny maps can lean on noise) + fBm − an altitude penalty.
- **Moisture** = independent fBm (own seed offset).

### Biome classification (Whittaker-style)

Order of checks per tile:
1. `elevation < SEA_LEVEL` → **Ocean**.
2. `elevation > MOUNTAIN_LEVEL` → **Mountain**.
3. within `BEACH_BAND` above sea level and adjacent to water → **Beach**.
4. otherwise by (temperature, moisture): cold → **Tundra**; hot & dry →
   **Desert**; warm & wet → **Forest**; else → **Grassland**.

Thresholds live in config; the table is trivial to extend (Savanna, Swamp, Taiga…).

### Water carving

- **Seas**: every tile below `SEA_LEVEL` is Ocean (single pass over elevation).
- **Rivers**: deterministically pick `RIVER_COUNT` sources among high-elevation,
  high-moisture cells; from each, step repeatedly to the lowest neighbour, marking
  the path as water; stop at existing water, a local minimum, or a max-step cap.

### Passability / roles

- Ocean & river water: not passable, count as drink sources.
- Mountain: impassable (blocks movement).
- Grassland / Forest / Desert / Tundra / Beach: passable. Forest is passable —
  trees are a *resource overlay*, not a whole blocked tile (matches the roadmap's
  "forest tile holds wood").

### Rendering

`terrain-cache` maps biome → color (one entry per biome). Optional cheap
elevation tint (lighten with height) for readability; flat colors are the
fallback if it looks noisy.

### Determinism

Every field seeds from `SEED` + a fixed per-field offset; river-source picks use a
seeded RNG. The `test/determinism.test.ts` state hash folds the new biome (and a
checksum of the parameter fields) so regressions are caught.

---

## Reuse impact

Consumers keep their public helper names; internals adapt to read `biome`:

- [src/sim/flowfield.ts](../../src/sim/flowfield.ts) — unchanged logic; still reads
  `isPassable` / `adjacentToWater`.
- [src/sim/food.ts](../../src/sim/food.ts) — bushes spawn on Grassland/Forest
  instead of the old `Grass`.
- [src/sim/systems](../../src/sim/systems) movement/decision — read passability as
  before.
- [src/render/terrain-cache.ts](../../src/render/terrain-cache.ts) &
  [src/ui/overlay.ts](../../src/ui/overlay.ts) — biome colors + legend.

---

## Subtasks

- [x] `src/sim/noise.ts`: seeded value noise + fBm (unit-tested for determinism).
- [x] Config: add `BIOME_SCALE`, `SEA_LEVEL`, `MOUNTAIN_LEVEL`, `BEACH_BAND`,
      `RIVER_COUNT`, `LATITUDE_TEMPERATURE`, optional `ISLAND_FALLOFF`, field-seed
      offsets.
- [x] Tile data model: `Biome` const-object + `WorldMap` (biome + 3 param arrays)
      + `PASSABLE`/`IS_WATER`/`FORAGEABLE` lookups; adapt `isPassable`/`isWater`/
      `biomeAt`/`adjacentToWater`/`inBounds`/`tileIndex`/`randomPassableTile`.
- [x] Generation: elevation/temperature/moisture fields → Whittaker classify →
      seas → rivers.
- [x] Wire the new generator into world setup; adapt `food.ts` spawn biomes;
      spawn agents only on water-reachable tiles.
- [x] Rendering: biome colors + elevation shading in `terrain-cache`.
- [x] Add `test/worldgen.test.ts`: noise + world determinism, biome diversity,
      beaches, water reachability.
- [x] Validate: `npx tsc --noEmit`, `npm test` (13/13), `npm run build`; hand off
      for Pierre's playtest.
- [x] Peer-review loop (subagent), fix findings (reachable spawns + hardened
      lookups + extra tests), re-review to LGTM.
```