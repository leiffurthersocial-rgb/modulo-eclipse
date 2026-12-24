import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'luck',
  name: 'Faro',
  element: 'Luck',
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#3fe88a',
  light: [0.05, 1, 0.3],
  scorch: '#1fc86a',
  // How they fight, see fight/classes.js
  role: 'sorcerer',
  // Stats
  reach: 1.9,
  speed: 1.08,
  power: 0.95,

  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.62, patience: 0.45, cunning: 0.75, nerve: 0.98, reflex: 0.21, range: 0.6 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.055,
  leg: 23,
  rim: '#1f7a4c',
  gut: ['#50ffa0', 2.6],
  alt: '#ffb0a0',
  rig: {
    shoulder: 6.6,
    neck: 13,
    hipWidth: 2.2,
    weapon: 1,
    cloth: [
      { on: 'pel', x: -3, y: 1, z: -3, links: 4, length: 5 },
      { on: 'pel', x: 3, y: 1, z: -3, links: 4, length: 5 },
    ],
    turning: [{ on: 'hd', at: [0, 7, 0], part: 'die', rate: 0 }],
  },
  rough: 0.5,
  phase: 1.7,
  bounce: { rate: 1.7, depth: 0.04 },

  combo: ['sl', 'kick', 'sl2', 'cross', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'gamble', name: 'Try Your Luck' },
    { shape: 'fan', name: 'Five of a Kind', n: 5, spread: 0.11, beat: 0.03 },
  ],
  touch: { say: 'In the red', pay: 'House call', time: 2.8, tire: 9 },
  projectile: { shape: 'card', size: 1, speed: 25, glow: 1.3, spins: true },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [3, 9, 5],
      [0.4, 5.4, 1.9],
      [0.05, 1.6, 0.5],
      [0.02, 0.2, 0.09],
    ],
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'facets',
  weather: { kind: 'luck', rate: 16, from: 6, fall: -1.4, drift: 0.5, life: 4, size: 0.07 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#030b08', '#14603a', '#07170f', '#2c9a5c', '#b0ffd0', '#c8ffdc', 3.1, '#4c8a68', '#12301f', 1.2],
  // A very large table, and one lamp above it
  domain: ['#010403', '#0c3a24', '#020a06', '#1c7a48', '#e8ffd8', '#fff0c0', 3.6, '#3a6a4c', '#0f3a22', 1.2],
  poses: {
    idle: pose([-4, -26, 0], [4, 24, 0], [-12, 0, 16], -16, [-52, 30, 4], -74, [8, 7], 10, [-16, 7], 18),
    win: pose([-10, 10, 0], [6, -8, 0], [-20, 0, 50], -30, [-90, 0, 60], -50, [6, 8], 6, [-10, 8], 14),
  },
  glyph: ['########', '#......#', '#.#..#.#', '#......#', '#..##..#', '#......#', '#.#..#.#', '########'],
};
