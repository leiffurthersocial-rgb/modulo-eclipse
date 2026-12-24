import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'chain',
  name: 'Gorran',
  element: 'Chains',
  // Who they are. Every move should follow from it
  story: 'They thought he was the danger. He was the lock.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Wrecking Ball', 'Swings the iron weight three times round and brings it straight down.'],
      ['Four Walls', 'Chains come out of the floor and hold their arms and legs. He takes a run at it.'],
      [
        'Once Round the Yard',
        'Drags them all the way round the arena on a chain and slams them down in the middle.',
      ],
    ],
    ultimates: [
      [
        'Solitary',
        'Drops a cage on them, strikes through the bars and swings the whole thing round his head.',
      ],
      ['Nothing Left to Break', 'Tears off the last of his chains and the beam, and uses all of it.'],
      [
        'He Was the Lock',
        'Lets go of the door he guards. What is behind it drags them in, and he slams it shut.',
      ],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#7d72ff',
  light: [0.2, 0.14, 1],
  scorch: '#5a4aff',
  // How they fight, see fight/classes.js
  role: 'berserker',
  // Stats
  reach: 1.95,
  speed: 0.96,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 1.35,
  power: 0.85,
  mass: 1.25,
  heavy: true,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.84, patience: 0.3, cunning: 0.35, nerve: 0.92, reflex: 0.25, range: 0.3 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.059,
  leg: 17,
  rim: '#2e2c52',
  gut: ['#8a7aff', 2.8],
  alt: '#d8a878',
  rig: {
    shoulder: 9.4,
    shoulderY: 10,
    neck: 13,
    neckZ: 3,
    hipWidth: 3.2,
    cloth: [
      { on: 're', x: 0, y: -12, z: 0, links: 4, length: 3.4, parts: ['link', 'link2', 'link', 'ball'] },
      { on: 'le', x: 0, y: -8, z: -4, links: 4, length: 3.4, parts: ['link', 'link2'] },
      { on: 'tor', x: -21, y: 12, z: -9, links: 5, length: 3.4, parts: ['link', 'link2'] },
      { on: 'tor', x: 9, y: 12, z: -9, links: 7, length: 3.4, parts: ['link', 'link2', 'link', 'link2'] },
      { on: 'pel', x: 0, y: 1, z: 4, links: 3, length: 4.6 },
    ],
    turning: [
      { on: 'tor', at: [0, 5, 7], part: 'lock2', rate: 0 },
      { on: 'tor', at: [-6, 13, 7], part: 'lock', rate: 0 },
      { on: 'tor', at: [6, 13, 7], part: 'lock', rate: 0 },
    ],
  },
  rough: 0.7,
  phase: 0.6,
  bounce: { rate: 1.5, depth: 0.05 },

  combo: ['cross', 'sl', 'upper', 'sl2', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'swing', name: 'Dead Weight' },
    { shape: 'hook', name: 'Get Back Here', line: 'chain', tie: 'body' },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'The last lock gives', pace: 1.1 },
  touch: { say: 'Shackled', pay: 'Sentence served', time: 2.6, slow: 0.82 },
  projectile: { shape: 'weight', size: 1, speed: 20, glow: 1.2 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [5, 4.6, 9],
      [1.4, 0.9, 7],
      [0.25, 0.16, 2.2],
      [0.05, 0.04, 0.3],
    ],
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'cells',
  weather: { kind: 'chain', rate: 22, from: 0.3, fall: 1.8, drift: 0.2, life: 2.4, size: 0.05 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#04030d', '#2a2470', '#0a0820', '#5a4ec0', '#c0b8ff', '#c4bcff', 3.1, '#5a54a0', '#1a1838', 1.2],

  // Stone on every side, and one lamp that is never turned off
  domain: ['#020206', '#17153c', '#06050f', '#3a3488', '#dcd4ff', '#d0c8ff', 3.2, '#4c4890', '#141230', 1.15],
  poses: {
    idle: pose([16, -14, 0], [-12, 12, 0], [-8, 0, 26], -26, [-20, 0, 28], -42, [22, 12], 40, [-30, 12], 52),
    win: pose([-20, 0, 0], [-22, 0, 0], [-130, 0, 50], -50, [-130, 0, 50], -50, [16, 12], 24, [-18, 12], 34),
  },
  glyph: ['.###....', '#...#...', '#...###.', '#..##..#', '.###...#', '...#...#', '...#...#', '....###.'],
};
