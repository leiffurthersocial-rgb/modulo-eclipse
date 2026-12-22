import { abs, hash, hypot, sin } from '../../core/math.js';

// A diver under a jellyfish bell, in oilskin and brass, with a three-pronged spear
export function build(g, B) {
  const n = '#1b2a5c',
    n2 = '#121c40',
    w = '#dfe8f2',
    co = '#ff8a70',
    go = '#c9a25a',
    sk = '#b98a78',
    L = '#6fb0ff',
    sc = (x, y, z) => ((x + (y >> 1)) % 3 == 0 ? '#2f4a96' : n);
  g('pel', B().cb(8, -2, 3, 6, n2).cb(10, 1, 3, 7, co).round(10, 1, 3, 7).box(-1, 1, 3, 0, 3, 4, L, 2));
  g(
    'tor',
    B()
      .cb(8, 0, 3, 6, sc)
      .cb(10, 4, 8, 6, sc)
      .cb(12, 8, 10, 6, n)
      .round(12, 8, 10, 6)
      .box(-1, 0, 3, 0, 9, 3, w)
      .cb(6, 11, 12, 4, sk)
      .cb(10, 9, 11, 8, (x, y, z) => (hypot(x + 0.5, z + 0.5) > 3.4 ? go : undefined))
      .box(-4, 5, 3, -3, 6, 3, L, 2.4)
      .box(2, 5, 3, 3, 6, 3, L, 2.4),
  );
  const h = B()
    .cb(8, 0, 8, 8, sk)
    .round(8, 0, 8, 8)
    .box(-3, 4, 3, -2, 4, 3, '#e4f2ff', 6)
    .box(1, 4, 3, 2, 4, 3, '#e4f2ff', 6)
    .box(-3, 3, 3, -2, 3, 3, co, 1)
    .box(1, 3, 3, 2, 3, 3, co, 1)
    .box(-1, 1, 3, 0, 1, 3, '#7a4a4a');
  // the bell: a dome with a frilled, glowing hem
  for (let y = 5; y < 15; y++) {
    const r = 8.4 * Math.cos(((y - 5) / 10.5) * 1.35);
    for (let x = -9; x < 9; x++)
      for (let z = -9; z < 9; z++) {
        const q = hypot(x + 0.5, z + 0.5);
        if (q > r || (q < r - 1.7 && y < 12)) continue;
        const a = Math.atan2(z + 0.5, x + 0.5);
        if (y == 5 && sin(a * 9) < 0) continue;
        if (z > 1 && y < 7 && abs(x + 0.5) < 5) continue;
        const rib = abs(sin(a * 4)) < 0.28;
        h.set(
          x,
          y,
          z,
          ...(y < 7
            ? [L, 1.7]
            : rib
              ? ['#a8d0ff', 1.1]
              : [hash(x, y, z) > 0.5 ? '#3f6ad0' : '#3058b8', 0.25]),
        );
      }
  }
  g('hd', h);
  g(
    'ua',
    B()
      .cb(4, -8, 1, 4, n)
      .cb(8, -2, 3, 8, (x, y, z) =>
        hypot(x + 0.5, y - 0.5, z + 0.5) < 4.6 ? ((x + z) % 2 ? co : '#ffb8a0') : undefined,
      )
      .cb(4, -4, -3, 5, L, 1.2),
  );
  g(
    'fa',
    B()
      .cb(4, -7, 0, 4, n)
      .cb(6, -7, -3, 6, n2)
      .round(6, -7, -3, 6)
      .cb(6, -4, -4, 6, go)
      .cb(4, -10, -8, 4, sk),
  );
  g('th', B().cb(4, -9, 1, 4, n).cb(6, -4, 0, 6, sc).round(6, -4, 0, 6));
  g(
    'sh',
    B()
      .cb(4, -9, 0, 4, n2)
      .cb(6, -4, -1, 6, n)
      .round(6, -4, -1, 6)
      .cb(6, -1, -1, 6, co)
      .box(-3, -9, -2, 2, -8, 6, n2)
      .box(-3, -9, 5, 2, -9, 6, L, 1.2),
  );
  g(
    'cl',
    B().box(-1, -5, 0, 0, 0, 0, (x, y) => (y % 3 == 0 ? [L, 2.2] : ['#4a78d8', 0.5])),
  );
  const s = B().box(-1, -1, -14, 0, 0, 22, (x, y, z) => (z % 5 == 0 ? go : n2));
  s.box(-4, -1, 21, 3, 0, 22, go).box(-1, -1, 23, 0, 0, 24, L, 3);
  for (const x of [-4, -1, 2])
    for (let z = 23; z < (x == -1 ? 35 : 31); z++) {
      const e = (x == -1 ? 35 : 31) - z;
      s.box(x, -1, z, x + (e < 3 ? 0 : 1), 0, z, e < 5 ? '#d8ecff' : '#8fb4f0', e < 5 ? 2 : 0.7);
      if (e == 5) s.set(x - 1, 0, z, w).set(x + 2, 0, z, w);
    }
  g('wpn', s);
}
