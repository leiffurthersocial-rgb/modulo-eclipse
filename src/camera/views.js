import { atan2, clamp, cos, exp, sin } from '../core/math.js';
import { left, right } from '../fight/bout.js';
import { settings } from '../core/settings.js';
import { midpoint, portrait } from './director.js';
import { direction } from '../fight/combat.js';
// Cameras that stay, for those who do not want one that cuts. Picked in the settings; 'auto' is the director.

let turn = 0;
let wrong = 0;

/** Over somebody's shoulder, at the other one. */
const behind = (f, o, p, l) => {
  const n = direction(f.pos, o.pos),
    k = portrait();
  l.copy(o.pos).lerp(f.pos, 0.35).y += 1.2;
  p.copy(f.pos).addScaledVector(n, -3.6 * k);
  p.x += n.z * 1.5;
  p.z -= n.x * 1.5;
  p.y += 2.1;
  return 48;
};

const VIEWS = {
  /** Always from the side, like an old fighting game. */
  side(p, l, dt, first) {
    const m = midpoint(left, right),
      n = direction(left.pos, right.pos),
      dd = left.pos.distanceTo(right.pos),
      r = clamp(5 + dd * 0.6, 6, 11) * portrait();
    // Of the two sides the nearer one, so that it does not swing round when they change places
    let g = atan2(-n.z, n.x);
    if (first) turn = g;
    if (cos(g - turn) < 0) {
      // They may pass each other, but nobody stays on the wrong side of their health bar
      wrong += dt;
      if (wrong < 1.2) g += Math.PI;
    } else wrong = 0;
    if (dd > 0.6) turn += atan2(sin(g - turn), cos(g - turn)) * (1 - exp(-(wrong ? 3 : 1.6) * dt));
    l.copy(m).y = 1.1 + m.y * 0.9;
    p.set(m.x + sin(turn) * r, 1.5 + m.y * 0.7, m.z + cos(turn) * r);
    return 40;
  },
  /** The whole arena, from one place. */
  wide(p, l) {
    const m = midpoint(left, right),
      k = portrait();
    l.set(m.x * 0.4, 1 + m.y * 0.4, m.z * 0.4);
    p.set(m.x * 0.15, 3.4, 11.6 * k);
    return 46;
  },
  top(p, l) {
    const m = midpoint(left, right),
      k = portrait();
    l.set(m.x, m.y * 0.5, m.z);
    p.set(m.x, 9.5 * k + m.y * 0.5, m.z + 5.5 * k);
    return 42;
  },
  left: (p, l) => behind(left, right, p, l),
  right: (p, l) => behind(right, left, p, l),
};

export const VIEW_NAMES = [
  ['auto', 'Director'],
  ['side', 'From the side'],
  ['wide', 'Whole arena'],
  ['top', 'From above'],
  ['left', 'Behind the left one'],
  ['right', 'Behind the right one'],
  ['free', 'Free, drag to turn'],
];

let last = null;

/**
 * Where a fixed camera wants to be: fills p and l and returns the lens, or null while the director has the picture.
 * `turned` in the result says that the picture has just changed hands.
 */
export function fixedView(p, l, dt) {
  const { classList } = document.body,
    film = settings.film && (classList.contains('cine') || classList.contains('intro')),
    v = left && right && !film ? VIEWS[settings.view] : null,
    turned = v !== last;
  last = v ?? null;
  return { fov: v ? v(p, l, dt, turned) : 0, turned };
}
