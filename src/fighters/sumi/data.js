import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'ink',
  name: 'Sumi',
  element: 'Ink',
  // Who they are. Every move should follow from it
  story: 'A portrait that turned out better than the painter.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Paper Tiger', 'Paints a tiger that leaps, bites and shakes them. It was only ever paint.'],
      ['Crossed Out', 'Strokes hang in the air where the brush went, and then they cut.'],
      ['Still Wet', 'Throws a puddle of ink that makes them slip, holds their legs and skates through.'],
    ],
    ultimates: [
      ['The Blank Page', 'The world turns to paper. Sumi paints strokes and creatures on it, and signs it.'],
      [
        'One Breath, One Circle',
        'A giant brush draws one circle round them, tightens it and puts the dot in the middle.',
      ],
      ['Read It to the End', 'They stand in a giant book. The lines get up and attack, then it falls shut.'],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#cbb48c',
  light: [0.8, 0.7, 0.52],
  scorch: '#6a5c44',
  // How they fight, see fight/classes.js
  role: 'sorcerer',
  // Stats
  reach: 2.1,
  speed: 1.08,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 0.85,
  power: 0.97,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.65, patience: 0.4, cunning: 0.7, nerve: 0.6, reflex: 0.21, range: 0.4 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.057,
  leg: 20,
  rim: '#8c8474',
  gut: ['#0a0a0e', 0],
  alt: '#9ab0d8',
  rig: {
    shoulder: 6.2,
    neck: 12,
    hipWidth: 2.3,
    weapon: 1,
    cloth: [
      { on: 'pel', x: 0, y: 1, z: -4, links: 4, length: 5 },
      { on: 're', x: 0, y: -4, z: -1, links: 3, length: 4, parts: ['slv'] },
      { on: 'le', x: 0, y: -4, z: -1, links: 3, length: 4, parts: ['slv'] },
    ],
  },
  rough: 0.8,
  // The stroke is black, only its edge is lit
  darkBlade: true,
  bounce: { rate: 1.9, depth: 0.03 },
  combo: ['sl', 'sl2', 'upper', 'sl', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'rain', name: 'Blots', n: 6 },
    { shape: 'seekers', name: 'Swallows', n: 4 },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'Still wet', arts: 0.6 },
  touch: { say: 'Blotted', pay: 'Blacked out', time: 2.6, haze: 0.14 },
  projectile: { shape: 'crescent', size: 1.1, speed: 27, glow: 0.05 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [0.012, 0.012, 0.016],
      [0.016, 0.016, 0.02],
      [0.03, 0.03, 0.036],
      [0.07, 0.066, 0.06],
    ],
    sway: 0.8,
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'strands',
  weather: { kind: 'ink', rate: 34, from: 7, fall: -3.4, life: 2.4, size: 0.06 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#5c564a', '#d8cbb0', '#38342e', '#efe6d2', '#fff8e8', '#fff2dc', 3.8, '#b8ae9a', '#5a5040', 1.5],
  // Paper, all the way round
  domain: ['#e6dcc6', '#f2ead8', '#b8ae98', '#faf4e6', '#ffffff', '#fff6e6', 3.4, '#d8cfba', '#a89c84', 1.9],
  poses: {
    idle: pose([4, -34, 0], [-2, 30, 0], [-30, 10, 18], -46, [24, 0, 22], -64, [14, 6], 14, [-22, 7], 24),
    win: pose([12, 10, 0], [16, -8, 0], [-70, -30, 0], -70, [-66, -34, 0], -80, [4, 5], 4, [-6, 5], 8),
  },
  glyph: ['..####..', '.##..##.', '##......', '##.....#', '##.....#', '##....##', '.##..##.', '..####..'],
};
