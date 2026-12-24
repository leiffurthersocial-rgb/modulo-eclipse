import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'glass',
  name: 'Iris',
  element: 'Glass',
  // Who they are. Every move should follow from it
  story: 'A mirror that grew tired of doing what you do.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['That Was Yours', 'A reflection of them steps out of a mirror and uses one of their own specials.'],
      ['Wrong Side of the Glass', 'Swaps left and right. They land a very good blow on the wrong one.'],
      ['Seven Years', 'Walks through a pane of glass, and all of the splinters go for them.'],
    ],
    ultimates: [
      [
        'Everyone Here Is You',
        'A room of mirrors, and in every one it is them. Then the reflections come out.',
      ],
      ['You, But Better', 'Her reflection of them uses their own ultimate against them.'],
      ['The Last Picture', 'Steps up to the screen and taps it. The picture cracks, and they crack with it.'],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  pale: true,
  color: '#f3c9ff',
  light: [0.9, 0.52, 1],
  scorch: '#e0b0ff',
  // How they fight, see fight/classes.js
  role: 'sorcerer',
  // Stats
  reach: 2.2,
  speed: 1.06,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 0.75,
  power: 1.15,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.42, patience: 0.8, cunning: 0.95, nerve: 0.55, reflex: 0.2, range: 0.4 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.055,
  leg: 21,
  rim: '#c89aff',
  gut: ['#bff4ff', 2],
  alt: '#ffd0a0',
  rig: {
    shoulder: 6,
    neck: 12,
    hipWidth: 2.2,
    weapon: 1,
    halo: { count: 7, radius: 1, y: 12, z: -7, scale: [1, 0.66, 1.25, 0.8], lossEvery: 140 },
    cloth: [
      { on: 'pel', x: 0, y: 1, z: -3, links: 4, length: 5, parts: ['train', 'train', 'train2', 'train2'] },
      { on: 'pel', x: 0, y: 1, z: 4, links: 3, length: 5, parts: ['front', 'front', 'front'] },
      { on: 'hd', x: 0, y: 4, z: -4, links: 4, length: 5, parts: ['hair', 'hair', 'hair', 'hair2'] },
    ],
  },
  rough: 0.16,
  bounce: { rate: 1.1, depth: 0.02 },
  combo: ['sl', 'sl2', 'kick', 'cross', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'copy', name: 'Yours, Briefly' },
    { shape: 'fan', name: 'Splinters', n: 7, spread: 0.1, size: 0.4 },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'Every edge out', thorns: 9 },
  touch: { say: 'Cut', pay: 'Splintered', time: 2.4, burn: 7 },
  projectile: { shape: 'blade', size: 0.9, speed: 30, glow: 1 },
  // Colour over life, bright to spent, in HDR. It comes apart into the colours it was made of
  particle: {
    ramp: [
      [3.4, 3, 4],
      [3, 1, 2.6],
      [0.3, 1.7, 2.6],
      [0.03, 0.04, 0.12],
    ],
    sway: 0.2,
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'facets',
  weather: { kind: 'glass', rate: 24, from: 8, fall: -1.5, drift: 0.2, life: 5, size: 0.055 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#0c0a18', '#8a7ab8', '#1a1a34', '#a8b4e0', '#fff0ff', '#f0e8ff', 3.2, '#8088b8', '#4a3450', 1.4],
  // A dark hall. The mirrors are the light in it
  domain: ['#05040c', '#322a52', '#0c0a18', '#443c70', '#e8d0ff', '#e4d8ff', 2.4, '#4a4478', '#2a2038', 1],
  poses: {
    // a knuckle against the glass between her and whoever is watching
    tapW: pose([4, -14, 0], [-4, 10, 16], [36, 0, 22], -14, [-58, 10, 6], -96, [4, 5], 6, [-8, 5], 10),
    tap: pose([16, 14, 0], [-10, -8, 20], [44, 0, 24], -10, [-94, 6, -4], -6, [16, 5], 10, [-16, 5], 12),
    idle: pose([-2, 10, 0], [-2, -12, 6], [16, -10, 18], -26, [-64, 26, 12], -76, [-8, 5], 8, [8, 5], 10),
    win: pose([-6, 0, 0], [-10, 0, 14], [10, 0, 24], -10, [-150, 10, 10], -40, [2, 3], 2, [-4, 3], 6),
    dash: pose([26, 0, 0], [-16, 0, 0], [46, 0, 22], -8, [40, 0, 22], -8, [-34, 4], 30, [40, 4], 30),
    guard: pose([6, -16, 0], [2, 14, 0], [-86, -30, 4], -40, [-70, 20, 10], -60, [-14, 8], 24, [16, 8], 20),
  },
  glyph: ['...##...', '..####..', '.##..##.', '.#..#.#.', '.#.#..#.', '.##..##.', '..####..', '...##...'],
};
