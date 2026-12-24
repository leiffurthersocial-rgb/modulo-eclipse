import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'blood',
  name: 'Morrow',
  element: 'Blood',
  // Who they are. Every move should follow from it
  story: 'Gave everything once. Has come to collect.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Garden of Needles', 'Drops of blood rise, stretch into needles, wait, and then all go at once.'],
      ['Thread Waltz', 'Hangs them up in red threads and cuts past them four times.'],
      ['Short Lead', 'Ties a thread to them and swings them into the floor, left, right and left again.'],
    ],
    ultimates: [
      [
        'Harvest of the Red Moon',
        'The floor floods, threads hang from the moon, and a ring of scythes closes.',
      ],
      ['The Second Heart', 'Grows a second heart out of what it takes from them. Then a hand closes.'],
      ['Give It Back', 'It rains blood. The rain stops in the air, turns its points inwards and comes in.'],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#ff4d66',
  light: [1, 0.05, 0.12],
  scorch: '#ff1230',
  // How they fight, see fight/classes.js
  role: 'reaper',
  // Stats
  reach: 1.85,
  speed: 1.08,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 1.1,
  power: 1.03,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.7, patience: 0.4, cunning: 0.65, nerve: 0.45, reflex: 0.22, range: 0.4 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.053,
  leg: 19,
  rim: '#7a0a20',
  gut: ['#ff1f3c', 3.2],
  alt: '#7088d8',
  rig: {
    weapon: 1,
    cloth: [
      { on: 'hd', x: 0.5, y: 4, z: -6, links: 3, length: 5, parts: ['tail'] },
      { on: 'pel', x: -2.6, y: 1, z: -3, links: 4, length: 5.6 },
      { on: 'pel', x: 2.6, y: 1, z: -3, links: 4, length: 5.6 },
    ],
  },
  lifesteal: 0.14,
  combo: ['sl2', 'sl', 'jab', 'sl2', 'sl'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'stance', name: 'Blood Price', pay: 24, boost: 1.45, blows: 3 },
    { shape: 'hook', name: 'Red Leash', w: 0.035, jag: 0.01 },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'Every vein open', steal: 0.22 },
  touch: { say: 'Bleeding', pay: 'Open vein', time: 3.5, burn: 7 },
  projectile: { shape: 'crescent', size: 1, speed: 21, glow: 2, spins: true },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [9, 1.6, 1.8],
      [4.5, 0.12, 0.35],
      [1.6, 0.02, 0.09],
      [0.25, 0.004, 0.02],
    ],
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'strands',
  weather: { kind: 'blood', rate: 60, from: 8, fall: -9, life: 0.95, size: 0.05 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#120308', '#7a0c20', '#22040c', '#b82a3c', '#ff5a60', '#ff9a8c', 2.8, '#8c4a58', '#3a0a14', 1.0],
  poses: {
    idle: pose([2, -40, 0], [0, 36, 0], [-64, 10, 16], -20, [34, 0, 30], -70, [14, 6], 12, [-22, 8], 22),
    win: pose([18, 0, 0], [14, 0, 0], [-50, -60, 10], -90, [20, 0, 50], -20, [-20, 6], 14, [14, 6], 10),
  },
  glyph: ['...##...', '...##...', '..####..', '..####..', '.######.', '.######.', '.######.', '..####..'],
};
