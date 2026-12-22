import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'bloom',
  name: 'Yarrow',
  element: 'Bloom',
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#ff8fd2',
  light: [1, 0.24, 0.62],
  scorch: '#ff5ab0',
  // Stats
  reach: 1.5,
  speed: 1.08,
  power: 0.96,
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.054,
  leg: 19,
  rim: '#6a2a50',
  gut: ['#9aff7a', 2.4],
  alt: '#8ab4ff',
  bareFists: true,
  rig: {
    shoulder: 7,
    cloth: [
      { on: 'pel', x: -3, y: 1, z: -3, links: 3, length: 5.6 },
      { on: 'pel', x: 3, y: 1, z: -3, links: 3, length: 5.6 },
      { on: 'hd', x: 0, y: 3, z: -5, links: 5, length: 5.6 },
    ],
  },
  rough: 0.75,
  bounce: { rate: 3, depth: 0.045 },
  combo: ['jab', 'kick', 'cross', 'upper', 'kick'],
  projectile: { shape: 'crescent', size: 0.75, speed: 21, glow: 0.9, spins: true },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [6, 3.4, 4.8],
      [3.2, 0.8, 1.9],
      [1.5, 0.28, 0.8],
      [0.4, 0.1, 0.2],
    ],
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'strands',
  weather: { kind: 'bloom', rate: 60, from: 7, fall: -1.3, drift: 1.1, life: 4.5, size: 0.09 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#241434', '#d8789c', '#53305c', '#ffc4d4', '#ffe4d8', '#ffe0d8', 3.4, '#d8a0c0', '#4a3a30', 1.4],
  poses: {
    idle: pose([6, -24, 6], [2, 22, -14], [-50, 0, 30], -76, [-34, 0, 44], -96, [16, 9], 30, [-26, 9], 38),
    win: pose([-8, 14, 8], [-4, -10, 16], [-150, 0, 30], -30, [-20, 0, 60], -90, [8, 7], 10, [-8, 12], 30),
  },
  glyph: ['..#..#..', '.##..##.', '########', '.##..##.', '.######.', '########', '.##..##.', '..#..#..'],
};
