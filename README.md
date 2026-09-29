# LifeSim

An autonomous **life simulation** you watch rather than command — a god's-eye
sandbox where primitive agents struggle to survive and, over time, self-organize
into families, tribes, leaders and economies. Its closest relatives are
observe-and-nudge sandboxes like **WorldBox** and **Ages of Conflict**, with the
**individual depth** of Dwarf Fortress and a low-tech-to-progression arc in the
spirit of Dawn of Man. See [docs/vision.md](docs/vision.md) for the full
direction.

The current build is the survival and generations substrate: a generated biome
map where humans and deer get thirsty, hungry and tired, find water and food by
what they have seen and been told, pair up, breed, age and die, leaving a family
tree behind. It is deterministic per seed and observable through charts, an
inspector and a genealogy graph. See [docs/features.md](docs/features.md).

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

- **Drag** to pan · **Scroll** to zoom · **Click** a creature to inspect it (and
  focus the family graph on it).
- **Pause / 1× / 5×–500×** buttons control simulation speed (rendering is
  independent). **New simulation** returns to the setup screen.

Creature squares are coloured by species (pale = human, brown = deer) and grow
with age. The inspected creature is outlined in red, with its remembered water
(blue) and food (green) tiles and lines to its partners.

## Documentation

Start with [docs/vision.md](docs/vision.md) for the project direction, then see
[docs/INDEX.md](docs/INDEX.md) for the full documentation map — tech stack,
codebase layout, feature list, and agent operational notes.
