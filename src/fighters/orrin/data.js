import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'time',
  name: 'Orrin',
  element: 'Time',
  // Who they are. Every move should follow from it
  story: 'Came a minute late to a duel, and wound it back.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      [
        'Sweep of the Second Hand',
        'A huge clock hand sweeps the floor. The first is jumped, the second ducked, the third lands.',
      ],
      [
        'A Borrowed Minute',
        'Hits them again and again with nothing to show for it. Then every blow lands at once.',
      ],
      [
        'Between Two Seconds',
        'Stops the world, takes a walk round them and leaves a clock hand in the air at every step.',
      ],
    ],
    ultimates: [
      ['The Twelfth Hour', 'A great clock strikes, one blow an hour. At twelve only Orrin can still move.'],
      [
        'Once More, From the Start',
        'Beats them, winds time back, and beats them again. The last time he does it differently.',
      ],
      ['As Long as It Takes', 'Shuts them in an hourglass that fills with sand, and then turns it over.'],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#c3ccff',
  light: [0.46, 0.55, 1],
  scorch: '#aab4ff',
  // How they fight, see fight/classes.js
  role: 'duelist',
  // Stats
  reach: 2,
  speed: 1.03,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 0.85,
  power: 1.24,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.45, patience: 0.7, cunning: 0.9, nerve: 0.65, reflex: 0.2, range: 0.4 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.054,
  leg: 21,
  rim: '#5262c0',
  gut: ['#c6d2ff', 2.6],
  alt: '#c88a6a',
  rig: {
    shoulder: 7.5,
    shoulderY: 10,
    neck: 14,
    hipWidth: 2.2,
    weapon: 1,
    // Four bells of the watch, one lost for every quarter of his health
    halo: { count: 4, radius: 0.82, y: 15, z: -7.6, scale: [1.5, 1, 1], lossEvery: 250 },
    // After the great dial in Prague
    turning: [{ part: 'dial', on: 'tor', at: [0, 15, -9], rate: 0 }],
    cloth: [
      { on: 'pel', x: -4, y: 0, z: -4, links: 4, length: 6 },
      { on: 'pel', x: 4, y: 0, z: -4, links: 4, length: 6 },
    ],
  },
  rough: 0.42,
  // He moves the way a second hand does
  bounce: { rate: 3.14, depth: 0.02 },
  combo: ['sl', 'sl2', 'kick', 'sl', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'rewind', name: 'Take That Back' },
    { shape: 'snare', name: 'Stuck Minute', material: 'brass', hold: 1 },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'A borrowed hour', breath: 1.5 },
  touch: { say: 'Running late', pay: 'Out of time', time: 2, slow: 0.62 },
  projectile: { shape: 'hand', size: 0.8, speed: 24, glow: 1 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [6, 6.2, 8],
      [2.4, 2.6, 4.6],
      [1.3, 0.95, 0.5],
      [0.25, 0.2, 0.2],
    ],
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'dial',
  weather: { kind: 'time', rate: 34, from: 3, fall: 0.15, life: 4, size: 0.06 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#060a26', '#7a74b4', '#1a2050', '#f0cf98', '#ffdc94', '#ffe9c4', 3.6, '#8a94d8', '#4a3a34', 1.35],
  poses: {
    idle: pose([0, -40, 0], [0, 38, 0], [-34, 0, 12], -30, [36, 0, 26], -90, [10, 6], 10, [-16, 7], 18),
    win: pose([-4, 6, 0], [16, -6, 0], [10, 0, 18], -10, [-70, -40, 4], -84, [4, 5], 4, [-4, 5], 6),
  },
  glyph: ['..####..', '.#.##.#.', '#..##..#', '#..##..#', '#..###.#', '#......#', '.#....#.', '..####..'],
};
