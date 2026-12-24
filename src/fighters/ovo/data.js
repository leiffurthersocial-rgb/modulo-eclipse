import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'grav',
  name: 'Ovo',
  element: 'Gravity',
  // Who they are. Every move should follow from it
  story: 'A moon that fell down, and has not forgiven it.',
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#ffd166',
  light: [1, 0.7, 0.22],
  scorch: '#ffb428',
  // How they fight, see fight/classes.js
  role: 'titan',
  // Stats
  reach: 1.75,
  speed: 0.92,
  power: 0.94,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.4, patience: 0.75, cunning: 0.5, nerve: 0.75, reflex: 0.27, range: 0.6 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.06,
  leg: 16,
  rim: '#8f6a20',
  gut: ['#ffc040', 3.6],
  alt: '#7a86b8',
  rig: {
    shoulder: 12,
    shoulderY: 10,
    hipWidth: 3.6,
    neck: 14,
    halo: { count: 12, radius: 1.02, y: 8, z: -9, scale: [1.25, 0.7, 0.7], lossEvery: 90 },
  },
  hover: { height: 0.3, rate: 1.5, sway: 0.07, always: true },
  combo: ['cross', 'jab', 'upper', 'cross', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'hook', name: 'Come Here', w: 0.02 },
    { shape: 'rain', name: 'Loose Change', material: 'grav' },
  ],
  touch: { say: 'Heavy', pay: 'Crushed', time: 2.6, slow: 0.74 },
  projectile: { shape: 'orb', size: 1, speed: 21, glow: 0.9 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [9, 7.5, 4.5],
      [5, 3.2, 0.9],
      [0.9, 0.5, 0.12],
      [0.03, 0.025, 0.03],
    ],
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'rings',
  weather: { kind: 'dust', rate: 40, from: 0.5, fall: 1.6, life: 3, size: 0.12 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#080614', '#4a3050', '#150f20', '#8c6c98', '#ffe2a0', '#ffe6b8', 2.8, '#8c84a0', '#2a2218', 1.1],
  poses: {
    idle: pose([2, 0, 0], [0, 0, 0], [-8, 0, 26], -30, [-8, 0, 26], -30, [10, 6], 24, [-10, 6], 34),
    win: pose([-14, 0, 0], [-16, 0, 0], [-20, 0, 80], -10, [-20, 0, 80], -10, [14, 6], 26, [-6, 6], 40),
  },
  glyph: ['..####..', '.#....#.', '#..##..#', '#.####.#', '#.####.#', '#..##..#', '.#....#.', '..####..'],
};
