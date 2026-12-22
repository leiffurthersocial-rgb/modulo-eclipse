import { PI, abs, atan2, cos, hash, hypot, sin } from '../../core/math.js';

// A marionette nobody holds any more, carved from one branch, with the rest of the tree still in it
export function build(g, B) {
  const wd = (x, y, z) =>
      (y + ((x * 3) >> 2) + z) % 5 == 0 ? '#8a5a38' : hash(x, y, z) > 0.55 ? '#c08a58' : '#b07a4a',
    dk = '#4a2c22',
    cr = '#f8e6d8',
    pk = '#ff8fd0',
    hot = '#ff4fae',
    gr = '#5a9a4a',
    gl = '#ffe27a',
    ball = (b, r, y0, c) => {
      for (let x = -3; x < 3; x++)
        for (let y = -3; y < 3; y++)
          for (let z = -3; z < 3; z++) if (hypot(x + 0.5, y + 0.5, z + 0.5) < r) b.set(x, y + y0, z, c);
      return b;
    },
    bloom = (b, X, Y, Z, r = 2.6) => {
      for (let x = -3; x <= 3; x++)
        for (let y = -3; y <= 3; y++) {
          const q = hypot(x, y);
          if (q < 0.8) b.set(X + x, Y + y, Z + 1, gl, 2.6);
          else if (q < r * (0.72 + 0.28 * cos(atan2(y, x) * 5)))
            b.set(X + x, Y + y, Z, q < 1.8 ? hot : pk, 0.5);
        }
    };
  g('pel', ball(B(), 3.4, 0, dk).cb(8, 0, 3, 6, wd).round(8, 0, 3, 6).cb(10, 2, 3, 8, gr).round(10, 2, 3, 8));
  const t = B()
    .cb(6, 0, 3, 5, dk)
    .cb(8, 4, 5, 6, wd)
    .cb(10, 6, 11, 7, wd)
    .round(10, 6, 11, 7)
    .cb(4, 12, 12, 4, dk);
  // a hollow where a heart might be, with something growing in it
  t.box(-2, 6, 3, 1, 9, 3, '#2a1612').box(-1, 7, 2, 0, 8, 2, '#9aff7a', 4);
  for (let y = 0; y < 12; y++)
    t.set(((sin(y * 0.8) * 4) | 0) - 1, y, 3, gr).set(((cos(y * 0.7) * 4) | 0) - 1, y, -4, gr);
  bloom(t, 3, 10, 3);
  g('tor', t);
  const h = B()
    .cb(8, 0, 8, 8, cr)
    .round(8, 0, 8, 8)
    .cb(6, 9, 9, 6, wd)
    // a painted face with a hinged jaw
    .box(-3, 4, 3, -2, 5, 3, '#1c1016')
    .box(1, 4, 3, 2, 5, 3, '#1c1016')
    .set(-3, 5, 3, pk, 5)
    .set(2, 5, 3, pk, 5)
    .box(-3, 3, 3, -3, 3, 3, hot, 0.7)
    .box(2, 3, 3, 2, 3, 3, hot, 0.7)
    .box(-1, 1, 3, 0, 1, 3, '#c03a5a')
    .box(-2, 0, 3, -2, 2, 3, dk)
    .box(1, 0, 3, 1, 2, 3, dk);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2,
      x = Math.round(cos(a) * 5),
      z = Math.round(sin(a) * 5),
      big = i % 3 == 1;
    for (let y = 0; y < (big ? 4 : 3); y++)
      for (let w = -1; w <= 1; w++) {
        const X = x + Math.round(-sin(a) * w) + (y > 1 ? Math.sign(x) : 0),
          Z = z + Math.round(cos(a) * w) + (y > 1 ? Math.sign(z) : 0);
        if (y == 3 && w) continue;
        h.set(X, 7 + y, Z, y == 0 ? gr : big ? hot : pk, y ? 0.6 : 0);
      }
  }
  // two twigs like antlers
  for (const s of [-1, 1])
    for (let y = 0; y < 7; y++) {
      h.set(s * (2 + (y >> 1)) - (s < 0 ? 1 : 0), 10 + y, 0, dk);
      if (y == 4 || y == 6)
        h.box(s * (4 + (y >> 1)) - 1, 10 + y, -1, s * (4 + (y >> 1)), 11 + y, 0, y == 6 ? hot : pk, 1);
    }
  g('hd', h);
  g('ua', ball(B(), 2.9, 0, dk).cb(4, -7, -2, 4, wd).round(4, -7, -2, 4));
  const f = ball(B(), 2.6, 0, dk)
    .cb(4, -5, -2, 4, wd)
    .cb(6, -11, -6, 6, wd)
    .round(6, -11, -6, 6)
    .cb(6, -6, -6, 6, gr);
  // knuckles that grew thorns
  for (const x of [-3, -1, 1]) f.box(x, -9, 3, x, -8, 4, cr).set(x + 1, -9, 3, hot, 1.4);
  g('fa', f);
  g('th', ball(B(), 2.9, 0, dk).cb(4, -8, -2, 4, wd).cb(6, -6, -3, 6, wd).round(6, -6, -3, 6));
  g(
    'sh',
    ball(B(), 2.6, 0, dk)
      .cb(4, -8, -2, 4, wd)
      .cb(4, -5, -5, 6, gr)
      .box(-2, -10, -2, 1, -9, 5, dk)
      .box(-1, -8, 4, 0, -8, 5, hot, 0.8),
  );
  g(
    'cl',
    B().box(-2, -5, 0, 1, 0, 0, (x, y) =>
      abs(x + 0.5) > 1 && y % 3 == 0 ? undefined : y < -3 ? [hot, 0.6] : [pk, 0.3],
    ),
  );
}
