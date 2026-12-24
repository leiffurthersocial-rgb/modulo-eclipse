import { abs, floor, hash, hypot } from '../../core/math.js';
import { rigged } from './birds.js';

const COAT = '#17151d';
const COAT2 = '#221e2a';
const SACK = '#8d734c';
const SACK2 = '#6f5838';
const STRAW = '#d9b254';
const STRAW2 = '#a87e30';
const WOOD = '#4a3626';
const LAMP = '#ffb42e';

const coat = (x, y, z) => (hash(x, y, z) > 0.74 ? COAT2 : COAT);
const sack = (x, y, z) => (hash(x, y, z) > 0.7 ? SACK2 : SACK);
const straw = (x, y, z) => (hash(x, y, z) > 0.5 ? STRAW : STRAW2);

/** Straw that sticks out in every direction round (x, z) at height y. */
const tuft = (v, y, r, n, seed, down = 1) => {
  for (let i = 0; i < n; i++) {
    const g = (i / n) * 6.283 + hash(i, seed),
      l = 2 + hash(i, seed, 2) * 3;
    for (let k = 0; k < l; k++)
      v.set(
        floor(Math.cos(g) * (r + k * 0.6)),
        y - floor(k * down),
        floor(Math.sin(g) * (r + k * 0.6)),
        straw(i, k, 0),
      );
  }
  return v;
};

export function hat(v, y0 = 0) {
  for (let x = -12; x < 12; x++)
    for (let z = -12; z < 12; z++) {
      const q = hypot(x + 0.5, z + 0.5);
      if (q > 11.4 || (q > 9.6 && hash(x, z) > 0.72)) continue;
      // the brim hangs at the sides and has a bite out of it
      if (x > 6 && z > 2 && hash(x >> 1, z >> 1) > 0.4) continue;
      const y = y0 - floor((abs(x + 0.5) / 11) ** 2 * 3);
      v.set(x, y, z, q > 10 ? STRAW2 : (x + z) % 3 ? '#4a3a22' : '#5c4828');
    }
  for (let i = 0; i < 13; i++) {
    const r = 5.6 - i * 0.42,
      // it has been slept on
      cx = i > 6 ? floor((i - 6) * 0.9) : 0,
      cz = i > 7 ? -floor((i - 7) * 0.6) : 0;
    for (let x = -6; x < 6; x++)
      for (let z = -6; z < 6; z++)
        if (hypot(x + 0.5, z + 0.5) < r)
          v.set(
            x + cx,
            y0 + 1 + i,
            z + cz,
            i == 1 || i == 2 ? '#7a2c1c' : (x + i) % 3 ? '#4a3a22' : '#5c4828',
          );
  }
  return v;
}

// Thirty years in a field. He has had time to think
export function build(g, B) {
  const p = B().cb(8, -3, 3, 6, coat).round(8, -3, 3, 6);
  p.cb(8, 1, 2, 7, '#7a5a34').box(-1, 0, 4, 0, 3, 4, STRAW);
  g('pel', p);

  const t = B().cb(8, 0, 4, 6, coat).cb(10, 4, 9, 6, coat).cb(14, 9, 12, 7, coat).round(14, 9, 12, 7);
  // the coat does not close, and there is nothing but straw underneath
  for (let y = 1; y < 12; y++) {
    const w = 1 + floor(y * 0.22);
    t.box(-w, y, 3, w - 1, y, 3, straw);
    if (hash(y) > 0.5) t.set(floor(hash(y, 2) * w * 2) - w, y, 4, STRAW);
  }
  // where a heart would be, a lantern somebody left on
  t.box(-2, 5, 3, 1, 9, 4, LAMP, 2.4).box(-1, 6, 4, 0, 8, 5, '#fff0c8', 4);
  t.box(-3, 4, 3, 2, 4, 4, WOOD).box(-3, 10, 3, 2, 10, 4, WOOD);
  // patches
  t.box(3, 1, 3, 4, 3, 3, '#5a2c22').box(-7, 9, 3, -6, 11, 3, '#2c4048');
  // the scarf
  t.cb(10, 12, 13, 8, '#7a2c1c')
    .round(10, 12, 13, 8)
    .box(3, 6, 4, 5, 12, 4, (x, y) => (y % 3 ? '#7a2c1c' : '#9a4428'));
  // two of them come along
  rigged(t, -8, 14, 0, 1);
  g('tor', t);

  const h = B();
  for (let x = -5; x < 5; x++)
    for (let y = -1; y < 9; y++)
      for (let z = -5; z < 5; z++) {
        const q = hypot((x + 0.5) / 4.8, (y - 4) / 5.2, (z + 0.5) / 4.7);
        if (q < 1) h.set(x, y, z, sack(x, y, z));
      }
  // tied round the neck
  h.cb(8, -2, -2, 8, WOOD).round(8, -2, -2, 8);
  tuft(h, -2, 3.2, 9, 3);
  const front = (x, y, c, e = 0) => {
    for (let z = 5; z > 0; z--)
      if (h.has(x, y, z)) {
        h.set(x, y, z, c, e);
        return;
      }
  };
  for (const [x, y] of [
    [-4, 5],
    [-3, 5],
    [-3, 4],
    [-2, 4],
    [1, 4],
    [2, 4],
    [2, 5],
    [3, 5],
  ])
    front(x, y, LAMP, 8);
  // a smile, sewn on by somebody who had seen one
  for (let x = -4; x < 4; x++) {
    const y = 0 + floor((x + 0.5) ** 2 / 9);
    front(x, y + 1, '#1a1210');
    if (x % 2) {
      front(x, y + 2, '#1a1210');
      front(x, y, '#1a1210');
    }
  }
  hat(h, 7);
  g('hd', h);

  g(
    'ua',
    B().cb(4, -8, 1, 4, coat).cb(6, -2, 2, 6, coat).round(6, -2, 2, 6).box(-3, -6, -1, -3, -4, 1, '#5a2c22'),
  );
  const f = B().cb(4, -5, 0, 4, coat).cb(6, -6, -3, 6, coat).round(6, -6, -3, 6);
  tuft(f, -6, 1.6, 9, 7).cb(2, -10, -6, 2, straw);
  for (const x of [-3, -1, 1]) f.box(x, -12, 0, x, -9, 0, WOOD);
  g('fa', f);
  g('th', B().cb(4, -10, 1, 5, '#2c2620').box(-2, -6, 2, 0, -4, 2, '#5a2c22'));
  const s = B().cb(4, -6, 0, 4, '#2c2620').cb(2, -10, -6, 2, WOOD);
  tuft(s, -6, 1.6, 9, 11).cb(4, -10, -9, 7, '#1c1614', 0, 1);
  g('sh', s);
  g(
    'cl',
    B().box(-4, -5, 0, 3, 0, 0, (x, y) => (hash(x >> 1, y) > 0.9 ? undefined : coat(x, y, 0))),
  );
  // feathers, all of them presents
  const feather = (x, y) => {
    const k = (x + 60 + (floor(-y / 3) % 2) * 2) % 4;
    return -y % 3 == 2
      ? k == 1
        ? [LAMP, 0.35]
        : k == 0 || k == 2
          ? '#2e2a3a'
          : undefined
      : k == 3
        ? '#0e0c12'
        : COAT;
  };
  g('cape', B().box(-8, -6, 0, 7, 0, 0, feather));
  g(
    'cape2',
    B().box(-8, -8, 0, 7, 0, 0, (x, y) =>
      abs(((x + 60) % 4) - 1.5) * 2 + hash(x >> 2) * 3 < 9 + y ? feather(x, y) : undefined,
    ),
  );

  // a hay fork
  const w = B().box(-1, -1, -20, 0, 0, 20, (x, y, z) => (hash(z, 3) > 0.7 ? '#5c4430' : WOOD));
  w.box(-6, -1, 20, 5, 0, 22, '#4a4e58');
  for (const x of [-6, -1, 4])
    for (let z = 22; z < 38 - abs(x + 1) * 0.4; z++)
      w.box(
        x,
        z > 33 ? 0 : -1 + (z > 30),
        z,
        x + 1 - (z > 34),
        0,
        z,
        z > 31 ? LAMP : '#9aa0ac',
        z > 31 ? 3 : 0.1,
      );
  w.box(-2, -2, 17, 1, 1, 18, '#7a2c1c');
  g('wpn', w);
}
