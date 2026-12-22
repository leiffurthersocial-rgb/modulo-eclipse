import { abs, floor, hash, hypot } from '../../core/math.js';

export function build(g, B) {
  const w = '#efe9e2',
    w2 = '#cfc6c8',
    n = '#2b3156',
    n2 = '#1d2142',
    sk = '#f0c09a',
    go = '#e0aa46',
    L = '#7fdcff';
  g(
    'pel',
    B().cb(8, -2, 3, 6, n).cb(8, 2, 3, 6, go).box(-1, -6, 2, 0, 2, 3, w).box(-1, -6, 3, 0, -5, 3, L, 2),
  );
  g(
    'tor',
    B()
      .cb(8, 0, 3, 6, (x, y, z) => (abs(x + 0.5) < 1 && z > 1 ? n : w))
      .cb(10, 4, 8, 6, (x, y, z) => (abs(x + 0.5) < (y - 2) * 0.4 && z > 1 ? (y > 6 ? sk : n) : w))
      .cb(12, 8, 10, 6, w)
      .round(12, 8, 10, 6)
      .cb(6, 11, 12, 4, sk)
      .cb(8, 10, 11, 6, (x, y, z) => (z < 2 ? w2 : undefined))
      .box(-5, 5, 2, -5, 9, 2, L, 2.4)
      .box(4, 5, 2, 4, 9, 2, L, 2.4)
      .cb(10, 0, 0, 6, go),
  );
  const h = B()
    .cb(8, 0, 8, 8, sk)
    .round(8, 0, 8, 8)
    .box(-3, 4, 3, -2, 4, 3, '#d8f6ff', 5)
    .box(1, 4, 3, 2, 4, 3, '#d8f6ff', 5)
    .box(-3, 5, 3, -2, 5, 3, n2)
    .box(1, 5, 3, 2, 5, 3, n2)
    .box(-1, 1, 3, 0, 1, 3, '#b5705a');
  for (let x = -5; x < 5; x++)
    for (let z = -6; z < 4; z++) {
      const d = hypot(x + 0.5, (z + 1) * 0.9),
        t = hash(x, z);
      if (d > 5.4) continue;
      const base = d > 3.6 ? (z > 1 ? 6 : 3) : 8,
        top = 8 + floor((5.5 - d) * 0.8 + t * 4.5);
      for (let y = base; y <= top; y++)
        h.set(
          x,
          y,
          z,
          y > top - 2 && t > 0.35 ? L : t > 0.5 ? '#fdf6d8' : '#f3dc9a',
          y > top - 2 && t > 0.35 ? 1.5 : 0,
        );
    }
  for (let i = 0; i < 5; i++) h.box(-1 - (i % 2), 5 + i, -6 - i, 1 - (i % 2), 6 + i, -5 - i, '#f3dc9a');
  h.box(-5, 6, -4, 4, 6, 4, (x, y, z) => (z == 4 || abs(x + 0.5) > 4 ? n : undefined));
  g('hd', h);
  const ua = B()
    .cb(4, -8, 1, 4, w)
    .cb(6, -1, 2, 6, (x, y, z) => (y == -1 ? L : n), 0);
  ua.cb(6, -1, -1, 6, L, 1.6);
  g('ua', ua);
  g(
    'fa',
    B()
      .cb(4, -7, 0, 4, n)
      .cb(6, -6, -2, 6, (x, y, z) => ((x + y + z) % 4 == 0 ? L : go))
      .round(6, -6, -2, 6)
      .cb(4, -10, -7, 4, sk)
      .cb(6, -4, -4, 6, L, 2),
  );
  g('th', B().cb(4, -9, 1, 4, n).cb(6, -7, 0, 6, n2).round(6, -7, 0, 6));
  g(
    'sh',
    B()
      .cb(4, -9, 0, 4, w)
      .cb(6, -3, -2, 6, go)
      .box(-2, -9, -2, 1, -8, 4, n2)
      .box(-2, -9, -2, 1, -9, 4, L, 1.4)
      .cb(4, -1, 1, 5, n),
  );
  g(
    'drum',
    B().cb(6, -1, 1, 6, (x, y, z) =>
      hypot(x + 0.5, z + 0.5) > 3.1
        ? undefined
        : y == 0
          ? '#9c3a2a'
          : hypot(x + 0.5, z + 0.5) < 1.6
            ? ['#a8e8ff', 2.6]
            : go,
    ),
  );
  g('cl', B().box(-2, -5, 0, 1, 0, 0, '#c43c34'));
}
