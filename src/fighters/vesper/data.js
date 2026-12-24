import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'shade',
  name: 'Vesper',
  element: 'Shadow',
  // Who they are. Every move should follow from it
  story: 'Harvests by night, since the sun stopped coming.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Moonless Orbit', 'Throws the scythe out in a wide loop, then follows it with a cut in person.'],
      ['Hand of the Well', 'A giant hand rises out of the shadow under them, closes, lifts and slams.'],
      [
        'Murder of Crows',
        'Flights of crows pour out of the cloak. The last ones come together as one big bird.',
      ],
    ],
    ultimates: [
      [
        'The Long Night',
        'All light goes out and only eyes are left. Two huge hands hold them for a single cut.',
      ],
      [
        'Your Own Shadow',
        'Their own shadow stands up, knows every move they have, and then holds them still.',
      ],
      ['The Moon Is Only a Blade', 'Takes the moon down and reaps the whole arena with it, pass after pass.'],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#c07bff',
  light: [0.55, 0.14, 1],
  scorch: '#a02cff',
  // How they fight, see fight/classes.js
  role: 'reaper',
  // Stats
  reach: 1.95,
  speed: 1.05,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 0.8,
  power: 1.4,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.55, patience: 0.7, cunning: 0.85, nerve: 0.6, reflex: 0.22, range: 0.35 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.054,
  leg: 18,
  rim: '#7a35c8',
  gut: ['#b050ff', 3.4],
  alt: '#e06a80',
  rig: {
    shoulder: 7.5,
    weapon: 1,
    cloth: [{ on: 'tor', x: 0, y: 11, z: -5, links: 5, length: 6.6, parts: ['cl', 'cl', 'cl', 'cl', 'cl2'] }],
  },
  smoky: true,
  darkBlade: true,
  clash: 'sl',
  swingPitch: 2600,
  hover: { height: 0.1, rate: 1.7, sway: 0.05 },
  // Keeps the weapon out of the floor
  flat: -40,
  wrist: { block: 20, parryR: 20, parryL: 10, guard: 20 },
  combo: ['sl', 'sl2', 'sl', 'kick', 'sl2'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'behind', name: 'Out of Your Shadow' },
    { shape: 'hook', name: 'Long Arm of Dusk', w: 0.09 },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'Past sunset', arts: 0.6 },
  touch: { say: 'Dimmed', pay: 'Never saw it', time: 3, haze: 0.12 },
  projectile: { shape: 'orb', size: 1, speed: 21, glow: 0.6 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [4.5, 1.4, 9],
      [1.5, 0.18, 3.6],
      [0.25, 0.03, 0.7],
      [0.02, 0.005, 0.04],
    ],
    sway: 2.4,
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'flow',
  weather: { kind: 'void', rate: 26, from: 0.4, fall: 1.4, life: 2.6, size: 0.16 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#050208', '#3b1450', '#0a0410', '#6a2f86', '#d49aff', '#c79cff', 2.0, '#6a4a90', '#1a0c26', 0.8],
  poses: {
    // The blade hangs down, so the whole blow stays higher
    slam: pose([30, 0, 0], [-22, 0, 0], [-88, 0, 6], -8, [-88, 0, 6], -8, [24, 12], 50, [-62, 12], 96),
    heavyW: pose([8, 72, 0], [-6, -58, 0], [-88, 92, 0], -80, [24, 0, 34], -46, [28, 8], 26, [-34, 8], 40),
    idle: pose([14, -18, 0], [-10, 16, 4], [-38, 0, 30], -26, [8, 0, 22], -30, [10, 6], 20, [-14, 6], 22),
    win: pose([0, -16, 0], [10, 12, 0], [-54, 0, 24], -36, [12, 0, 14], -20, [2, 5], 4, [-4, 5], 6),
  },
  glyph: ['..####..', '.###....', '###.....', '###.....', '###....#', '.###..##', '..#####.', '...###..'],
};
