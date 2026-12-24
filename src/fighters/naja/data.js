import { pose } from '../../fight/poseFormat.js';

export default {
  id: 'venom',
  name: 'Naja',
  element: 'Poison',
  // Who they are. Every move should follow from it
  story: 'A hundred went into the jar. One came out.',
  // What the overview says about their big moves, in the order of the lists in kit.js
  about: {
    specials: [
      ['Three Bites', 'Three quick bites that each stay in. The poison does the rest without her.'],
      ['Breathe In', 'Three of her in the fog, and none of them real. The fourth is right behind them.'],
      ['Spitting Cobra', 'A giant cobra leans over her shoulder and spits until no dry floor is left.'],
    ],
    ultimates: [
      ['The Jar', 'Closes the arena in a glass jar and fills it with poison. She swims in it, they do not.'],
      ['Eight Heads, One Hunger', 'Eight snakes come out of the floor, bite in turn, and then all at once.'],
      ['What Lives Under the Floor', 'A giant centipede surfaces, winds itself round them and looks down.'],
    ],
  },
  // Interface colour, light colour (linear RGB), scorch colour on the floor
  color: '#ff6fd8',
  light: [1, 0.13, 0.62],
  scorch: '#ff40c0',
  // How they fight, see fight/classes.js
  role: 'assassin',
  // Stats
  reach: 1.55,
  speed: 1.14,
  // How much a full bar is worth: 1 is average. Classes are a way to fight, not an amount of health
  health: 0.95,
  power: 1.06,
  // Character, 0 to 1, see fight/brain.js. `reflex` is in seconds: how old the news is
  mind: { attack: 0.5, patience: 0.65, cunning: 0.95, nerve: 0.35, reflex: 0.2, range: 0.45 },
  // Body: voxel size, leg length in voxels, rim light, what glows inside when chipped, tint in a mirror match
  scale: 0.054,
  leg: 19,
  rim: '#93359a',
  gut: ['#ff7ae0', 2.4],
  alt: '#8aff9a',
  rig: {
    weapon: 2,
    // A plait like a snake, and the tails of the coat
    cloth: [
      {
        on: 'hd',
        x: 0,
        y: 1,
        z: -6,
        links: 9,
        length: 4.6,
        parts: ['tail', 'tail', 'tail', 'tail', 'tail', 'tail', 'tail', 'tail', 'tip'],
      },
      { on: 'pel', x: -3, y: 1, z: -3, links: 3, length: 5.6 },
      { on: 'pel', x: 3, y: 1, z: -3, links: 3, length: 5.6 },
    ],
  },
  rough: 0.45,
  bounce: { rate: 2.2, depth: 0.06 },
  combo: ['jab', 'sl2', 'cross', 'kick', 'sl'],
  // Quick moves, see fight/arts.js, and what their element leaves on whoever it touches
  arts: [
    { shape: 'snare', name: 'Mind the Reeds', material: 'venom' },
    { shape: 'behind', name: 'Shed Skin' },
  ],
  // Once they come unbound, for the rest of the bout (unbound.js)
  loose: { say: 'Sheds the skin', breath: 1.4 },
  touch: { say: 'Poisoned', pay: 'Fatal dose', time: 5, burn: 5.5 },
  projectile: { shape: 'orb', size: 0.7, speed: 20, glow: 1.2 },
  // Colour over life, bright to spent, in HDR
  particle: {
    ramp: [
      [5, 1.5, 3.9],
      [2.8, 0.3, 1.9],
      [1.4, 0.1, 1.1],
      [0.2, 0.03, 0.2],
    ],
  },
  // Shield pattern, and what fills the air while the sky is theirs
  ward: 'flow',
  weather: { kind: 'venom', rate: 30, from: 0.3, fall: 0.9, life: 3.4, size: 0.06 },
  // Sky top, horizon, cloud dark, cloud lit, corona, key light, key strength, ambient sky, ambient ground, ambient strength
  mood: ['#12061c', '#7a2a6c', '#220c2c', '#c05aa8', '#ff9ae0', '#ffb8ec', 2.9, '#8a5a98', '#2a1a30', 1.25],
  // The same, for the inside of their domain
  domain: ['#05020a', '#241030', '#0a0612', '#4a2a5c', '#ff5ad0', '#cfc0e8', 2.6, '#54406e', '#1c1226', 1.2],
  poses: {
    idle: pose([24, -30, 0], [-22, 28, 0], [-44, 0, 34], -70, [-64, 0, 26], -60, [30, 12], 48, [-34, 12], 54),
    win: pose([10, 20, 6], [-4, -24, 12], [-90, -50, 0], -110, [20, 0, 40], -30, [10, 10], 16, [-18, 10], 30),
  },
  glyph: ['...##...', '.##..##.', '##.##.##', '#..##..#', '#..##..#', '##.##.##', '.##..##.', '...##...'],
};
