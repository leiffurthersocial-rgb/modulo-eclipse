import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'ice',
  name: 'Sival',
  element: 'Ice',
  // Who they are. Every move should follow from it
  story: 'The last of a watch that nobody came to relieve.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Winter Walks First', 'A wave of ice spikes runs across the floor and grows until it reaches them.'],
      ['Glass Coffin', 'Freezes them inside a block of ice, then breaks it with two cuts.'],
      [
        'Clear Sky, Falling Knives',
        'Nine lances of ice fall one by one. They slip some of them, but not the largest.',
      ],
    ],
    ultimates: [
      [
        'Absolute Winter',
        'Everything goes still, peaks close around them, and one tap of the sword breaks it all.',
      ],
      [
        'The Glacier Draws Its Sword',
        'A sword as tall as a tower comes down out of the clouds, point first.',
      ],
      [
        'The Watch Is Not Over',
        'Wakes eight frozen guards. They close a ring of spears, and Sival strikes last.',
      ],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#a8fff0',
  light: [0.42, 0.95, 0.9],
  scorch: '#5af0dc',
  // How they fight, see fight/classes.js
  role: 'duelist',
  // Stats
  reach: 1.95,
  speed: 0.98,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 1.05,
  power: 1.01,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.35, patience: 0.85, cunning: 0.6, nerve: 0.8, reflex: 0.23, range: 0.5 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.054,
  leg: 19,
  rim: '#1f6a70',
  gut: ['#8ffff0', 2.6],
  alt: '#c08ad8',
  rig: { shoulder: 7.5, weapon: 1, cloth: [{ on: 'tor', x: 0, y: 10, z: -5, links: 4, length: 6.6 }] },

  combo: ['sl', 'sl2', 'upper', 'sl', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'crest', name: 'First Frost', material: 'ice', h: 1.1 },
    { shape: 'through', name: 'One Clean Line' },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'Relief has come', plates: 2 },
  touch: { say: 'Chilled', pay: 'Shattered', time: 2.6, slow: 0.72 },
  projectile: { shape: 'javelin', size: 0.6, speed: 21, glow: 1.5 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [5, 9, 8.5],
      [1.6, 5, 4.8],
      [0.5, 1.7, 1.9],
      [0.2, 0.5, 0.6],
    ],
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'facets',
  weather: { kind: 'snow', rate: 110, from: 7, fall: -2, drift: -1.4, life: 3.4, size: 0.07 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#0a2030', '#7fb4b8', '#20485a', '#d8f4ee', '#e6fff8', '#dcfff6', 3.6, '#a8d8d8', '#33565c', 1.5],
  poses: {
    idle: pose([4, -34, 0], [-2, 32, 0], [-26, 0, 20], -20, [-20, 20, 16], -88, [10, 7], 14, [-22, 7], 24),
    win: pose([0, 8, 0], [-6, -8, 0], [-74, -20, 4], -14, [-74, -20, 4], -14, [4, 5], 4, [-4, 5], 6),
  },
  glyph: ['...##...', '#..##..#', '.#.##.#.', '..####..', '########', '..####..', '.#.##.#.', '#..##..#'],
};
