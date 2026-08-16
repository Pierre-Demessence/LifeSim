# LifeSim

An autonomous **life simulation** in the lineage of Dwarf Fortress, RimWorld,
and Song of Syx — **simulation-first** (no "game" layer yet). The current build
is Milestone 1: a terrain map with a single population of agents that wander,
get thirsty/tired, walk to water to drink, and die if a need bottoms out — all
deterministic and observable.

## Quick start

```sh
npm install        # links the @pierre/ecs engine (sibling folder) + tooling
npm run dev        # start the Vite dev server, then open the printed URL
npm test           # determinism + behaviour tests (Vitest)
npm run build      # type-check + production bundle
```

The engine `@pierre/ecs` is consumed as a local `file:` dependency from the
sibling folder `../Entity-Cornponent-System-Engine`.

## Controls

- **Drag** to pan · **Scroll** to zoom · **Click** an agent to inspect it.
- **Pause / 1× / Fast** buttons control simulation speed (rendering is
  independent).

Agent square colours: white/olive = idle/wander, cyan = seeking water,
blue = drinking, yellow = resting.

## Documentation

See [docs/INDEX.md](docs/INDEX.md) for the full documentation map, including the
tech stack, codebase layout, feature list, and agent operational notes.
