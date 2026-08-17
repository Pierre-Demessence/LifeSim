# LifeSim

An autonomous **life simulation** you watch rather than command — a god's-eye
sandbox where primitive agents struggle to survive and, over time, self-organize
into families, tribes, leaders and economies. Its closest relatives are
observe-and-nudge sandboxes like **WorldBox** and **Ages of Conflict**, with the
**individual depth** of Dwarf Fortress and a low-tech-to-progression arc in the
spirit of Dawn of Man. See [docs/vision.md](docs/vision.md) for the full
direction.

The current build (Milestones 1–2) is the survival substrate: a terrain map with
a population of agents that wander, get thirsty/hungry/tired, walk to water and
forage bushes, rest, and die if a need bottoms out — all deterministic and
observable.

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

Start with [docs/vision.md](docs/vision.md) for the project direction, then see
[docs/INDEX.md](docs/INDEX.md) for the full documentation map — tech stack,
codebase layout, feature list, and agent operational notes.
