import { abs, floor, hash, max, min, noise } from '../../core/math.js';

export function build(g, B) {
  const r = '#2b2224',
    r2 = '#3d3032',
    r3 = '#4d3c3a',
    mg = '#ff5a14',
    hot = '#ffb040',
    bz = '#b0693a',
    cr = (x, y, z, o = 0) => {
      const n = noise(x * 0.55 + o + z * 0.4, y * 0.5 + z * 0.35 + o * 2);
      return abs(n - 0.5) < 0.055 ? [hash(x, y, z) > 0.6 ? hot : mg, 2.6] : hash(x, y, z) > 0.6 ? r2 : r;
    };
  g(
    'pel',
    B()
      .cb(12, -3, 3, 8, (x, y, z) => cr(x, y, z, 3))
      .cb(14, 2, 4, 10, bz)
      .cb(4, 1, 5, 12, hot, 1.4)
      .box(-3, -11, 4, 2, 1, 4, (x, y) =>
        y > -11 + abs(x + 0.5) ? (y < -7 ? '#d0912f' : '#7c2418') : undefined,
      ),
  );
  g(
    'tor',
    B()
      .cb(12, 0, 3, 8, (x, y, z) => cr(x, y, z))
      .cb(16, 4, 7, 10, (x, y, z) => cr(x, y, z))
      .cb(20, 8, 13, 11, (x, y, z) => cr(x, y, z))
      .round(20, 8, 13, 11)
      .round(16, 4, 7, 10)
      .cb(6, 7, 11, 13, (x, y, z) => (abs(x + 0.5) + abs(y - 9) < 3.2 ? [hot, 4.5] : bz))
      .cb(14, 14, 15, 8, r3)
      .box(-9, 14, -4, -6, 17, -1, r3)
      .box(5, 14, -4, 8, 17, -1, r3)
      .box(-8, 18, -3, -7, 18, -2, mg, 4)
      .box(6, 18, -3, 7, 18, -2, mg, 4),
  );
  const h = B()
    .cb(8, 0, 8, 8, r2)
    .round(8, 0, 8, 8)
    .box(-3, 4, 3, -1, 4, 4, hot, 7)
    .box(0, 4, 3, 2, 4, 4, hot, 7)
    .cb(8, 5, 6, 10, r3, 0, 0)
    .cb(6, 0, 2, 10, bz)
    .box(-2, 1, 4, 1, 1, 4, mg, 4);
  for (const q of [-1, 1]) {
    const X = (x) => (q < 0 ? -1 - x : x);
    for (let i = 0; i < 9; i++) {
      const x = 4 + min(i, 4),
        y = (6 + max(0, i - 2) * 1.2) | 0,
        z = 0 + (i > 5 ? 1 : 0);
      for (let a = 0; a < (i < 6 ? 2 : 1); a++)
        for (let b = 0; b < 2; b++) h.set(X(x), y + a, z + b, i > 6 ? hot : '#d8c0a0', i > 6 ? 2 : 0);
    }
  }
  for (let x = -1; x < 1; x++)
    for (let z = -5; z < 4; z++) h.box(x, 8, z, x, 9 + floor(hash(x, z) * 3), z, mg, 3);
  g('hd', h);
  g(
    'ua',
    B()
      .cb(6, -8, 1, 6, (x, y, z) => cr(x, y, z, 5))
      .cb(10, -1, 4, 10, (x, y, z) => (y == -1 ? bz : cr(x, y, z, 8)))
      .round(10, -1, 4, 10)
      .cb(2, 5, 6, 2, mg, 3),
  );
  g(
    'fa',
    B()
      .cb(6, -4, 0, 6, r2)
      .cb(10, -13, -3, 10, (x, y, z) => (y == -3 || y == -8 ? bz : cr(x, y, z, 9)))
      .round(10, -13, -3, 10)
      .cb(8, -14, -14, 8, r3)
      .box(-4, -12, 5, 3, -11, 5, hot, 3)
      .cb(6, -6, -5, 12, mg, 2.4),
  );
  g(
    'th',
    B()
      .cb(6, -8, 1, 6, (x, y, z) => cr(x, y, z, 2))
      .cb(8, -5, 1, 8, r2)
      .round(8, -5, 1, 8),
  );
  g(
    'sh',
    B()
      .cb(6, -8, 0, 6, r)
      .cb(8, -7, -2, 8, (x, y, z) => cr(x, y, z, 6))
      .round(8, -7, -2, 8)
      .box(-4, -8, -4, 3, -7, 6, r3)
      .box(-3, -7, 6, 2, -7, 6, mg, 2)
      .cb(8, -1, 0, 8, bz),
  );
  g(
    'cl',
    B().box(-4, -5, 0, 3, 0, 0, (x, y) => (x % 4 == 0 ? '#d0912f' : '#7c2418')),
  );
}
