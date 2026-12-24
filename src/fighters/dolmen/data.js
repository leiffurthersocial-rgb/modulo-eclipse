import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'earth',
  name: 'Dolmen',
  element: 'Earth',
  // Who they are. Every move should follow from it
  story: 'A grave that would like some peace and quiet.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Fault Line', 'Tears the floor open under them and closes it once they have fallen back in.'],
      ['Pocket Mountain', 'Throws a boulder. While they are busy holding it, Dolmen punches through it.'],
      ['Room for One', 'Raises walls round them, knocks, and drops the roof.'],
    ],
    ultimates: [
      [
        'The Rest of the Hill',
        'Every stone on the hill comes to him and stays on. Then something very large gets up.',
      ],
      [
        'The Floor Is Mine',
        'Lifts the piece of floor they stand on into the sky and comes through it from below.',
      ],
      ['The Hill Has Hands', 'Two hands as big as houses come out of the ground and have a look at them.'],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#6fcf4e',
  light: [0.15, 0.56, 0.09],
  scorch: '#58b83c',
  // How they fight, see fight/classes.js
  role: 'titan',
  // Stats
  reach: 1.75,
  speed: 0.9,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 1.5,
  power: 0.86,
  mass: 1.55,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.45, patience: 0.85, cunning: 0.3, nerve: 0.95, reflex: 0.3, range: 0.25 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.064,
  leg: 14,
  rim: '#5c7a52',
  gut: ['#8cff50', 3],
  alt: '#c89a70',
  rig: {
    shoulder: 13.5,
    shoulderY: 10,
    hipWidth: 4.4,
    neck: 16,
    neckZ: 2,
    hand: -12,
    cloth: [{ on: 'pel', x: 0, y: 1, z: 6, links: 2, length: 5 }],
  },
  rough: 0.95,
  heavy: true,
  bareFists: true,
  phase: 2,
  bounce: { rate: 1.3, depth: 0.045 },
  combo: ['cross', 'slam', 'jab', 'upper', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'crest', name: 'Buried Teeth', material: 'stone', wide: true, h: 1.3 },
    { shape: 'pounce', name: 'Landslide', material: 'stone', high: 2.1 },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'Drops the walls', pace: 1.16 },
  touch: { say: 'Shaken', pay: 'Cracked open', time: 1.4, guard: 30 },
  projectile: { shape: 'orb', size: 1.25, speed: 20, glow: 0.12, volley: 4 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [2, 6, 1.2],
      [0.5, 1.6, 0.35],
      [0.2, 0.24, 0.2],
      [0.11, 0.11, 0.1],
    ],
    spin: 2,
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'facets',
  weather: { kind: 'dust', rate: 40, from: 0.2, fall: -1.2, drift: 0.4, life: 3, size: 0.09 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#101a16', '#8a9468', '#26302a', '#b8b88a', '#e8ffd0', '#e8f0c8', 3.7, '#8aa088', '#3c3a28', 1.4],
  poses: {
    idle: pose([12, -10, 0], [-8, 8, 0], [-14, 0, 22], -26, [-22, 0, 22], -32, [10, 16], 30, [-24, 16], 36),
    win: pose([-10, 0, 0], [-10, 0, 0], [-150, 0, 34], -40, [-150, 0, 34], -40, [6, 18], 12, [-6, 18], 12),
  },
  glyph: ['........', '########', '########', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '########'],
};
