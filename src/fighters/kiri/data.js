import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'rift',
  name: 'Kiri',
  element: 'Rift',
  // Who they are. Every move should follow from it
  story: 'Cut a door into nowhere. Not all of them came back.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Side Doors', 'Never takes a step. The sword goes in at one door and comes out of seven others.'],
      [
        'Revolving Door',
        'Kicks them through a door. They come out of the other one, back in front of the foot.',
      ],
      [
        'Return to Sender',
        'They throw everything they have. It goes in at one door, and guess where it comes out.',
      ],
    ],
    ultimates: [
      ['Bottomless', 'One door in the floor, one in the sky above it. They fall, and fall, and fall.'],
      [
        'Small Door, Large Door',
        'Puts the sword through a very small door. Over the arena, a very large one opens.',
      ],
      [
        'Not This Room Either',
        'Drags them through door after door, each to another world, looking for the right one.',
      ],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  pale: true,
  color: '#e25cff',
  light: [0.76, 0.08, 1],
  scorch: '#d040ff',
  // How they fight, see fight/classes.js
  role: 'duelist',
  // Stats
  reach: 1.95,
  speed: 1.1,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 0.95,
  power: 1.03,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.6, patience: 0.52, cunning: 0.95, nerve: 0.66, reflex: 0.18, range: 0.58 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.053,
  leg: 20,
  rim: '#7a2c90',
  gut: ['#f0a0ff', 3.4],
  alt: '#80ffc0',
  rig: {
    shoulder: 7,
    hipWidth: 2.2,
    neck: 13,
    weapon: 1,
    cloth: [
      {
        on: 'hd',
        x: 1,
        y: 8,
        z: -4,
        links: 5,
        length: 4.6,
        parts: ['tail', 'tail', 'tail', 'tail', 'tail2'],
      },
      { on: 'pel', x: -3, y: 1, z: -3, links: 3, length: 6, parts: ['cl', 'cl', 'cl2'] },
      { on: 'pel', x: 4, y: 1, z: -3, links: 3, length: 6, parts: ['cl', 'cl', 'cl2'] },
    ],
  },
  rough: 0.5,
  darkBlade: true,
  phase: 5.1,
  bounce: { rate: 1.7, depth: 0.02 },
  flat: -26,
  combo: ['sl', 'sl2', 'kick', 'sl', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'gate', name: 'Next Door' },
    { shape: 'swap', name: 'Changing Places' },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'Every door open', breath: 1.4 },
  swaps: true,
  touch: { say: 'Displaced', pay: 'Cut in two', time: 2.2, haze: 0.1, tire: 6 },
  projectile: { shape: 'crescent', size: 1.1, speed: 25, glow: 1.2 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [8, 3.4, 9],
      [4, 0.35, 6],
      [0.7, 0.04, 1.4],
      [0.04, 0.01, 0.07],
    ],
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'facets',
  weather: { kind: 'rift', rate: 16, from: 3, fall: 0.2, drift: -0.6, life: 3.4, size: 0.05 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#07020d', '#5a1470', '#12061c', '#9a3cb0', '#fbd0ff', '#f0c0ff', 2.6, '#74509a', '#260f36', 1.1],
  poses: {
    idle: pose([6, -42, 0], [-2, 38, 0], [16, 0, 24], -30, [-46, 30, 6], -70, [18, 7], 22, [-26, 8], 32),
    win: pose([-2, 30, 0], [4, -26, 0], [-30, 0, 20], -110, [14, 0, 20], -20, [4, 5], 4, [-6, 6], 10),
  },
  glyph: ['......##', '...###..', '..#..#..', '.#...#..', '.#...#..', '.#..#...', '.###....', '#.......'],
};
