# Modulo Eclipse

A voxel fighting spectacle that runs itself in the browser. Pick two of sixteen elemental fighters, or let challengers rotate, and watch. Every bout plays out differently.

![Kiln's First Kiln Dragon circling the arena](docs/media/dragon.jpg)

| ![Sival's Absolute Winter](docs/media/winter.jpg) | ![Ovo's Collapse](docs/media/collapse.jpg) | ![Morrow's Harvest of the Red Moon](docs/media/red-moon.jpg) |
| ------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------ |

| ![Naja's Eight Heads, One Hunger](docs/media/eight-heads.jpg) | ![Hagane's Ten Thousand Swords](docs/media/ten-thousand-swords.jpg) | ![Aurel's The Sun Comes Down](docs/media/sun.jpg) |
| ------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------- |

## The fighters

| Fighter | Element   | Style                                                                                   | Ultimates                                            |
| ------- | --------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Raika   | Lightning | Turns into a bolt to move, thunder drums on the back                                    | Eight Drums Break Heaven, The Sky Lets Go of Its Dog |
| Vesper  | Shadow    | Sinks through the floor, throws a scythe that returns                                   | The Long Night, Your Own Shadow                      |
| Kiln    | Fire      | A magma brute who moves like a rocket                                                   | First Kiln Dragon, Caldera                           |
| Sival   | Ice       | Skates in on frost with a glacier greatsword                                            | Absolute Winter, The Glacier Draws Its Sword         |
| Suzu    | Wind      | Straw hat, twin fans, curving flights                                                   | Eye of the Storm, A Thousand Paper Sparrows          |
| Morrow  | Blood     | Travels as red threads, heals by landing hits                                           | Harvest of the Red Moon, The Second Heart            |
| Ovo     | Gravity   | A floating stone golem                                                                  | Collapse, Moonfall                                   |
| Nerin   | Water     | A breaking wave worn as armour, falls apart into water                                  | "High Tide, No Shore", Something Older Than the Sea  |
| Orrin   | Time      | A walking astronomical clock with sand in the waist                                     | The Twelfth Hour, "Once More, From the Start"        |
| Aurel   | Sun       | Blindfolded swordsman with an eclipse behind the head                                   | Domain: Endless Noon, The Sun Comes Down             |
| Hagane  | Metal     | Empty armour that commands swords and iron sand                                         | Domain: Ten Thousand Swords, The Iron Remembers      |
| Naja    | Poison    | An assassin under a cobra's hood, fights from the fog                                   | Domain: The Jar, "Eight Heads, One Hunger"           |
| Dolmen  | Earth     | A walking grave with eyes in the doorway, raises walls                                  | Old Stones, The Floor Is Mine                        |
| Sumi    | Ink       | Paints strokes that cut and tigers that bite                                            | Domain: The Blank Page, "One Breath, One Circle"     |
| Kanna   | Ghost     | A burial robe with a lantern, borrows other bodies                                      | The Ones Before You, Domain: Night Procession        |
| Mujo    | Death     | A shinigami whose shoulders are an altar of candles, with shears for the thread of life | Domain: The Room of Candles, Everything Has an End   |

**Pause**, the space bar or P stops the fight; with **Free camera** on you can still look around. The **Settings** button in the bar at the bottom opens text size, camera shake, quality and a set of debug tools: pause and single frames, playing any move on demand, fighters who cannot lose, and live numbers.

Everyone also has three specials. Fighters parry, slip, deflect shots, raise shields and grapple, and each pair of elements reacts in its own way when beams collide.

Every bout is dealt one of four arenas: a broken temple, a frozen lake, a forge under a volcano and an overgrown garden. Each arena joins in once the fight has warmed up: pillars fall, ice breaks, vents erupt, vines grab. Sometimes the giant behind the arena wakes, so that both fighters have to turn on it. Each heavy hit fills a fighter's yellow stagger bar; when it is full, they can be executed. Everyone has an execution of their own.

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
- No model, texture or sound files. Bodies are built from cubes in code and all sound is synthesised. The only outside asset is the font, [Pixelify Sans](https://fontsource.org/fonts/pixelify-sans).
- Fights are choreographed exchanges picked at random, weighted so bouts stay close.
- **A fighter is one folder.** See [docs/ADDING_A_FIGHTER.md](docs/ADDING_A_FIGHTER.md).

More: [notes for contributors](CLAUDE.md), [roadmap](docs/ROADMAP.md).
