import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'crow',
  name: 'Crake',
  element: 'Crows',
  // Who they are. Every move should follow from it
  story: 'Put up to scare the crows. They were good company.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Haymaker', 'Turns them over like hay, three times, and then shows them what a haymaker is.'],
      ['Nothing but Straw', 'They hit him very hard. It was a coat full of straw, and he is behind them.'],
      ['Feeding Time', 'Throws a handful of corn over them. Every bird for miles around has seen it.'],
    ],
    ultimates: [
      [
        'The Field After Dark',
        'Corn grows over the whole arena, higher than a head. Something in there is moving.',
      ],
      [
        'Your Turn on the Post',
        'Hangs them up on his post, gives them his hat and leaves. Then the birds come.',
      ],
      [
        'Taller at Night',
        'Stands up behind the arena, taller than the gate, and mows. He was behind them the whole time.',
      ],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  pale: true,
  color: '#ffb02e',
  light: [1, 0.46, 0.05],
  scorch: '#e89020',
  // How they fight, see fight/classes.js
  role: 'reaper',
  // Stats
  reach: 2.05,
  speed: 1.02,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 0.95,
  power: 1.06,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.48, patience: 0.86, cunning: 0.74, nerve: 0.72, reflex: 0.21, range: 0.46 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.056,
  leg: 20,
  rim: '#8a5a20',
  gut: ['#ffd070', 2.2],
  alt: '#8ab0ff',
  rig: {
    shoulder: 7,
    hipWidth: 2.2,
    weapon: 1,
    cloth: [
      { on: 'tor', x: 0, y: 12, z: -5, links: 4, length: 6, parts: ['cape', 'cape', 'cape', 'cape2'] },
      { on: 'pel', x: 0, y: 1, z: 4, links: 2, length: 5 },
    ],
  },
  rough: 0.9,
  phase: 3.1,
  bounce: { rate: 1.1, depth: 0.03 },
  flat: -30,
  wrist: { block: 20, parryR: 20, parryL: 10, guard: 30 },
  combo: ['sl', 'kick', 'sl2', 'sl', 'upper'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'seekers', name: 'One for Sorrow', n: 3, size: 1.1, look: 'crow' },
    { shape: 'whirl', name: 'Threshing', lift: true },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'They all came back', thorns: 7 },
  touch: { say: 'Pecked at', pay: 'Picked clean', time: 3.2, burn: 7.5 },
  projectile: { shape: 'crow', size: 1.35, speed: 21, glow: 0.12 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [8, 4.6, 0.9],
      [2.4, 0.9, 0.1],
      [0.09, 0.07, 0.09],
      [0.03, 0.026, 0.04],
    ],
    sway: 2.6,
    spin: 3,
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'cells',
  weather: { kind: 'crow', rate: 16, from: 6, fall: -0.7, drift: 1.1, life: 5, size: 0.07 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#0d0b14', '#8a4a18', '#1c1620', '#b06a30', '#ffe0a0', '#ffcf94', 3, '#6c5a62', '#3a2414', 1.15],
  poses: {
    idle: pose([6, -20, 5], [2, 16, -12], [-46, 0, 34], -34, [4, 0, 30], -26, [8, 5], 12, [-14, 7], 20),
    // the way he stood for thirty years
    win: pose([0, 0, 0], [16, 0, 14], [0, 0, 88], -4, [0, 0, 88], -4, [2, 3], 2, [-2, 3], 4),
  },
  glyph: ['..####..', '..####..', '########', '.#.##.#.', '.######.', '.#.#.#..', '..####..', '.#.##.#.'],
};
