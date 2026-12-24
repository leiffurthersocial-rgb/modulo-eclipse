// Which powers have something to say to each other. Plain data, so tests can read it; the scenes are in encounters.js.
/** Which powers have something to say to each other. The first list is `f`, the second `o`. */
export const WHO = [
  ['freeze', ['ice'], ['tide', 'blood', 'venom', 'ink']],
  ['conduct', ['volt'], ['tide', 'metal', 'chain']],
  ['steam', ['fire', 'sun'], ['ice', 'tide']],
  ['firestorm', ['fire'], ['wind']],
  ['fuse', ['fire'], ['silk', 'ink', 'crow', 'blood']],
  ['fuse', ['sun'], ['silk', 'ink']],
  ['shadow', ['sun'], ['shade', 'ghost', 'crow', 'death']],
  ['shadow', ['star'], ['shade', 'ghost', 'death']],
  ['prism', ['glass'], ['sun', 'volt', 'star', 'fire']],
  ['through', ['ghost', 'shade'], ['metal', 'earth', 'beast', 'chain']],
  ['fetch', ['beast'], ['bone']],
  ['severed', ['death'], ['silk', 'blood', 'chain', 'time']],
  ['tug', ['chain', 'silk'], ['beast', 'blood']],
  ['tug', ['chain'], ['silk']],
  ['orbit', ['grav'], ['star', 'metal', 'bone', 'ice', 'crow', 'blood', 'fire', 'glass', 'earth']],
  [
    'held',
    ['time'],
    ['star', 'wind', 'volt', 'bone', 'metal', 'ink', 'ice', 'fire', 'glass', 'crow', 'silk'],
  ],
  ['doors', ['rift'], ['grav', 'time', 'glass', 'ghost', 'shade', 'volt', 'wind', 'ice', 'sun', 'star']],
  ['flocks', ['crow'], ['shade', 'wind', 'ink']],
  ['washed', ['tide'], ['ink', 'earth', 'metal', 'bone', 'glass']],
  ['drunk', ['blood'], ['venom', 'ghost', 'sun', 'volt']],
  ['drunk', ['blood'], ['beast']],
  ['stuck', ['earth'], ['metal', 'chain', 'silk', 'bone', 'beast', 'ice', 'blood', 'crow', 'rift', 'sun']],
  ['colleagues', ['death'], ['ghost', 'bone', 'crow', 'shade', 'earth']],
  ['downwind', ['wind'], ['venom', 'star', 'shade', 'ink', 'bone']],
];

/** The scene for two elements, if they have one: its name, and whether `a` has the first part. */
export function encounterOf(a, b) {
  for (const [k, F, O] of WHO) {
    if (F.includes(a) && O.includes(b)) return { k, first: true };
    if (F.includes(b) && O.includes(a)) return { k, first: false };
  }
  return null;
}

/** What happens in each of them, for the character overview. */
export const TOLD = {
  freeze:
    'A wave rolls in and freezes on the spot. Somebody uses it as a ramp, or breaks it from the inside.',
  conduct: 'Lightning runs along everything they have spread on the floor, towards both of them.',
  steam: 'Hot meets cold, and nobody can see anything. One of them does not need to.',
  firestorm: 'The wind makes a column, a spark sets it alight, and it belongs to whoever is stronger.',
  fuse: 'What was meant to hold somebody burns like a fuse, or is swung round as a whip of fire.',
  shadow: 'The brighter the light, the darker the one place behind it.',
  prism: 'A beam goes into a pane and comes out as seven, or goes straight through it.',
  through: 'Every blow goes through somebody who is not there, until they have to touch something.',
  fetch: 'A bone is thrown, and caught between the teeth. It is still part of somebody.',
  severed: 'One snip, and everything that hung by a thread comes down.',
  tug: 'Both hold one end, and both pull.',
  orbit: 'Whatever is thrown goes into orbit first, and then in whichever direction somebody decides.',
  held: 'Everything stops a hand away from its target. One of them walks round to have a look.',
  doors: 'Five doors in two seconds, and the last one opens in the wrong place.',
  flocks: 'They settle it above their heads, one bird at a time.',
  washed: 'A flood takes the wall down with it, or carries what was in the wall.',
  drunk: 'One of them drinks from the other, and it does not taste right.',
  stuck: 'The blade goes into the stone without trouble. Getting it out is another matter.',
  colleagues: 'They know each other. A bow, a light between them, one cut.',
  downwind: 'A cloud is blown back to where it came from.',
};
