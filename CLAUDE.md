# Modulo Eclipse: notes for future sessions

A self-running voxel fighting spectacle for the browser. It is made to be watched: there is no player control, only fighter picks and view options. three.js (WebGL 2) + Vite, plain JavaScript modules.

## Commands

| What                                   | Command                                         |
| -------------------------------------- | ----------------------------------------------- |
| Dev server                             | `npm run dev`                                   |
| Build / preview                        | `npm run build` / `npm run preview` (port 4173) |
| Lint, format                           | `npm run lint`, `npm run format`                |
| Unit tests                             | `npm test`                                      |
| Everything CI's first job runs         | `npm run check`                                 |
| Browser tests (needs a build)          | `npm run build && npm run e2e`                  |
| Browser tests with an installed Chrome | `PW_CHANNEL=chrome npm run e2e`                 |
| Browser tests with another Chromium    | `PW_CHROMIUM=/path/to/chromium npm run e2e`     |

The browser tests save a picture of every special and ultimate to `e2e/artifacts/`. **Look at them after any visual change**: a missing sky once passed every test.
Without a GPU, drawing is slow and frame rate means nothing. Use `?manual`, step with `eclipse.tick(1 / 50)`, and draw only the frames you want to see.

## Map

| Folder                               | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/fighters/<name>/`               | One fighter: `data.js` (numbers, colours, poses), `body.js` (voxels), `kit.js` (behaviour), plus a file for each large ultimate                                                                                                                                                                                                                                                                                                                                                                                                           |
| `src/fight/`                         | `bout.js` runs a match, `duel.js` the live fight between two `brain.js`, `exchanges.js`, `combos.js` and `signatures.js` the shared set pieces, `classes.js` the six classes, `arts.js` the quick moves, `terrain.js` what each arena does to them, `combat.js` hits and strikes, `Fighter.js` the rig, `reactions.js` and `pairs.js`, `unbound.js`, `finale.js` the shared beats of ultimates, `events.js` thrown weapons and pillars, `executions.js`, `worlds.js` two skies in one arena, `rivals.js` what they remember of each other |
| `src/camera/`                        | `director.js` scores and follows shots, `shots.js` lists them                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `src/fx/`                            | Pooled effects: particles, lightning, debris, decals, spikes, shields (`ward.js`), weapon trails, afterimages, black hole                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `src/world/`                         | `arenas.js` and `places.js` the nine places, sky, floor, destruction, weather                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `src/render/`                        | Renderer, voxel mesher and material, moods, post-processing                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `src/audio/`, `src/ui/`, `src/core/` | Synth and sounds, interface, maths and clock                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

## How things work

- **Choreography is generators.** Moves are `function*` that `yield` until the next frame and receive `dt`. Use `wait`, `tween`, `together` and `waitUntil` from `core/sim.js`. `run(gen)` starts one alongside the others.
- **The live fight.** `duel` steps two actors at once until something larger is due, then returns `{ a, d, play }` and `bout.js` plays that set piece. A brain may only use what `seen()` gives it, never the opponent's current state, and is pure logic so `tests/brain.test.js` can check it. Blow timings are in `MOVES`, which opening leads where in `SCENES`, characters in `mind` in each `data.js`.
- **Classes.** `role` in `data.js` names one of the six in `fight/classes.js`: leanings and traits. Health is the fighter's own: `health` in `data.js`. Their set pieces are in `fight/signatures.js`. `f.hp` always runs from 0 to 1000; toughness divides the damage (`force` in `combat.js`). Heal with `heal()`.
- **Quick moves.** `arts` in `data.js` picks a shape from `fight/arts.js`, which runs inside the live fight and may only touch the opponent through `q.hit`. `touch` is what they leave behind.
- **Totality.** `fight/totality.js`: `night` is the state, `stepNight` runs on every live frame and `dawn` ends it. It owns `uDark` and `uMoon` while it lasts, so call `dawn` before anything else sets them.
- **Payouts.** `touch.pay` names what a heavy blow does to somebody who carries that status (`owed` and `payOut` in `duel.js`).
- **Letting go of a move.** `drop(A)` in `duel.js` ends an actor's generator with `return()`, so a quick move that shows a prop or lifts the body cleans up in `finally`.
- **Chains.** `chain(a, b, { size, sag, life })` in `fx/chain.js` draws links for one frame, or for `life` seconds. Cloth on `re` or `le` hangs straight down from that wrist.
- **Answers.** `answer` in `classes.js` names what a class does with a quick move used too often (`ANSWERS` in `duel.js`).
- **Ties.** `tie: 'body'` or `'floor'` on an entry of `arts` leaves a chain or thread behind (`fight/ties.js`).
- **Class movement.** `gait`, `heavy`, `up`, `frame` and `poses` in `classes.js`. `look(name)` in `Fighter.js` finds a pose: the fighter's own, then the class's, then the shared one.
- **Balance.** Change `deal` in `classes.js` for a whole class, `power` in `data.js` for one fighter, and measure a few hundred bouts first.
- **Time.** `sim.slowTo` is slow motion, `sim.stop` is hit-stop in real seconds. Set `slowTo` back to 1 at the end of a move.
- **Stopping the world.** `sim.world` scales everything but the fighters; `f.rp` holds a fighter in a stored state. Set them back to 1 and null.
- **Energy.** Each ultimate a fighter has used slows the next one (`charge` in `combat.js`). Ultimates and specials are dealt by `fight/deck.js`, so none repeats until all were seen.
- **Damage never ends a bout mid-move.** Only a hit with `fin: 1` can take a fighter to zero, so give every move exactly one finishing hit, at the end.
- **Beaten fighters.** `f.fallen` is set when someone lands with no health left; from then on `pose` and `face` do nothing, so they fade where they fell.
- **Trying a move.** Settings, then Debug: moves, plays any move next. From a script: `eclipse.sim.force = { side: 0, list: 'specials', i: 2 }` (`list: 'arts'` for quick moves). New settings are one row in `ui/panel.js`.
- **Arenas.** `raise(k)` builds one. Each has two `skies` in `arenas.js`; the one dealt is stored as mood 'home', which every ultimate fades back to. `settings.place` holds on to one arena. Without an entry in `HAZARDS` (`terrain.js`) a place never takes part.
- **Two skies.** `splitSky(k, n, offset)` gives everything beyond a line to another fighter's mood, `setFront` draws the curtain there. Both take null to end it.
- **The picture itself.** `screen.shatter` cracks it (0 to about 1.5), `screen.mirror` turns it round. Set both back to 0.
- **Borrowed moves.** Iris runs other kits' moves with a ghost as the attacker, so a move must work for any `a`: no `left`/`right`, and what it keeps on `a` must be set by the move itself.
- **Scenes for two powers.** `fight/meetings.js` lists which pairs of elements share one, `fight/encounters.js` holds them. `f` and `o` are the two powers, `a` whoever wins, so each scene needs both endings. They come once in a bout (`ready.encounter` in `duel.js`).
- **What starts a scene.** `cue` in `duel.js`: a heavy hit or a shot between two fighters who share one. A timer only helps out late in a bout.
- **Endings.** `fight/endings.js` picks how a beaten fighter goes, from what they were made of and what beat them. Never let one raise the body, and end within two seconds.
- **Shots that go wrong.** `fight/crossfire.js` holds what certain elements do to a shot that arrives.
- **Instincts.** `fight/instincts.js` is plain data: which plan somebody leans towards against whom, and what is shown for it.
- **Unbound.** `loose` in `data.js` is what a fighter keeps for the rest of the bout: `pace`, `arts`, `breath`, `steal`, `thorns`, `plates`, `ungrabbed`.
- **Pale fighters.** `pale: true` in `data.js` tones down their flashes, which would otherwise turn the picture white.
- **Small ones.** `fight/mix.js` says what a power's trace does to a certain other power (`mixed` in `duel.js`), at most every six seconds for each fighter.
- **Crowds of things.** `many(geo, mat, n)` in `fx/many.js` is one instanced mesh with `put`, `aim` and `hide`; anything a kit shows with it must be hidden in its `reset`. `gate()` in `fx/gate.js` opens a door in the air.
- **Rivals.** `rivals.js` keeps who beat whom in the browser's storage and hands each new `Brain` half of its old habits.
- **Stagger.** Hits fill `f.stun`; at 100 the next exchange is an execution. A kit's `execution(a, d, last)` is its own; `last({ vel })` is the only blow in it that may end the bout. Executions are not finishers: `sim.tame` tones down their last hit.
- **Interface.** Bars are rows of cubes (`Cubes` in `ui/hud.js`), corners are square, shadows are hard and animations use `steps()`. Keep new parts in that style.
- **Character overview.** `ui/book.js` is the page, `ui/stage.js` puts a live `Fighter` on a stone high above the arena, in the same scene, while the fight is paused; `dismiss()` puts everything back. Names and texts are `about` in `data.js`, in the order of the kit's lists.
- **Fixed cameras.** `settings.view` picks one of `VIEWS` in `camera/views.js`; 'auto' is the director, who goes on cutting behind the scenes. With `settings.film` entrances and set pieces are still the director's.
- **The end of a bout.** `sim.over` is set by the blow that takes someone to zero and switches off all slow motion until the next bout. The owner does not want slow motion on a kill.
- **Cameras.** Ordinary cuts go through `chooseShot`, which scores candidates for framing and blocked views. Pass the fighters who must stay visible as `keep`.
- **Body axes.** A fighter faces +Z, so their right side is -X. Pose angles are degrees; for arms and legs a negative swing goes forward.

## Rules

- **No fighter ids in the engine.** Never write `if (f.c === 'fire')` outside `src/fighters/`. Add a field to `data.js` or a hook to the kit. The one exception is `fight/reactions.js`, which is about pairs of elements.
- `fighters/roster.js` and every `data.js` stay free of engine imports, because modules read them while loading. `fighters/kits.js` may only be read inside functions. Breaking this gives "Cannot access X before initialization".
- `world/sky.js` only adds to the scene, so `main.js` imports it for its side effect.
- No allocation in per-particle loops: use the pools and `core/scratch.js`. Never keep a scratch value across a `yield`.
- Light that is added on top of the picture uses `TINT`, not `LIGHT`, or pale elements turn it white.
- In shaders, never give `pow` a base that can fall below 0 (wrap it in `max(x,0.)`) or `normalize` a vector that can be zero. Graphics cards may answer NaN, and the bloom turns one such pixel into a black square. The software renderer hides it; `e2e/pixels.spec.js` does not.
- Respect `settings.calm` (the "Less flashing" option) for anything that flashes.
- Import `screen` from `render/screen.js`. Without the import it silently means the browser's `window.screen`; lint now catches it.
- three.js is pinned to 0.180. Later versions drop `PCFSoftShadowMap`, so upgrading needs a visual check.
