import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'silk',
  name: 'Ito',
  element: 'Silk',
  // Who they are. Every move should follow from it
  story: 'Came to mend the curtains. Never left the ceiling.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Needlework', 'Drops from above, stabs nine times with whatever arm is free, and ties it off.'],
      ["Cat's Cradle", 'Catches them in a web that changes shape, and is in the way every time.'],
      ['Running Stitch', 'Sews straight through them, in on one side and out on the other. Then pulls.'],
    ],
    ultimates: [
      [
        'The Long Seam',
        'Stitches right across the arena floor, then pulls the thread and the room together.',
      ],
      ['The Sewing Room', 'Wraps them in a cocoon and puts needles in it. They were never the one to hatch.'],
      [
        'The Rest of Her',
        'Eight giant legs come down out of the sky, and then a face, to see what it caught.',
      ],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#ff7ea8',
  light: [1, 0.16, 0.36],
  scorch: '#ff4a80',
  // How they fight, see fight/classes.js
  role: 'assassin',
  // Stats
  reach: 1.75,
  speed: 1.17,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 0.9,
  power: 0.86,

  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.4, patience: 0.9, cunning: 0.88, nerve: 0.5, reflex: 0.19, range: 0.42 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.053,
  leg: 21,
  rim: '#8a2c4c',
  gut: ['#ffa0c0', 2.6],
  alt: '#9adcff',
  rig: {
    shoulder: 6,
    hipWidth: 2.2,
    cloth: [
      {
        on: 'hd',
        x: 0,
        y: 7,
        z: -5,
        links: 7,
        length: 4.4,
        parts: ['mane', 'mane', 'mane', 'mane', 'mane2', 'mane2', 'mane2'],
      },
      { on: 'pel', x: 0, y: 0, z: 4, links: 3, length: 5 },
    ],
    turning: [
      { on: 'tor', at: [-4, 11, -4], part: 'leg', rate: 0 },
      { on: 'tor', at: [-3, 7, -4], part: 'leg', rate: 0 },
      { on: 'tor', at: [4, 11, -4], part: 'leg', rate: 0 },
      { on: 'tor', at: [3, 7, -4], part: 'leg', rate: 0 },
    ],
  },
  rough: 0.5,
  phase: 2.4,
  bounce: { rate: 1.6, depth: 0.05 },

  combo: ['kick', 'sl', 'kick', 'sl2', 'upper'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'descend', name: 'From the Rafters', tie: 'floor' },
    { shape: 'snare', name: 'Wet Paint', hold: 1 },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'All eight', arts: 0.6 },
  touch: { say: 'Tangled', pay: 'Drawn tight', time: 2.6, slow: 0.84 },
  projectile: { shape: 'needle', size: 1, speed: 27, glow: 1.5 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [9, 5, 6],
      [7, 0.9, 2.2],
      [1.8, 0.12, 0.5],
      [0.2, 0.03, 0.08],
    ],
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'strands',
  weather: { kind: 'silk', rate: 15, from: 6, fall: -0.5, drift: 0.8, life: 5, size: 0.04 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#0c0408', '#6a1c38', '#1a0810', '#a84468', '#ffc0d4', '#ffd0dc', 3.1, '#8a5064', '#3a1420', 1.2],
  // Indoors, somewhere nobody has opened a window for years
  domain: ['#040103', '#3a0c1e', '#0a0306', '#7a2442', '#ffd8e4', '#ffc0d0', 2.9, '#6a3c4c', '#2a0c18', 1.15],
  poses: {
    idle: pose([16, -30, 0], [-10, 28, 6], [-60, 20, 6], -70, [-40, 30, 8], -96, [20, 7], 34, [-34, 7], 44),
    win: pose([-6, 16, 0], [8, -14, 12], [-60, -40, 0], -110, [10, 0, 26], -30, [4, 5], 4, [-10, 6], 16),
  },
  glyph: ['#......#', '.#.##.#.', '#.####.#', '.######.', '#.####.#', '.#.##.#.', '#..##..#', '...##...'],
};
