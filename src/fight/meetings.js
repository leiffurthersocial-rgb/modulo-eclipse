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
