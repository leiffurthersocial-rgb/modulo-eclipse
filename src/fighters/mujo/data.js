import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'death',
  name: 'Mujo',
  element: 'Death',
  // Who they are. Every move should follow from it
  story: 'Keeps a candle for everybody. Yours is rather short.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Red Thread', 'Pulls the thread they have been tied to for years, and cuts it.'],
      [
        'Count the Candles',
        'Puts out candles one after another, and each is felt. The last one lights itself again.',
      ],
      [
        'Last of the Wax',
        'Wax rises round them and sets. He lights the wick, waits until it has burned down, and trims it.',
      ],
    ],
    ultimates: [
      ['The Room of Candles', 'Finds their candle among thousands. Puts out the others first, then theirs.'],
      ['Everything Has an End', 'A pair of shears as wide as the arena closes on the thread they hang from.'],
      [
        'Weighed, and Wanting',
        'Weighs them against a single flame on giant scales. They are found too heavy.',
      ],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#ff5b34',
  light: [1, 0.15, 0.025],
  scorch: '#d83a14',
  // How they fight, see fight/classes.js
  role: 'reaper',
  // Stats
  reach: 2.3,
  speed: 0.94,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 1.05,
  power: 1.15,
  mass: 1.1,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.5, patience: 0.8, cunning: 0.8, nerve: 0.95, reflex: 0.24, range: 0.35 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.06,
  leg: 21,
  rim: '#6a3428',
  gut: ['#ff4a18', 2.6],
  alt: '#8fb0c8',
  rig: {
    shoulder: 7.4,
    neck: 12,
    neckZ: 3,
    hipWidth: 2.6,
    weapon: 1,
    cloth: [
      { on: 'pel', x: 0, y: 2, z: -4, links: 5, length: 5 },
      { on: 'pel', x: 0, y: 2, z: 4, links: 3, length: 5, parts: ['tag'] },
      { on: 'hd', x: 0, y: 5, z: -5, links: 5, length: 5, parts: ['mane'] },
    ],
  },
  rough: 0.75,
  // The cut is black, only its edge burns
  darkBlade: true,
  phase: 3,
  bounce: { rate: 1.2, depth: 0.03 },
  combo: ['sl', 'cross', 'sl2', 'upper', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'whirl', name: 'Open and Shut' },
    { shape: 'lance', name: 'Shortest Thread' },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'Lit at both ends', pace: 1.1 },
  touch: { say: 'Numbered', pay: 'Called in', time: 3, burn: 7 },
  projectile: { shape: 'crescent', size: 1.15, speed: 24, glow: 1.6 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [9, 4.4, 1.6],
      [6, 0.9, 0.12],
      [1.1, 0.06, 0.02],
      [0.03, 0.025, 0.03],
    ],
    sway: 1.4,
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'rings',
  weather: { kind: 'death', rate: 14, from: 5, fall: -0.7, drift: 0.4, life: 4, size: 0.05 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#0a0708', '#7a2014', '#170d0f', '#a83420', '#ff8a5a', '#ffb090', 3.4, '#6a4a48', '#34140e', 1.2],
  // A room with no walls and a great many candles
  domain: ['#020102', '#20100a', '#050304', '#3a160c', '#1a0a06', '#ffa060', 2.6, '#3a2620', '#40200e', 1.1],
  poses: {
    idle: pose([20, -20, 0], [-4, 18, 4], [18, 0, 18], -4, [-34, 10, 10], -96, [8, 6], 12, [-18, 7], 22),
    win: pose([14, 0, 0], [14, 0, 0], [20, 0, 30], -10, [-84, -10, 0], -70, [4, 5], 6, [-6, 5], 10),
  },
  glyph: ['##....##', '.##..##.', '..####..', '...##...', '..####..', '.##..##.', '#..##..#', '.##..##.'],
};
