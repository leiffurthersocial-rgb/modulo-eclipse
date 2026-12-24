import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'ghost',
  name: 'Kanna',
  element: 'Ghost',
  // Who they are. Every move should follow from it
  story: 'Buried without a name. Walks with all the others.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Borrowed Hands', 'Slips into their body and makes them hit themselves. Then the wall.'],
      ['Nobody Home', 'Three blows go straight through. Then a hand takes something out of them and closes.'],
      ['Follow the Light', 'A pretty little flame leads them on. Five more come from behind.'],
    ],
    ultimates: [
      ['The Ones Before You', 'Everybody who ever fell here gets up for one blow each.'],
      [
        'Night Procession',
        'A line of hooded figures with lanterns walks through them. The last carries no light.',
      ],
      [
        'The Hungry One',
        'A giant skeleton climbs over the edge of the arena, grabs them and eats them. Briefly.',
      ],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#35dcc0',
  light: [0.03, 0.78, 0.62],
  scorch: '#28c0a4',
  // How they fight, see fight/classes.js
  role: 'assassin',
  // Stats
  reach: 1.8,
  speed: 1.06,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 0.75,
  power: 0.93,
  mass: 0.8,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.45, patience: 0.6, cunning: 0.85, nerve: 0.4, reflex: 0.21, range: 0.5 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.057,
  leg: 18,
  rim: '#1c7a70',
  gut: ['#30ffd8', 3],
  alt: '#d0a0e0',
  rig: {
    shoulder: 5.6,
    neck: 12,
    hipWidth: 1.4,
    weapon: 1,
    cloth: [
      { on: 'pel', x: 0, y: 0, z: -3, links: 5, length: 5 },
      { on: 'pel', x: 0, y: 0, z: 3, links: 4, length: 5 },
      { on: 'hd', x: 0, y: 1, z: -4, links: 5, length: 5, parts: ['hair'] },
      { on: 're', x: 0, y: -3, z: -1, links: 4, length: 4, parts: ['slv'] },
      { on: 'le', x: 0, y: -3, z: -1, links: 4, length: 4, parts: ['slv'] },
    ],
  },
  rough: 0.85,
  hover: { height: 0.34, rate: 1.3, sway: 0.1, always: true },
  bounce: { rate: 1.1, depth: 0.02 },
  combo: ['cross', 'sl2', 'sl', 'upper', 'sl'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'seekers', name: 'Night Lights', n: 4, size: 0.36 },
    { shape: 'behind', name: 'Cold Passing', sinks: true, swing: 'cast2' },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'Nothing left to hold', ungrabbed: true, breath: 1.25 },
  touch: { say: 'Haunted', pay: 'Possessed', time: 2.4, slow: 0.86 },
  projectile: { shape: 'orb', size: 0.8, speed: 19, glow: 2.2, volley: 7 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [2.4, 8, 6.4],
      [0.2, 4.6, 3.4],
      [0.03, 1.5, 1.3],
      [0.02, 0.16, 0.2],
    ],
    sway: 2.6,
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'flow',
  weather: { kind: 'ghost', rate: 16, from: 0.6, fall: 0.9, drift: 0.3, life: 3.4, size: 0.06 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#04100f', '#1d5a54', '#0a1c1c', '#3a8a80', '#a8ffe8', '#b8f0e4', 3.1, '#4a7a78', '#16302e', 1.2],
  // The road the dead take, and the fog on both sides of it
  domain: ['#020807', '#2c6e66', '#07100f', '#4aa090', '#c8fff0', '#a0ffe8', 2.9, '#3c6c68', '#0c2220', 1.2],
  poses: {
    idle: pose([16, -12, 5], [20, 8, 10], [-22, 0, 16], -10, [-18, 0, 12], -14, [8, 2], 16, [-6, 2], 34),
    win: pose([8, 0, -4], [26, 0, -16], [-86, 0, 10], -10, [-10, 0, 10], -10, [6, 2], 14, [-8, 2], 30),
  },
  glyph: ['..####..', '.######.', '.#.##.#.', '.######.', '.######.', '.######.', '.#.##.#.', '...#....'],
};
