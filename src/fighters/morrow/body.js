import { abs, floor, hash, hypot, sin } from '../../core/math.js';

export function build(g, B) {
  const r = '#4a0c1a',
    r2 = '#30070f',
    k = '#17090f',
    go = '#c9a25a',
    sk = '#ecdcd6',
    L = '#ff2848';
  g('pel', B().cb(8, -2, 3, 6, k).cb(8, 2, 3, 7, go).box(-1, 1, 3, 0, 3, 3, L, 2.4));
  g(
    'tor',
    B()
      .cb(8, 0, 4, 6, r2)
      .cb(10, 4, 8, 6, r)
      .cb(12, 8, 10, 6, r)
      .round(12, 8, 10, 6)
      .box(-2, 1, 3, 1, 10, 3, (x, y) => (y > 8 ? sk : k))
      .cb(6, 11, 12, 4, sk)
      // a collar like two wings
      .box(-9, 10, -4, -3, 20, -3, (x, y) =>
        y < 13 - (x + 3) * 1.25 && y > 9 - (x + 3) * 0.8 ? (x + y < 5.5 ? r : r2) : undefined,
      )
      .box(2, 10, -4, 8, 20, -3, (x, y) =>
        y < 13 + (x - 2) * 1.25 && y > 9 + (x - 2) * 0.8 ? (y - x < 6.5 ? r : r2) : undefined,
      )
      .cb(10, 10, 14, 1, r2, 0, -4)
      // one drop, over the heart
      .box(-2, 3, 3, 1, 8, 4, (x, y) => (abs(x + 0.5) < [1, 2, 2, 2, 1, 1][y - 3] ? [L, 3] : undefined)),
  );
  const h = B()
    .cb(8, 0, 8, 8, sk)
    .round(8, 0, 8, 8)
    .box(-3, 4, 3, -2, 4, 3, L, 8)
    .box(1, 4, 3, 2, 4, 3, L, 8)
    .box(-3, 5, 3, -1, 5, 3, k)
    .box(0, 5, 3, 2, 5, 3, k)
    .box(-1, 1, 3, 0, 1, 3, r2);
  for (let x = -5; x < 5; x++)
    for (let z = -7; z < 4; z++) {
      const q = hypot(x + 0.5, (z + 1) * 0.85);
      if (q > 5) continue;
      const lo = z < -2 ? 0 - floor(hash(x, z) * 2) : abs(x + 0.5) > 3.8 && z < 2 ? -1 : 8;
      for (let y = lo; y <= 9 + (hash(x, z, 4) > 0.6 ? 1 : 0); y++)
        if (q > 3.7 || y > 7) h.set(x, y, z, hash(x, y >> 2, z) > 0.5 ? '#e6e0e6' : '#bdb4c0');
    }
  g('hd', h);
  g('ua', B().cb(4, -8, 1, 4, r).cb(6, -1, 2, 6, r2).round(6, -1, 2, 6).cb(6, -1, -1, 6, go));
  g(
    'fa',
    B()
      .cb(4, -7, 0, 4, r)
      .cb(6, -7, -5, 6, k)
      .round(6, -7, -5, 6)
      .cb(6, -5, -5, 6, go)
      .cb(4, -9, -8, 4, sk)
      .box(-2, -12, -1, -2, -10, -1, L, 2)
      .box(0, -12, -1, 0, -10, -1, L, 2)
      .box(-1, -12, 1, -1, -10, 1, L, 2)
      .box(1, -11, 1, 1, -10, 1, L, 2),
  );
  g('th', B().cb(4, -9, 1, 4, k));
  g(
    'sh',
    B()
      .cb(4, -10, 0, 4, k)
      .cb(6, -3, -1, 6, r2)
      .round(6, -3, -1, 6)
      .box(-2, -10, -2, 1, -9, 4, k)
      .cb(4, -3, -3, 5, go),
  );
  g(
    'cl',
    B().box(-3, -5, 0, 2, 0, 0, (x, y) => (x == -3 || x == 2 ? L : r), 0),
  );
  // one long tail of hair
  g(
    'tail',
    B().box(-2, -5, -1, 0, 0, 0, (x, y) => (hash(x, y >> 1) > 0.5 ? '#e6e0e6' : '#bdb4c0')),
  );
  const s = B().box(-1, -1, -5, 0, 0, 1, k).box(-2, -2, 1, 1, 1, 2, go);
  for (let z = 3; z < 36; z++) {
    const c = sin(z * 0.13) * 2.2,
      t = z < 30 ? 1.6 : 0.8;
    for (let y = -4; y < 4; y++)
      if (abs(y + 0.5 - c) < t + (z % 5 == 0 ? 0.9 : 0))
        s.set(z % 2 ? -1 : 0, y, z, z % 4 ? '#ff2040' : '#a00820', z % 4 ? 1.5 : 0.4).set(
          z % 2 ? 0 : -1,
          y,
          z,
          '#c80e2c',
          1,
        );
  }
  // it hooks over at the end, like something that takes in a harvest
  for (let i = 0; i < 13; i++) {
    const z = 35 - Math.round(i * i * 0.05);
    for (let k = 0; k < (i < 4 ? 3 : i < 9 ? 2 : 1); k++)
      s.box(-1, 3 - i, z - k, i < 10 ? 0 : -1, 3 - i, z - k, k ? '#a00820' : '#ff2040', k ? 0.5 : 1.6);
    // one step back is never a gap
    if (i > 8) s.set(-1, 3 - i, z + 1, '#ff2040', 1.6);
  }
  g('wpn', s);
}
