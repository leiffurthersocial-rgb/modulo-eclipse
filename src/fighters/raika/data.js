import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'volt',
  name: 'Raika',
  element: 'Lightning',
  // Who they are. Every move should follow from it
  story: 'The dog that guarded the sky. It slipped its lead.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Stormwalk', 'Calls lightning down six times, each strike closer. The last one lands on top of them.'],
      [
        'Six Cuts of Rain',
        'Becomes a bolt and passes through them six times, then finishes with a seventh cut.',
      ],
      ['The Old Kennel', 'Bars of lightning close in from all sides. Then a bolt comes down in the middle.'],
    ],
    ultimates: [
      [
        'Eight Drums Break Heaven',
        'Rises into a storm, hammers the floor with lightning and throws a spear made of it.',
      ],
      [
        'The Sky Lets Go of Its Dog',
        'A wolf of pure lightning runs down out of the clouds, takes them by the middle and shakes.',
      ],
      [
        'Everywhere I Have Been',
        'Draws a net of lightning by running. Then every line is pulled tight at once.',
      ],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#86dcff',
  light: [0.3, 0.68, 1],
  scorch: '#46b4ff',
  // How they fight, see fight/classes.js
  role: 'berserker',
  // Stats
  reach: 1.5,
  speed: 1.15,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 0.95,
  power: 0.95,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.8, patience: 0.2, cunning: 0.45, nerve: 0.7, reflex: 0.19, range: 0.35 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.053,
  leg: 18,
  rim: '#1d4a66',
  gut: ['#7fe0ff', 3.4],
  alt: '#7f8cc8',
  rig: {
    cloth: [
      { on: 'tor', x: -2.5, y: 11, z: -4, links: 6, length: 5.6 },
      { on: 'tor', x: 2.5, y: 11, z: -4, links: 5, length: 5.6 },
    ],
    halo: { count: 8, radius: 0.72, y: 9, z: -9, scale: [0.85], flat: true, lossEvery: 135 },
  },
  rough: 0.5,
  boltTrail: true,
  whiteBolts: true,
  bounce: { rate: 4.6, depth: 0.05, hop: true },
  combo: ['jab', 'cross', 'kick', 'sl2', 'upper'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'through', name: 'Before the Drum', jag: 0.12, swing: 'kick' },
    { shape: 'snare', name: 'Live Wire' },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'Off the lead', pace: 1.12 },
  touch: { say: 'Shocked', pay: 'Grounded', time: 1.6, tire: 14 },
  projectile: { shape: 'javelin', size: 0.7, speed: 34, glow: 3.2 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [9, 12, 15],
      [3, 7, 13],
      [0.7, 2.2, 7],
      [0.1, 0.3, 1.4],
    ],
    sway: 9,
    flicker: true,
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'strands',
  weather: { kind: 'volt', rate: 26, from: 5, fall: -2, drift: 1, life: 1.2, size: 0.05 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#050d18', '#1f5672', '#0e2230', '#7cc4d8', '#d8f6ff', '#bfeaff', 3.6, '#7fb0d0', '#16303c', 1.3],
  poses: {
    idle: pose([6, -30, 0], [-3, 28, 0], [10, 0, 26], -38, [-50, 0, 18], -40, [20, 10], 22, [-26, 8], 30),
    win: pose([-6, 14, 0], [-16, -6, 0], [-168, 0, 20], -8, [16, 0, 34], -90, [6, 9], 4, [-6, 9], 8),
  },
  glyph: ['.....###', '....###.', '...###..', '..######', '....###.', '...###..', '..##....', '.##.....'],
};
