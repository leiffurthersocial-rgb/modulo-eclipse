import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'tide',
  name: 'Nerin',
  element: 'Water',
  // Who they are. Every move should follow from it
  story: 'The sea took a sailor, and sent back the armour.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Undertow', 'A whirlpool in the floor pulls them under and a column of water throws them out.'],
      ['Thin as a Coin', 'A jet of water that cuts stone, three passes. The first two can be ducked.'],
      ['Three Puddles', 'Sinks into one puddle and jumps out of another, five times in a row.'],
    ],
    ultimates: [
      ['High Tide, No Shore', 'A wave as high as the sky stands up, and Nerin rides it in.'],
      [
        'Something Older Than the Sea',
        'The floor turns to water. A whale circles once and comes up, mouth first.',
      ],
      [
        'As Deep as It Was',
        'Shuts them in a ball of water and lets it weigh what it weighs at the bottom of the sea.',
      ],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#5b8cff',
  light: [0.08, 0.3, 1],
  scorch: '#1c50ff',
  // How they fight, see fight/classes.js
  role: 'sorcerer',
  // Stats
  reach: 1.95,
  speed: 1.06,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 1.05,
  power: 0.8,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.55, patience: 0.55, cunning: 0.65, nerve: 0.6, reflex: 0.22, range: 0.65 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.053,
  leg: 18,
  rim: '#1a3a9a',
  gut: ['#5a9aff', 2.8],
  alt: '#ff9a8a',
  rig: {
    shoulder: 7.5,
    weapon: 1,
    // Water running off the crest, and a sash
    cloth: [
      { on: 'hd', x: -3, y: 1, z: -8, links: 4, length: 5.6 },
      { on: 'hd', x: 3, y: 1, z: -8, links: 4, length: 5.6 },
      { on: 'pel', x: 0, y: 1, z: -4, links: 3, length: 5.6 },
    ],
  },
  rough: 0.35,
  bounce: { rate: 2.4, depth: 0.05 },
  combo: ['sl', 'jab', 'sl2', 'kick', 'sl2'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'crest', name: 'Breaker', cool: 6, wide: true, h: 1.2 },
    { shape: 'rain', name: 'Cloudburst', cool: 7 },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'Spring tide', arts: 0.6 },
  touch: { say: 'Soaked', pay: 'Undertow', time: 2.4, slow: 0.85, tire: 7 },
  projectile: { shape: 'orb', size: 0.9, speed: 22, glow: 1.4 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [2.6, 4.6, 8],
      [0.35, 1.5, 6],
      [0.08, 0.42, 2.2],
      [0.04, 0.12, 0.5],
    ],
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'flow',
  weather: { kind: 'tide', rate: 90, from: 9, fall: -13, drift: 1.5, life: 0.8, size: 0.05 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#030a22', '#1f4a94', '#07163a', '#4f86d8', '#a8ccff', '#a4c4ff', 3.0, '#5a80c8', '#101c40', 1.2],
  poses: {
    idle: pose([8, -34, 0], [-4, 32, 0], [-52, 0, 20], -46, [-20, 20, 24], -60, [16, 9], 24, [-28, 9], 34),
    win: pose([-6, 10, 0], [-10, -8, 0], [-96, 0, 30], -40, [14, 0, 30], -80, [6, 7], 6, [-8, 8], 12),
  },
  glyph: ['..####..', '.#....#.', '#..##..#', '#.#....#', '#..####.', '##......', '.#######', '........'],
};
