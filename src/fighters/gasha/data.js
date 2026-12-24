import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'bone',
  name: 'Gasha',
  element: 'Bone',
  // Who they are. Every move should follow from it
  story: 'A whole army, buried in a hurry. It got up as one.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Ten Fingers', 'Shoots off his fingers. They stay in, and when he makes a fist they start to grow.'],
      [
        'Forward March',
        'Three rows of shields come up between them and march. The spears are behind the third.',
      ],
      ['Lend Me an Arm', 'The arm keeps getting longer, goes once round them, and then it is lifted.'],
    ],
    ultimates: [
      ['Roll Call', 'Hundreds of hands come out of the floor and pass them on, all the way to the general.'],
      [
        'The Forest Underneath',
        'A forest of bone comes up all over the arena, and he can step out of any part of it.',
      ],
      ['Room for One More', 'Falls apart, and gets up again with them inside the ribs.'],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  pale: true,
  color: '#d9f2b0',
  light: [0.52, 0.86, 0.26],
  scorch: '#a8d868',
  // How they fight, see fight/classes.js
  role: 'titan',
  // Stats
  reach: 1.85,
  speed: 0.88,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 1.15,
  power: 1.14,
  mass: 1.4,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.58, patience: 0.6, cunning: 0.42, nerve: 0.98, reflex: 0.29, range: 0.32 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.062,
  leg: 16,
  rim: '#6f8a4a',
  gut: ['#d8ff90', 3],
  alt: '#c8a0a0',
  rig: {
    shoulder: 12.5,
    shoulderY: 11,
    hipWidth: 3.6,
    neck: 19,
    neckZ: 3,
    hand: -12,
    cloth: [
      { on: 'pel', x: 0, y: 1, z: 5, links: 2, length: 5 },
      { on: 'tor', x: 3, y: 33, z: -8, links: 4, length: 5, parts: ['flag', 'flag2', 'flag', 'flag3'] },
    ],
  },
  rough: 0.85,
  heavy: true,
  bareFists: true,
  phase: 0.8,
  bounce: { rate: 1.2, depth: 0.05 },
  combo: ['slam', 'cross', 'sl', 'jab', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'boomerang', name: 'On Loan', arm: true },
    { shape: 'nova', name: 'Ribs Out', material: 'bone', r: 3.2 },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'Reinforcements', plates: 4 },
  touch: { say: 'Recruited', pay: 'Fall in', time: 2.6, slow: 0.86, guard: 12 },
  projectile: { shape: 'bone', size: 1.2, speed: 20, glow: 0.35, spins: true },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [4.5, 6.4, 2.2],
      [1.6, 2.5, 0.7],
      [0.42, 0.44, 0.3],
      [0.2, 0.18, 0.14],
    ],
    spin: 2,
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'cells',
  weather: { kind: 'bone', rate: 12, from: 0.2, fall: 0.7, drift: 0.2, life: 4, size: 0.05 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#0c0d0a', '#5a6236', '#1c1e16', '#8f986a', '#ecffc8', '#eaf2cc', 3.3, '#7f8a68', '#34301f', 1.25],
  poses: {
    idle: pose([20, -14, 0], [-14, 12, 0], [-22, 0, 24], -34, [-34, 0, 20], -46, [16, 15], 40, [-26, 15], 44),
    win: pose([-8, 0, 0], [-8, 0, 0], [-168, 0, 16], -10, [-20, 0, 26], -80, [6, 16], 10, [-8, 16], 14),
  },
  glyph: ['.######.', '########', '#..##..#', '#..##..#', '###..###', '.######.', '.#.##.#.', '.#.##.#.'],
};
