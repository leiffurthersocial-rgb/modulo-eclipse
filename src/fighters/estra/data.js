import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'star',
  name: 'Estra',
  element: 'Stars',
  // Who they are. Every move should follow from it
  story: 'Drew maps of the stars. One night, something drew back.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      [
        'Make a Wish',
        'One very small star comes down slowly, right into their hands. They should not have looked.',
      ],
      ['The Sky Turns', 'All the stars start to turn round them, faster and closer, until they cut.'],
      ['The Little Bear', 'Joins a few dots. It is a bear, it is not little, and it has seen them.'],
    ],
    ultimates: [
      [
        'The Hunter Lets Go',
        'Draws an archer across the whole sky. He has been aiming for a very long time.',
      ],
      [
        'Put Among the Stars',
        'Pins stars to them, joins the lines and hangs them up in the sky. Then rubs them out.',
      ],
      [
        'Everything in Line',
        'Six planets go round them, each on its own path. Once, all of them stand in one row.',
      ],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#ffb99a',
  light: [1, 0.4, 0.22],
  scorch: '#ff9a70',
  // How they fight, see fight/classes.js
  role: 'sorcerer',
  // Stats
  reach: 1.75,
  speed: 0.98,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 0.9,
  power: 1.02,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.42, patience: 0.8, cunning: 0.7, nerve: 0.48, reflex: 0.23, range: 0.88 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.054,
  leg: 21,
  rim: '#8a4a6a',
  gut: ['#ffc8a0', 3],
  alt: '#a0d8ff',
  rig: {
    shoulder: 6.5,
    hipWidth: 2.4,
    neck: 17,
    weapon: 1,
    cloth: [
      { on: 'pel', x: 0, y: -3, z: 0, links: 1, length: 5, parts: ['skirt'] },
      { on: 'tor', x: 0, y: 12, z: -5, links: 5, length: 6, parts: ['cl', 'cl', 'cl', 'cl', 'cl2'] },
    ],
    turning: [
      { on: 'hd', at: [0, 5, 0], part: 'orb1', axis: 'y', rate: 0.9 },
      { on: 'hd', at: [0, 5, 0], part: 'orb2', axis: 'x', rate: 0.6 },
      { on: 'hd', at: [0, 5, 0], part: 'orb3', axis: 'z', rate: -1.3, tilt: [1.1, 0.5, 0] },
    ],
  },
  rough: 0.55,
  phase: 1.1,
  hover: { height: 0.16, rate: 1.3, sway: 0.06 },
  flat: -30,
  combo: ['sl', 'sl2', 'upper', 'sl', 'slam'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'orbit', name: 'Morning Stars', cool: 6.5, lines: true },
    { shape: 'rain', name: 'Shooting Stars', n: 4, size: 0.9 },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'A clear night', arts: 0.6 },
  touch: { say: 'Starstruck', pay: 'Joined the dots', time: 2.8, haze: 0.13 },
  projectile: { shape: 'star', size: 1.1, speed: 23, glow: 1, spins: true },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [9, 6.5, 5],
      [7, 2.4, 1.2],
      [1.4, 0.4, 0.7],
      [0.1, 0.05, 0.25],
    ],
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'rings',
  weather: { kind: 'star', rate: 14, from: 5, fall: -0.25, drift: 0.15, life: 6, size: 0.045 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#03040f', '#3a2350', '#0a0a20', '#7a4a70', '#ffd8c4', '#ffd6c8', 2.8, '#5a5a92', '#241a3a', 1.2],
  poses: {
    idle: pose([-2, -16, 0], [6, 14, 0], [-44, 0, 26], -30, [-30, 20, 14], -84, [8, 5], 12, [-14, 5], 18),
    win: pose([-10, 0, 0], [-14, 0, 0], [-30, 0, 30], -20, [-160, 0, 20], -14, [4, 4], 6, [-8, 4], 10),
  },
  glyph: ['...##...', '...##...', '#..##..#', '.######.', '.######.', '#..##..#', '...##...', '...##...'],
};
