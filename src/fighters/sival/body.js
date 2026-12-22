import { abs, floor, hash, hypot } from '../../core/math.js';

export function build(g, B) {
  const w = '#e4f4f4',
    w2 = '#a9c8d2',
    d = '#24505e',
    d2 = '#183844',
    L = '#8ffff0',
    go = '#c8d8dc',
    ic = (x, y, z) => (hash(x, y, z) > 0.5 ? ['#bdfff4', 0.7] : ['#7fe6e0', 0.9]);
  g(
    'pel',
    B()
      .cb(8, -2, 3, 6, d)
      .cb(10, 1, 3, 8, w)
      .box(-2, -9, 3, 1, 2, 3, (x, y) => (y > -9 + abs(x + 0.5) ? (x == -1 || x == 0 ? w2 : d) : undefined))
      .box(-6, -5, -2, -6, 2, 1, w)
      .box(5, -5, -2, 5, 2, 1, w),
  );
  g(
    'tor',
    B()
      .cb(8, 0, 3, 6, d)
      .cb(10, 4, 8, 7, w)
      .cb(12, 8, 10, 7, w)
      .round(12, 8, 10, 7)
      .cb(6, 11, 12, 4, d2)
      .box(-1, 3, 3, 0, 8, 3, L, 2)
      .box(-3, 7, 3, 2, 7, 3, L, 1.6)
      .cb(8, 10, 12, 7, (x, y, z) => (z < 1 ? w2 : undefined))
      .cb(10, 0, 0, 6, go),
  );
  const h = B()
    .cb(8, 0, 8, 8, '#e9d9d2')
    .round(8, 0, 8, 8)
    .box(-3, 4, 3, -2, 4, 3, L, 6)
    .box(1, 4, 3, 2, 4, 3, L, 6)
    .box(-1, 1, 3, 0, 1, 3, '#9a5a66');
  for (let x = -5; x < 5; x++)
    for (let z = -5; z < 4; z++) {
      const q = hypot(x + 0.5, z + 0.8);
      if (q > 5.2) continue;
      const back = z < -1 || abs(x + 0.5) > 3.6;
      for (let y = back ? -3 - floor(hash(x, z) * 4) : 7; y <= 9; y++)
        if (q > 3.6 || y > 8)
          if (!(z > 1 && y < 7)) h.set(x, y, z, hash(x, y >> 1, z) > 0.5 ? '#f2ffff' : '#cfe6ec');
    }
  for (const [x, t] of [
    [-5, 4],
    [-3, 6],
    [-1, 9],
    [1, 6],
    [3, 4],
  ])
    for (let i = 0; i < t; i++)
      h.box(x, 10 + i, 2 - (i >> 2), x + (i < t - 3 ? 1 : 0), 10 + i, 3 - (i >> 2), (a, b, c) => ic(a, b, c));
  g('hd', h);
  const ua = B().cb(4, -8, 1, 4, d).cb(8, -2, 3, 8, w).round(8, -2, 3, 8);
  for (let i = 0; i < 7; i++) ua.box(-3 + (i >> 1), 3 + i, -1, -1, 3 + i, 0, ic);
  g('ua', ua);
  g(
    'fa',
    B()
      .cb(4, -7, 0, 4, d)
      .cb(6, -7, -2, 6, w)
      .round(6, -7, -2, 6)
      .cb(6, -4, -4, 6, L, 1.4)
      .cb(4, -10, -8, 4, d2),
  );
  g('th', B().cb(4, -9, 1, 4, d).cb(6, -7, -1, 6, w2).round(6, -7, -1, 6));
  g(
    'sh',
    B()
      .cb(4, -10, 0, 4, d2)
      .cb(6, -9, -1, 6, w)
      .round(6, -9, -1, 6)
      .box(-2, -10, -2, 1, -9, 5, w2)
      .box(-1, -6, 3, 0, -2, 3, L, 1.4),
  );
  g(
    'cl',
    B().box(-6, -6, 0, 5, 0, 0, (x, y) => (hash(x >> 1, y >> 1) > 0.8 ? '#8fc4cc' : '#cfeaec')),
  );
  const s = B().box(-1, -1, -7, 0, 0, 2, d).box(-1, -5, 3, 0, 4, 4, go).box(-1, -1, 3, 0, 0, 5, L, 4);
  for (let z = 5; z < 34; z++) {
    const k = z > 28 ? ((34 - z) / 2) | 0 : 3;
    s.box(-1, -k, z, 0, k - 1, z, (x, y) =>
      abs(y + 0.5) > k - 1.2 ? ['#c4fff8', 1.5] : y == 0 || y == -1 ? ['#59d8d8', 2] : '#a8dfe6',
    );
  }
  g('wpn', s);
}
