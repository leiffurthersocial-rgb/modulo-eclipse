import { cos, floor, hash, rand, sin, vec3 } from '../../core/math.js';
import { sim } from '../../core/sim.js';
import { crowGeo } from '../../fight/projectiles.js';
import { many } from '../../fx/many.js';
import { voxMat } from '../../render/voxels.js';
// The crows. They come when he calls, and some of them when he does not.
export const FLOCK = 190;
export const crows = many(crowGeo, voxMat(0.05, { rough: 0.6, rim: '#5a4a80' }), FLOCK, false);
/** Each has a wing beat and a place in the crowd of its own. */
const own = [...Array(FLOCK)].map((_, i) => ({
  f: hash(i) * 6.28,
  r: hash(i, 2),
  g: hash(i, 3) * 6.28,
  y: hash(i, 4),
}));
const was = [...Array(FLOCK)].map(() => vec3());
const next = vec3();

/** Bird i flies to p: it looks where it is going, and its wings beat. */
export function fly(i, p, s = 1) {
  const w = was[i],
    far = w.distanceToSquared(p);
  next.copy(p).multiplyScalar(2).sub(w);
  if (far < 1e-6) next.set(p.x, p.y, p.z + 1);
  crows.aim(i, p, next, s);
  // the beat of the wings: a V that opens and closes
  const e = crows.instanceMatrix.array,
    k = 0.75 + 0.75 * sin(sim.time * 19 + own[i].f);
  for (let j = 4; j < 7; j++) e[i * 16 + j] *= k;
  w.copy(p);
}

/** Bird i sits at p and looks along g. */
export function sit(i, p, g, s = 1) {
  crows.put(i, p, 0.1 * sin(sim.time * 2 + own[i].f), g, 0, s * 0.45, s, s);
  was[i].copy(p);
}
export const land = (i, p) => was[i].copy(p);
export const mate = (i) => own[i];

/** A cloud of n birds round c, turning. */
export function wheel(n, c, r, y, t, s = 1, from = 0) {
  for (let i = from; i < from + n; i++) {
    const o = own[i],
      g = o.g + t * (1.6 + o.r),
      R = r * (0.55 + o.r * 0.7);
    next2.set(c.x + cos(g) * R, c.y + y * (0.4 + o.y * 0.9) + sin(t * 3 + o.f) * 0.3, c.z + sin(g) * R);
    fly(i, next2, s);
  }
  crows.count = Math.max(crows.count, from + n);
}
const next2 = vec3();

/** One that is part of the coat: it sits on the shoulder. */
export function rigged(v, x, y, z, s) {
  const B = '#1b1922';
  v.box(x - 1, y, z - 3, x + 1, y + 2, z + 2, B)
    .box(x - 1, y + 3, z + 1, x + 1, y + 5, z + 3, B)
    .box(x, y + 3, z + 4, x, y + 3, z + 5, '#ffb42e', 0.8)
    .box(x - 1, y + 1, z - 6, x + 1, y + 1, z - 4, '#2c2838');
  v.set(x - 1, y + 4, z + 3, '#ffb42e', 6).set(x + 1, y + 4, z + 3, '#ffb42e', 6);
  return s && floor(rand()) ? null : v;
}
