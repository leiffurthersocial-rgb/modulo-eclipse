import { Vector2 } from 'three';
import { LIGHT } from '../fx/elements.js';
import { color, max, min } from '../core/math.js';
import { settings } from '../core/settings.js';
import { uniforms } from './uniforms.js';

// Screen-space: refraction rings, flashes, impact frames, a cut through the picture
export const screen = {
  rings: [],
  trauma: 0,
  kick: 0,
  radial: 0,
  ca: 0,
  impact: 0,
  impactC: color('#fff'),
  way: 0,
  split: 0,
  // The picture itself: how badly it is cracked, where from, and whether it is the wrong way round
  shatter: 0,
  crack: new Vector2(0.5, 0.5),
  mirror: 0,
  white: 0,
  dof: 0,
  whiteC: color('#fff'),
  sat: 1,
};

export const warp = (p, s = 1, sp = 1.2) => {
  if (screen.rings.length > 3) screen.rings.shift();
  screen.rings.push({ p: p.clone(), t: 0, s, sp });
};

export const shake = (a) => {
  screen.trauma = min(1, screen.trauma + a * (settings.calm ? 0.3 : 1));
};

/** One drawn frame. `way`: what the lines do, 0 rays, 1 slashes, 2 rings, 3 cracks, 4 one cut across, 5 rain. */
export const impact = (t, c = '#ffffff', way = 0) => {
  if (!settings.calm) {
    screen.impact = t;
    screen.way = way;
    screen.impactC.set(c);
  }
};

export const flash = (c, a) => {
  uniforms.uFlC.value.setRGB(...LIGHT[c]).lerp(color('#fff'), 0.35);
  uniforms.uFl.value = max(uniforms.uFl.value, a * (settings.calm ? 0.25 : 1));
};

export const white = (a, c = '#ffffff') => {
  screen.white = max(screen.white, a * (settings.calm ? 0.3 : 1));
  screen.whiteC.set(c);
};
