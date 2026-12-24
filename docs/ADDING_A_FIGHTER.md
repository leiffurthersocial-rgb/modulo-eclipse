# Adding a fighter

A fighter is one folder. The engine, the picker, the particles, the floor glow and the sky all read from it.

1. **Copy the closest folder** in `src/fighters/`, for example `sival` for someone with a sword or `ovo` for someone who floats.
2. **Write the story first.** One line, under 56 characters, as `story` in `data.js`. It is shown in the character overview, and `about` next to it names and describes the three specials and three ultimates in the order of the kit's lists. Every special and ultimate should follow from it: if a move would suit somebody else just as well, it is the wrong move.
3. **Edit `data.js`.** Give a new `id`, `name` and `element`. The `id` also becomes the particle name (`PARTICLE.<id>`), the light name and the scorch name (`SCORCH.<id>`). `glyph` is the 8 by 8 picker icon. `ward` picks the shield pattern (`cells`, `flow`, `rings`, `facets` or `strands`) and `weather` says what fills the air during their ultimates. `role` is the kind of fighter they are, `health` how much they can take (1 is average, whatever the class) and `power` how hard they hit. `loose` is what they keep once they come unbound.
4. **Build the body in `body.js`.** Call `g(part, vox)` for each of `pel`, `tor`, `hd`, `ua`, `fa`, `th`, `sh`, plus `cl` for cloth, `wpn` for a weapon and `drum` for halo pieces if the rig uses them. Arms and legs hang down from y = 0. A colour can carry a glow: `['#ff8a30', 3]`.
5. **Write `kit.js`.**
6. **Register it** in `roster.js` and `kits.js`. The order in `roster.js` is the order in the picker.
7. **Name its reactions** with every other element in `src/fight/pairs.js`; a unit test lists any that are missing. An effect of their own goes in `src/fight/reactions.js`. Then think about who they would meet: scenes in `meetings.js`, small reactions in `mix.js`, feelings in `instincts.js`, an ending in `endings.js`. Then add the id to `IDS` in `e2e/bouts.spec.js` and `e2e/pixels.spec.js`.
8. Run `npm run check`, then `npm run build && npm run e2e`, and look at the pictures in `e2e/artifacts/`.

## The kit

| Hook                        | Needed | Purpose                                                                      |
| --------------------------- | ------ | ---------------------------------------------------------------------------- |
| `build(g, B)`               | yes    | The body, from `body.js`                                                     |
| `*dash(a, from, to, o)`     | yes    | How they cross the arena. Must end with `a.pos` at `to` and the body visible |
| `*enter(f)`                 | yes    | Entrance. Must end with the body visible and in the `idle` pose              |
| `specials`                  | yes    | A list of at least three `function* (a, d)`, dealt like cards                |
| `ultimates`                 | yes    | At least two, dealt in turn at full energy. Start with `summon`              |
| `sounds.hit`, `sounds.shot` | yes    | Layered over the shared hit sound, and their projectile                      |
| `aura(f, e)`                | no     | Every frame; `e` is about 1 at 60 fps                                        |
| `impact(p, s)`              | no     | Extra detail on every blast of their element                                 |
| `onHit(at, n, pow)`         | no     | Extra detail on every hit                                                    |
| `victory(f)`                | no     | Every frame of the winner's pose                                             |
| `reset()`                   | no     | Hide the fighter's own props before a new bout                               |

`a` is the attacker, `d` the defender. Damage runs from 0 to 1000 health: a normal special totals about 90 to 130, an ultimate about 270.

`mind` in `data.js` is their character, see the top of `src/fight/brain.js`; no two fighters may share one. Give them at least three ultimates that no other fighter's resemble.

Optional: `execution(a, d, last)` in the kit replaces the shared executions, and `mass` in `data.js` (1 is normal) decides how far a fighter flies when hit.

## Ultimates

`fight/finale.js` has the parts most of them share: `summon` (close-up, sky, name), `ruin` (the finishing hit and everything around it), `launch` and `descend`. `domain` and `undomain` close a wall around the arena and break it again; the sky inside comes from the `domain` colours in `data.js`. Large props are their own file in the fighter's folder; create them with `thing()`, or push them to `props`, so a new bout clears them away.

Give each ultimate a different shape: something that falls, something that grows, something that takes hold. Two that both circle and explode feel like the same one.
