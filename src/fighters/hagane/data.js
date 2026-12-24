import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'metal',
  name: 'Hagane',
  element: 'Metal',
  // Who they are. Every move should follow from it
  story: 'The knight is long gone. The armour has its orders.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Iron Tide', 'A wave of black iron sand rolls in. They jump, and it follows them up.'],
      [
        'Nine Swords, No Hands',
        'Nine swords wait behind the shoulder and leave one by one. The ninth waits longest.',
      ],
      ['Polarity', 'Pulls them in, pushes them away, and pulls them in again with the sword out.'],
    ],
    ultimates: [
      [
        'Ten Thousand Swords',
        'A hill of abandoned swords. Hagane uses them up one by one, then calls all of them.',
      ],
      [
        'The Iron Remembers',
        "Every blade and nail in the ground stands up as one giant that follows Hagane's swing.",
      ],
      [
        'A Suit in Your Size',
        'An empty armour closes round them piece by piece. It fits, and it keeps shrinking.',
      ],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#dfe5ea',
  light: [0.72, 0.8, 0.86],
  scorch: '#cfd8e0',
  // How they fight, see fight/classes.js
  role: 'titan',
  // Stats
  reach: 2.05,
  speed: 0.93,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 1.4,
  power: 1.03,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.55, patience: 0.6, cunning: 0.45, nerve: 0.85, reflex: 0.26, range: 0.5 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.061,
  leg: 18,
  rim: '#59626e',
  gut: ['#dfe9ff', 1.8],
  alt: '#d8a070',
  heavy: true,
  rig: {
    shoulder: 8.5,
    neck: 12,
    hipWidth: 3,
    weapon: 1,
    // A wheel of swords, held up by nothing
    halo: { count: 8, radius: 1.12, y: 9, z: -9, scale: [1, 0.86], lossEvery: 125 },
    cloth: [{ on: 'pel', x: 0, y: 2, z: -5, links: 3, length: 5 }],
  },
  rough: 0.3,
  bounce: { rate: 1.8, depth: 0.035 },
  combo: ['sl', 'slam', 'cross', 'sl2', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'crest', name: 'Row of Blades', material: 'sword', h: 1 },
    { shape: 'stance', name: 'Folded Twice', plates: 5, boost: 1.25, blows: 2, wind: 'brace' },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'Full armour', plates: 4 },
  touch: { say: 'Guard cracked', pay: 'Split steel', time: 1.4, guard: 26 },
  projectile: { shape: 'blade', size: 1, speed: 25, glow: 0.7 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [6, 6.4, 7],
      [2.2, 2.3, 2.5],
      [0.5, 0.52, 0.58],
      [0.1, 0.1, 0.12],
    ],
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'cells',
  weather: { kind: 'metal', rate: 30, from: 0.3, fall: 2.4, life: 2, size: 0.045 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#14181e', '#8a8f96', '#22262c', '#b8bcc2', '#f4f8ff', '#eef4ff', 3.6, '#8f9aa8', '#3a3030', 1.3],
  // The same, for the inside of their domain
  domain: ['#0c0e12', '#a8432e', '#181a20', '#c86a48', '#ffd0a8', '#ffc8a0', 4, '#8a8088', '#50261e', 1.3],
  poses: {
    idle: pose([6, -26, 0], [-4, 24, 0], [-22, 0, 24], -34, [-16, 0, 30], -56, [18, 11], 26, [-26, 11], 34),
    win: pose([-8, 0, 0], [6, 0, 0], [-60, -30, 0], -40, [-60, -30, 0], -40, [8, 10], 8, [-8, 10], 12),
  },
  glyph: ['#......#', '#......#', '##....##', '.##..##.', '..####..', '..#..#..', '..####..', '...##...'],
};
