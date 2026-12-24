import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'beast',
  name: 'Ulva',
  element: 'Beast',
  // Who they are. Every move should follow from it
  story: 'Hunted the last wolf, and put it on. It fits.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Fetch', 'The wolf drags them back by the ankle, and Ulva finishes it with her claws.'],
      ['Both Sides at Once', 'Ulva from the left, the wolf from the right, and then both together.'],
      ['Voice of the Valley', 'Howls. Everything after that is fast, and ends with both hands.'],
    ],
    ultimates: [
      ['The Long Hunt', 'Five wolves run circles round them, closer every time. The last bite is hers.'],
      ['Even the Sun', 'A wolf as big as the sky swallows the sun, and then spits it out on them.'],
      [
        'What Was Under the Skin',
        'Turns into a giant wolf, catches them, shakes them, and is only her again.',
      ],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#e4f03c',
  light: [0.86, 0.92, 0.03],
  scorch: '#c8d020',
  // How they fight, see fight/classes.js
  role: 'berserker',
  // Stats
  reach: 1.7,
  speed: 1.18,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 1.0,
  power: 1.06,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.88, patience: 0.35, cunning: 0.55, nerve: 0.8, reflex: 0.18, range: 0.12 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.06,
  leg: 17,
  rim: '#8a9418',
  gut: ['#d0301c', 1.2],
  alt: '#d89a80',
  rig: {
    shoulder: 7.4,
    neck: 11,
    neckZ: 2,
    hipWidth: 2.8,
    cloth: [
      { on: 'pel', x: 0, y: 1, z: -4, links: 4, length: 4, parts: ['tail', 'tail', 'tail2', 'tail3'] },
      { on: 'tor', x: 0, y: 11, z: -5, links: 3, length: 5, parts: ['pelt', 'pelt', 'pelt2'] },
    ],
  },
  rough: 0.95,
  bounce: { rate: 2.7, depth: 0.05 },
  combo: ['sl', 'cross', 'sl2', 'upper', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'pounce', name: 'Off the Leash', lift: true, high: 2.2 },
    { shape: 'nova', name: 'Back Off', wind: 'charge', swing: 'open' },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'All wolf', pace: 1.1, steal: 0.08 },
  touch: { say: 'Hunted', pay: 'Run down', time: 3, burn: 6 },
  projectile: { shape: 'crescent', size: 1, speed: 28, glow: 1 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [6, 7, 0.8],
      [2.6, 2.8, 0.16],
      [0.5, 0.42, 0.05],
      [0.05, 0.045, 0.03],
    ],
    sway: 0.8,
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'strands',
  weather: { kind: 'dust', rate: 26, from: 0.4, fall: 0.5, drift: 2.4, life: 3, size: 0.06 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#07090d', '#4a4c44', '#10131a', '#7c7e6c', '#f0ff70', '#f4f2d0', 3, '#68707c', '#2a2820', 1.3],
  // After something has eaten the sun
  domain: ['#000000', '#0a0b06', '#020302', '#12140a', '#000000', '#c8d0a0', 0.5, '#2c3020', '#101208', 0.7],
  poses: {
    idle: pose([34, -16, 0], [-28, 14, 0], [-34, 0, 34], -46, [-14, 0, 38], -56, [-34, 14], 62, [-8, 12], 62),
    win: pose([-16, 0, 0], [-42, 0, 0], [16, 0, 36], -20, [16, 0, 36], -20, [6, 10], 14, [-10, 10], 24),
    dash: pose([78, 0, 0], [-64, 0, 0], [-70, 0, 14], -30, [-20, 0, 14], -40, [-60, 6], 90, [30, 6], 40),
    guard: pose(
      [40, -10, 0],
      [-34, 8, 0],
      [-86, -20, 20],
      -60,
      [-60, -10, 26],
      -70,
      [-30, 16],
      66,
      [-14, 16],
      70,
    ),
  },
  glyph: ['#......#', '##....##', '##.##.##', '########', '#..##..#', '########', '.######.', '..#..#..'],
};
