# Notes

Decisions and preferences worth remembering between sessions. How the code works is in [CLAUDE.md](CLAUDE.md), ideas are in [docs/ROADMAP.md](docs/ROADMAP.md).

## What the owner wants

- **Entertaining fights** come first. Two CPUs with some intelligence, not a scripted fight, but they need not play perfectly and must be able to lose.
- **Variety above all**: several ultimates for everyone, and never the same ones back to back.
- Favourite designs are the first five: Raika, Vesper, Kiln, Sival, Suzu. What they share: a dark, quiet body, one glowing hue, one emblem, glowing eyes and an outline nobody else has.
- Everything looks made of cubes, the interface included.
- Small text during fights.
- A tournament, but not yet.
- A fighter belongs in the class their body, weapon and powers suggest, even if the classes end up uneven. New fighters can fill gaps.
- A class is a type of character. Health belongs to the fighter, not to the class.
- **Abilities must be what somebody with that power would do in a story.** No gags and no props: a siege engine, a windmill, a pendulum and dominoes were all taken out.
- Many interactions only two certain fighters have, such as water against ice (`src/fight/encounters.js`).
- Classes that feel different but stay balanced, and small moves that keep the fight flowing.
- Inspiration from anime (Jujutsu Kaisen, Naruto, Demon Slayer), God of War and Minecraft Dungeons. Original characters, never copies.

## Tried and removed. Do not bring back

- The flower fighter and the sound fighter: the powers did not fit the rest.
- The gambler with a die for a head: the owner did not like the concept.
- The replay after a knockout.
- The relic chest.
- Slow motion on a knockout.
- The story under a fighter's name when they walk in: it belongs in the character overview.
- An abandoned fair as an arena: it did not fit. It became a gladiators' arena.
- Gasha's siege engine, for the same reason as the anchor.
- A giant anchor as Gorran's ultimate: it said nothing about who he is. Moves should come from the fighter's story (`story` in `data.js`).
- Trophies: small lights on the winner's belt that could be used up for a beaten rival's move.
- Arena giants, both the ones that woke up and the statues behind the arena. The arena is scenery and rarely takes part.
- Beaten fighters standing up again before they fade.

## Checked on a real device

Runs smoothly on the owner's iPhone with ultra effects and full resolution. Sound has not been judged yet, and testing happens without a graphics card or speakers.
