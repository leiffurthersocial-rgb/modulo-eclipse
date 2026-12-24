import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'venom',
  name: 'Naja',
  element: 'Poison',
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#ff6fd8',
  light: [1, 0.13, 0.62],
  scorch: '#ff40c0',
  // How they fight, see fight/classes.js
  role: 'assassin',
  // Stats
  reach: 1.55,
  speed: 1.14,
  power: 1.08,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.5, patience: 0.65, cunning: 0.95, nerve: 0.35, reflex: 0.2, range: 0.45 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.054,
  leg: 19,
  rim: '#5a1c5c',
  gut: ['#ff7ae0', 2.4],
  alt: '#8aff9a',
  rig: {
    weapon: 2,
    // A plait like a snake, and the tails of the coat
    cloth: [
      {
        on: 'hd',
        x: 0,
        y: 1,
        z: -6,
        links: 9,
        length: 4.6,
        parts: ['tail', 'tail', 'tail', 'tail', 'tail', 'tail', 'tail', 'tail', 'tip'],
      },
      { on: 'pel', x: -3, y: 1, z: -3, links: 3, length: 5.6 },
      { on: 'pel', x: 3, y: 1, z: -3, links: 3, length: 5.6 },
    ],
  },
  rough: 0.45,
  bounce: { rate: 2.2, depth: 0.06 },
  combo: ['jab', 'sl2', 'cross', 'kick', 'sl'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'snare', name: 'Mind the Reeds', material: 'venom' },
    { shape: 'behind', name: 'Shed Skin' },
  ],
  touch: { say: 'Poisoned', time: 5, burn: 5.5 },
  projectile: { shape: 'orb', size: 0.7, speed: 20, glow: 1.2 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [5, 1.5, 3.9],
      [2.8, 0.3, 1.9],
      [1.4, 0.1, 1.1],
      [0.2, 0.03, 0.2],
    ],
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'flow',
  weather: { kind: 'venom', rate: 30, from: 0.3, fall: 0.9, life: 3.4, size: 0.06 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#12061c', '#7a2a6c', '#220c2c', '#c05aa8', '#ff9ae0', '#ffb8ec', 2.9, '#8a5a98', '#2a1a30', 1.25],
  // The same, for the inside of their domain
  domain: ['#05020a', '#3a0c3c', '#0c0412', '#8a2478', '#ff5ad0', '#ff9ae0', 2.4, '#7a2a78', '#30103a', 1.3],
  poses: {
    idle: pose([24, -30, 0], [-22, 28, 0], [-44, 0, 34], -70, [-64, 0, 26], -60, [30, 12], 48, [-34, 12], 54),
    win: pose([10, 20, 6], [-4, -24, 12], [-90, -50, 0], -110, [20, 0, 40], -30, [10, 10], 16, [-18, 10], 30),
  },
  glyph: ['...##...', '.##..##.', '##.##.##', '#..##..#', '#..##..#', '##.##.##', '.##..##.', '...##...'],
};
