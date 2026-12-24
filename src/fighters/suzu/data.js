import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'wind',
  name: 'Suzu',
  element: 'Wind',
  // Who they are. Every move should follow from it
  story: 'A letter that never arrived, and learned to fly.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Nine Sparrows', 'Nine curving blades of wind from above. The ninth is the heavy one.'],
      ['Whirl Gate', 'A whirlwind carries them up, and a blow from above sends them back down.'],
      [
        'The Cut Arrives Later',
        'Three cuts that keep growing as they fly. The third is wider than the target is tall.',
      ],
    ],
    ultimates: [
      [
        'Eye of the Storm',
        'Three whirlwinds become one, with both of them inside and half the arena following.',
      ],
      [
        'A Thousand Paper Sparrows',
        'A flock of paper birds circles the sky, folds into one great bird and dives.',
      ],
      [
        'Open the Whole Fan',
        'A fan taller than a house. Two sweeps push them back, the third blows them away.',
      ],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#b4ee62',
  light: [0.5, 1, 0.32],
  scorch: '#8ae63c',
  // How they fight, see fight/classes.js
  role: 'assassin',
  // Stats
  reach: 1.6,
  speed: 1.22,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 0.85,
  power: 0.94,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.55, patience: 0.5, cunning: 0.65, nerve: 0.55, reflex: 0.18, range: 0.65 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.05,
  leg: 18,
  rim: '#3f6a1c',
  gut: ['#d8ff8a', 2.6],
  alt: '#d88a6a',
  rig: {
    weapon: 2,
    cloth: [
      { on: 'tor', x: -3, y: 10, z: -4, links: 5, length: 5.6 },
      { on: 'tor', x: 3, y: 10, z: -4, links: 5, length: 5.6 },
    ],
  },
  bounce: { rate: 3.8, depth: 0.045, hop: true },
  // Keeps the weapon out of the floor
  flat: -25,
  combo: ['kick', 'sl2', 'sl', 'kick', 'upper'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'whirl', name: 'Dust Devil', lift: true, swing: 'kick' },
    { shape: 'fan', name: 'Paper Cranes', n: 6, curve: 1.3, beat: 0.05 },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'No address', pace: 1.12 },
  touch: { say: 'Winded', pay: 'Breathless', time: 1.2, tire: 16 },
  projectile: { shape: 'crescent', size: 1, speed: 21, glow: 1.6, spins: true },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [5, 8, 3],
      [1.6, 4, 0.7],
      [0.5, 1.5, 0.25],
      [0.1, 0.3, 0.08],
    ],
    sway: 6,
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'flow',
  weather: { kind: 'wind', rate: 60, from: 3, fall: -0.4, drift: 7, life: 1.4, size: 0.07 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#0b2f3c', '#5fa58c', '#1f4a4c', '#d4ecc4', '#f2ffe6', '#f6ffd8', 4.4, '#a8cfa0', '#3c4a24', 1.5],
  poses: {
    idle: pose([10, -30, 4], [-6, 28, -4], [-50, 0, 40], -50, [-14, 0, 40], -34, [26, 8], 30, [-26, 10], 42),
    win: pose([-8, 24, 0], [8, -20, 8], [-20, 0, 40], -120, [20, 0, 30], -60, [8, 6], 4, [-10, 12], 20),
  },
  glyph: ['..###...', '.#...#..', '.....#..', '#####...', '........', '######..', '......#.', '...###..'],
};
