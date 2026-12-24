import { sfx } from '../audio/sfx.js';
import { PI, floor, hash, max, rand, random, sin, vec3 } from '../core/math.js';
import { tween } from '../core/sim.js';
import { thing } from '../fight/projectiles.js';
import { PARTICLE, burst } from './particles.js';
import { Vox, voxMat } from '../render/voxels.js';
// Dice, thrown for real: nobody knows what comes up before it does.
const JADE = '#4dffa0';
const BLACK = '#0b0f0e';

// Which dots are lit on each side of a die, on a grid of 3 by 3
const DOTS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/** A die `n` cubes wide. Opposite sides add up to seven, like on any honest one. */
export function dieVox(v, n = 12, dark = BLACK, lit = JADE, e = 4) {
  const h = n / 2;
  for (let x = -h; x < h; x++)
    for (let y = -h; y < h; y++)
      for (let z = -h; z < h; z++) {
        const m = [x, y, z].filter((q) => q == -h || q == h - 1).length;
        if (!m || m == 3) continue;
        v.set(x, y, z, m == 2 ? '#24483a' : hash(x, y, z) > 0.85 ? '#141b19' : dark);
      }
  const s = Math.max(2, Math.round(n / 6)),
    at = [-h + s * 0.5 + 0.5, -s / 2, h - s * 1.5 - 0.5].map(Math.round);
  const side = (num, put) => {
    for (const i of DOTS[num])
      for (let p = 0; p < s; p++) for (let q = 0; q < s; q++) put(at[i % 3] + p, at[(i / 3) | 0] + q);
  };
  side(1, (p, q) => v.set(p, q, -h, lit, e));
  side(6, (p, q) => v.set(p, q, h - 1, lit, e));
  side(2, (p, q) => v.set(p, -h, q, lit, e));
  side(5, (p, q) => v.set(p, h - 1, q, lit, e));
  side(3, (p, q) => v.set(-h, p, q, lit, e));
  side(4, (p, q) => v.set(h - 1, p, q, lit, e));
  return v;
}

/** How a die has to be turned for `n` to look forwards. */
export const SHOWS = {
  6: [0, 0, 0],
  1: [0, Math.PI, 0],
  5: [Math.PI / 2, 0, 0],
  2: [-Math.PI / 2, 0, 0],
  3: [0, Math.PI / 2, 0],
  4: [0, -Math.PI / 2, 0],
};

/** The same, for `n` to look up. */
const TOP = {
  6: [-Math.PI / 2, 0, 0],
  1: [Math.PI / 2, 0, 0],
  5: [0, 0, 0],
  2: [Math.PI, 0, 0],
  3: [0, 0, -Math.PI / 2],
  4: [0, 0, Math.PI / 2],
};

const geos = {};
const mats = {};

/** A die that belongs to nobody yet. `s` is how large it is, 1 being about knee high. */
export function die(s = 1) {
  geos.die ??= dieVox(new Vox(), 14).geo(0.05);
  mats.die ??= voxMat(0.05, { rough: 0.4, rim: '#1f7a4c' });
  const o = thing(geos.die, mats.die);
  o.scale.setScalar(s);
  o.high = 0.35 * s;
  return o;
}

export const throwOf = () => 1 + floor(random() * 6);

/** Throws `o` from `a` to `b`: it bounces, slows down, and one side is on top when it stops. Returns which. */
export function* rollDie(o, a, b, { time = 0.6, high = 1.4, hops = 3, n = throwOf() } = {}) {
  const [x, y, z] = TOP[n],
    w = vec3(rand(9, 14), rand(5, 9), rand(6, 11));
  let last = 0;
  yield* tween(time, (t) => {
    const u = 1 - (1 - t) ** 1.6,
      k = u * hops,
      f = k % 1;
    o.position.lerpVectors(a, b, u);
    o.position.y = o.high + a.y * max(0, 1 - k) + sin(f * PI) * high * 0.45 ** floor(k);
    o.rotation.set(x + w.x * (1 - u), y + w.y * (1 - u), z + w.z * (1 - u));
    if (floor(k) > last) {
      last = floor(k);
      sfx.tick(0.8);
      sfx.thud(0.2 * o.scale.x);
      burst(o.position.clone().setY(0.1), 5, PARTICLE.dust, 2, { size: 0.14, life: 0.5 });
    }
  });
  o.position.y = o.high;
  return n;
}
