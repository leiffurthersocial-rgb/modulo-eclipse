import { abs, floor, hash, hypot } from '../../core/math.js';

export function build(g, B) {
  const b = '#17121f',
    b2 = '#241a33',
    v = '#a04cff',
    bn = '#efe6e0',
    m = '#3a2a52';
  g(
    'pel',
    B()
      .cb(8, -2, 3, 6, b2)
      .cb(8, 2, 2, 6, m)
      .box(-3, -9, 3, 2, 2, 3, (x, y) => (y > -9 + hash(x) * 4 ? b2 : undefined)),
  );
  g(
    'tor',
    B()
      .cb(8, 0, 4, 6, b)
      .cb(10, 4, 10, 6, b2)
      .cb(12, 8, 10, 6, b)
      .box(-1, 0, 3, 0, 3, 3, v, 1.4)
      .box(-4, 3, 3, 3, 9, 3, (x, y) => {
        const a = hypot(x + 0.5, y - 6),
          b = hypot(x - 0.9, y - 6.6);
        return a < 3.6 && b > 2.5 ? [v, 1.8] : undefined;
      })
      .cb(14, 10, 12, 8, (x, y, z) => (hash(x, y, z) > 0.12 && (abs(x + 0.5) > 3 || z < 1) ? m : undefined))
      .cb(6, 11, 12, 4, b),
  );
  const h = B();
  for (let x = -6; x < 6; x++)
    for (let y = -1; y < 13; y++)
      for (let z = -6; z < 6; z++) {
        const d = hypot((x + 0.5) * 1.02, (y - 5) * 0.85, (z + 0.8) * (z < 0 ? 0.9 : 1.08));
        const pt = y > 9 ? abs(x + 0.5) + (y - 9) * 1.4 < 5 : 1;
        if (d < 6 && pt && !(d < 5 && z > 1) && !(z > 2 && abs(x + 0.5) < 3.2 && y < 9))
          h.set(x, y, z, hash(x, y, z) > 0.8 ? m : b2);
      }
  h.cb(6, 0, 7, 5, '#08050c')
    .box(-3, 1, 3, 2, 7, 3, (x, y) => (y < 2 && abs(x + 0.5) > 2 ? undefined : bn))
    .box(-2, 4, 4, -1, 5, 4, v, 7)
    .box(1, 4, 4, 1, 5, 4, '#1a1024')
    .box(-3, 7, 4, -1, 7, 4, '#8d2f4c')
    .box(1, 1, 4, 1, 3, 4, '#8d2f4c')
    .box(-1, 11, -9, 0, 12, -5, b2);
  g('hd', h);
  g(
    'ua',
    B()
      .cb(4, -8, 1, 4, b)
      .cb(6, -3, 2, 6, (x, y, z) => (hash(x, z) * 4 > -y ? m : undefined)),
  );
  g(
    'fa',
    B()
      .cb(4, -8, 0, 4, b2)
      .cb(4, -5, -5, 4, v, 1.4)
      .cb(4, -10, -8, 4, bn)
      .cb(6, -3, 0, 6, (x, y, z) => (y > -3 + hash(x, z, 2) * 2 ? b : undefined)),
  );
  g('th', B().cb(4, -9, 1, 4, b));
  g('sh', B().cb(4, -9, 0, 4, b2).cb(4, -4, -4, 4, v, 1).box(-2, -9, -2, 1, -8, 4, m));
  const sc = B()
    .box(-1, -1, -18, 0, 0, 24, (x, y, z) => (z % 6 == 0 ? m : '#2a2030'))
    .box(-2, -2, 20, 1, 1, 24, m)
    .box(-1, -1, 22, 0, 0, 23, v, 4);
  for (let i = 0; i < 24; i++) {
    const a = i / 24,
      y = -2 - i,
      c = 23 - a * a * 13,
      t = 5.5 * (1 - a) + 0.6;
    for (let z = floor(c - t); z <= c; z++)
      for (let x = -1; x < 1; x++)
        sc.set(
          x,
          y,
          z,
          z < c - t + 1.4 ? '#c48aff' : z > c - 1 ? '#4a3a60' : '#2b2038',
          z < c - t + 1.4 ? 3.4 : 0,
        );
  }
  for (let i = 0; i < 5; i++) sc.box(-1, 1 + i, 21 + (i >> 1), 0, 1 + i, 23, m);
  g('wpn', sc);
  g(
    'cl',
    B().box(-7, -6, 0, 6, 0, 0, (x, y) => (hash(x >> 1, y, 1) > 0.93 ? undefined : x % 5 == 0 ? b : b2)),
  );
  g(
    'cl2',
    B().box(-8, -7, 0, 7, 0, 0, (x, y) =>
      y < -3 && hash(x >> 1) * 5 < -y - 3 ? undefined : y < -5 ? m : b2,
    ),
  );
}
