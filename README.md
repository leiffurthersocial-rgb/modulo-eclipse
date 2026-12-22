# Modulo Eclipse

A voxel fighting spectacle that runs itself in the browser. Pick two of seven elemental fighters, or let challengers rotate, and watch. Every bout plays out differently.

![Kiln's First Kiln Dragon circling the arena](docs/media/dragon.jpg)

| ![Sival's Absolute Winter](docs/media/winter.jpg) | ![Ovo's Collapse](docs/media/collapse.jpg) | ![Morrow's Harvest of the Red Moon](docs/media/red-moon.jpg) |
| ------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------ |

## The fighters

| Fighter | Element   | Style                                                 | Ultimate                 |
| ------- | --------- | ----------------------------------------------------- | ------------------------ |
| Raika   | Lightning | Turns into a bolt to move, thunder drums on the back  | Eight Drums Break Heaven |
| Vesper  | Shadow    | Sinks through the floor, throws a scythe that returns | The Long Night           |
| Kiln    | Fire      | A magma brute who moves like a rocket                 | First Kiln Dragon        |
| Sival   | Ice       | Skates in on frost with a glacier greatsword          | Absolute Winter          |
| Suzu    | Wind      | Straw hat, twin fans, curving flights                 | Eye of the Storm         |
| Morrow  | Blood     | Travels as red threads, heals by landing hits         | Harvest of the Red Moon  |
| Ovo     | Gravity   | A floating stone golem                                | Collapse                 |

## Run it

Needs Node 22 or newer.

```bash
npm ci
npm run dev
```

`npm run build` writes a static site to `dist/` that works from any host or folder.

| Address   | What it does                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------------- |
| `?debug`  | Exposes the engine as `window.eclipse`                                                                         |
| `?manual` | Same, with the clock stopped, so scripts can step it with `eclipse.tick(dt)` and `eclipse.draw(eclipse.cam.l)` |

## How it is built

- [three.js](https://threejs.org) on WebGL 2 with its own post-processing: bloom, ambient occlusion, light shafts, screen distortion.
- No model, texture or sound files. Bodies are built from cubes in code and all sound is synthesised.
- Fights are choreographed exchanges picked at random, weighted so bouts stay close.
- **A fighter is one folder.** See [docs/ADDING_A_FIGHTER.md](docs/ADDING_A_FIGHTER.md).

More: [notes for contributors](CLAUDE.md), [roadmap](docs/ROADMAP.md).
