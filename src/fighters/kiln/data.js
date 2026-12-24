import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'fire',
  name: 'Kiln',
  element: 'Fire',
  // Who they are. Every move should follow from it
  story: 'A forge that nobody put out. One day it got up.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Falling Forge', 'Jumps out of sight and comes down on them like a meteor.'],
      ['Vein of the World', 'Splits the floor. The crack runs to them and erupts under their feet.'],
      ['Bellows', 'One long breath in, and an even longer one of fire out.'],
    ],
    ultimates: [
      ['First Kiln Dragon', 'A dragon of magma climbs out of a crater, coils round the arena and dives.'],
      [
        'Caldera',
        'The arena swells into a volcano with them on top. It goes off, and Kiln puts the lid back on.',
      ],
      [
        'Hit It Until It Listens',
        'Puts them on an anvil as wide as a room. Three blows, each hotter than the last.',
      ],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#ff8a3c',
  light: [1, 0.36, 0.07],
  scorch: '#ff5a10',
  // How they fight, see fight/classes.js
  role: 'berserker',
  // Stats
  reach: 1.7,
  speed: 0.88,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 1.15,
  power: 1.15,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.9, patience: 0.15, cunning: 0.25, nerve: 0.85, reflex: 0.28, range: 0.25 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.062,
  leg: 16,
  rim: '#6e2208',
  gut: ['#ff7a18', 4],
  alt: '#74a0c0',
  rig: {
    shoulder: 12.5,
    shoulderY: 11,
    hipWidth: 4,
    neck: 14,
    neckZ: 1,
    hand: -10,
    cloth: [{ on: 'pel', x: 0, y: 1, z: -6, links: 3, length: 5.6 }],
  },
  rough: 0.8,
  heavy: true,
  bareFists: true,
  rises: true,
  phase: 1,
  bounce: { rate: 1.7, depth: 0.05 },
  combo: ['cross', 'jab', 'cross', 'upper', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'pounce', name: 'Anvil First' },
    { shape: 'nova', name: 'Flashover' },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'White heat', thorns: 8 },
  touch: { say: 'Burning', pay: 'Flashpoint', time: 3, burn: 9 },
  projectile: { shape: 'orb', size: 1, speed: 21, glow: 2.4, volley: 4 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [9, 6, 2.4],
      [7, 2.1, 0.25],
      [2.6, 0.32, 0.03],
      [0.09, 0.05, 0.05],
    ],
    sway: 3.2,
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'cells',
  weather: { kind: 'ember', rate: 50, from: 0.6, fall: 2.2, drift: 0.6, life: 2.6, size: 0.06 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#1c0705', '#d9481a', '#3a0e08', '#ff9a4a', '#ffe0a0', '#ffab66', 4.4, '#c0785a', '#7a2a12', 1.5],
  poses: {
    idle: pose([14, -14, 0], [-10, 12, 0], [-30, 0, 30], -62, [-44, 0, 30], -66, [16, 16], 34, [-30, 16], 42),
    win: pose([-22, 0, 0], [-26, 0, 0], [-40, 0, 86], -96, [-40, 0, 86], -96, [6, 18], 10, [-6, 18], 10),
  },
  glyph: ['...#....', '...##...', '..###.#.', '.#######', '.#######', '###..###', '##....##', '.##..##.'],
};
