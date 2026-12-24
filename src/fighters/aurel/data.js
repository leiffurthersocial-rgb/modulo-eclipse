import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'sun',
  name: 'Aurel',
  element: 'Sun',
  // Who they are. Every move should follow from it
  story: 'Looked at the sun for too long. It looked back.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['First Light', 'It goes dark. Then one line of light, for as long as it takes to put the sword away.'],
      [
        'What It Saw',
        'Lifts the blindfold a little. Wherever he looks, the floor burns, and he looks twice.',
      ],
      ["Don't Look", 'Lifts the blindfold for a moment. They swing at what is burnt into their eyes.'],
    ],
    ultimates: [
      [
        'Endless Noon',
        'A white sky with no shade anywhere. They cannot reach Aurel, and then the sun leans in.',
      ],
      [
        'The Sun Comes Down',
        'Drops a small sun. They catch it, and Aurel cuts it in half with them behind it.',
      ],
      [
        'The Long Way Round',
        'Sends the light of a low sun from mirror to mirror and cuts along the last ray.',
      ],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  pale: true,
  color: '#fff0c4',
  light: [1, 0.76, 0.42],
  scorch: '#ffe0a0',
  // How they fight, see fight/classes.js
  role: 'duelist',
  // Stats
  reach: 1.95,
  speed: 1.1,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 1.15,
  power: 1.03,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.45, patience: 0.75, cunning: 0.65, nerve: 0.9, reflex: 0.21, range: 0.45 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.053,
  leg: 20,
  rim: '#7a5a30',
  gut: ['#ffe9b0', 2.4],
  alt: '#ff9aa8',
  rig: {
    weapon: 1,
    // A small eclipse that never leaves the back of the head
    turning: [{ part: 'corona', on: 'hd', at: [0, 6, -9], rate: 0.25 }],
    cloth: [
      { on: 'tor', x: -3.5, y: 6, z: -5, links: 4, length: 5.6 },
      { on: 'tor', x: 3.5, y: 6, z: -5, links: 4, length: 5.6, parts: ['cl', 'cl', 'cl', 'hem'] },
    ],
  },
  rough: 0.6,
  bounce: { rate: 2.4, depth: 0.035 },
  combo: ['sl', 'sl2', 'kick', 'sl', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'lance', name: 'Pinhole' },
    { shape: 'stance', name: 'Eyes Closed', boost: 1.35, blows: 2, wind: 'guard', swing: 'taunt' },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'The blindfold slips', thorns: 7 },
  touch: { say: 'Dazzled', pay: 'Blinded', time: 2.6, haze: 0.16 },
  projectile: { shape: 'crescent', size: 0.95, speed: 26, glow: 1.2 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [9, 7.6, 4.6],
      [7, 4.4, 1.5],
      [3, 1.3, 0.3],
      [0.5, 0.16, 0.04],
    ],
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'facets',
  weather: { kind: 'sun', rate: 34, from: 0.4, fall: 1.6, life: 2.4, size: 0.05 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#3a6aa8', '#ffe2a8', '#8a6a5c', '#fff0d0', '#fff6dc', '#fff0d0', 4.6, '#b8c8e0', '#8a6a48', 1.5],
  // The same, for the inside of their domain
  domain: ['#7a3f1c', '#e8a04a', '#5c2f1c', '#ffcf8a', '#ffffff', '#ffdca0', 4.6, '#d8a468', '#6a3c1c', 1.25],
  poses: {
    idle: pose([4, -36, 0], [-2, 32, 0], [-28, 0, 14], -26, [-36, 30, 8], -96, [14, 8], 18, [-24, 8], 28),
    win: pose([-6, 14, 0], [-14, -10, 0], [-168, 0, 8], -6, [10, 0, 22], -40, [6, 7], 6, [-8, 8], 12),
  },
  glyph: ['...##...', '.#.##.#.', '..####..', '########', '########', '..####..', '.#.##.#.', '...##...'],
};
