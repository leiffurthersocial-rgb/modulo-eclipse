# Roadmap

Ideas so far, not promises.

- **Tournament.** A bracket that plays itself out, with a champion. The owner wants it, but later.
- **The last exchange.** Both nearly beaten: the music stops, they circle, and both secretly choose one blow.
- **More rivalries.** `src/fight/rivals.js` keeps the score and half of what was learned. Old rivals could greet each other differently.
- **A floor that remembers.** Patches of ice, fire, water or ink that stay for a while and react with the next element.
- **More arenas.** There are nine. A new one is an entry in `ARENAS` in `src/world/arenas.js` with two skies, and a function in `src/world/places.js`. A hazard in `src/fight/terrain.js` is optional.
- **Two against two.** `left` and `right` in `fight/bout.js` are single fighters, so this starts there.
- **More scenes for two powers.** 110 of 276 pairs have one. A line in `src/fight/meetings.js` gives another pair an existing scene.
- **More fighters.** See [ADDING_A_FIGHTER.md](ADDING_A_FIGHTER.md). The names of their reactions go in `src/fight/pairs.js`.
- **Sound.** Nobody has judged it on real speakers yet.
