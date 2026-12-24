// The six ways to fight. Plain numbers and leanings; what they do is in combat.js, duel.js and signatures.js.
//
// tough: how much health a full bar is worth. deal: how hard they hit. lean: what they like to do, added to
// what the brain thinks of an option. play: the set piece only they can start.
// Traits: plates (light blows bounce off while they swing), rage (stronger the worse it gets), ambush (a dodge
// puts them behind the other one), riposte (after a parry), barrier (swallows a blow, seconds until the next),
// marks (that many blows, and they tear something out)
export const CLASSES = {
  titan: {
    name: 'Titan',
    what: 'Light blows do not stop their own',
    tough: 1.3,
    deal: 0.88,
    plates: 3,
    play: 'bulwark',
    lean: { heavy: 0.18, grab: 0.2, block: 0.1, close: 0.15, dodge: -0.35, back: -0.15 },
  },
  berserker: {
    name: 'Berserker',
    what: 'The less health, the harder the blows',
    tough: 1.08,
    deal: 0.91,
    rage: 0.4,
    play: 'frenzy',
    lean: { light: 0.12, heavy: 0.12, lunge: 0.25, art: 0.1, block: -0.25, back: -0.3 },
  },
  assassin: {
    name: 'Assassin',
    what: 'A dodge often ends behind you',
    tough: 0.86,
    deal: 1.32,
    ambush: 1.8,
    play: 'ambush',
    lean: { dodge: 0.15, feint: 0.15, art: 0.12, circle: 0.2, block: -0.35, grab: -0.1 },
  },
  duelist: {
    name: 'Duelist',
    what: 'A parry is answered at once, and hard',
    tough: 1,
    deal: 1.04,
    riposte: 1.55,
    play: 'iaido',
    lean: { parry: 0.28, feint: 0.1, circle: 0.1, grab: -0.1 },
  },
  sorcerer: {
    name: 'Sorcerer',
    what: 'A barrier swallows a blow now and then',
    tough: 0.9,
    deal: 1.0,
    barrier: 10,
    play: 'sigils',
    lean: { shoot: 0.3, art: 0.25, back: 0.15, lunge: -0.25, heavy: -0.1 },
  },
  reaper: {
    name: 'Reaper',
    what: 'The fourth blow takes some life with it',
    tough: 0.95,
    deal: 0.97,
    marks: 4,
    play: 'harvest',
    lean: { light: 0.2, launch: 0.05, art: 0.1, close: 0.1 },
  },
};

export const classOf = (K) => CLASSES[K.role];

/** Rage: 1 with full health, more with every blow taken. */
export const fury = (K, hp) => 1 + (classOf(K).rage || 0) * (1 - Math.max(0, hp) / 1000);
