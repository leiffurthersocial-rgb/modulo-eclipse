import { abs, atan2, cos, floor, hash, hypot, sin } from '../../core/math.js';

export function build(g, B) {
  const j = '#2f6b4a',
    j2 = '#1f4a38',
    cr = '#f0e6c8',
    st = '#d9b566',
    st2 = '#b98f45',
    sk = '#c98d63',
    L = '#c8ff6a',
    rd = '#c4493a';
  g(
    'pel',
    B()
      .cb(8, -2, 3, 6, j2)
      .cb(8, 1, 3, 7, rd)
      .box(-4, -7, 3, 3, 1, 3, (x, y) => (y > -7 + hash(x) * 2 ? cr : undefined))
      .box(-4, -7, -3, 3, 1, -3, (x, y) => (y > -7 + hash(x, 3) * 2 ? cr : undefined)),
  );
  g(
    'tor',
    B()
      .cb(8, 0, 3, 6, j)
      .cb(10, 4, 10, 6, j)
      .round(10, 4, 10, 6)
      .cb(6, 11, 12, 4, sk)
      .cb(10, 3, 10, 6, (x, y, z) => (z > 1 && abs(x + 0.5 - (y - 6) * 0.5) < 1.1 ? cr : undefined))
      .box(-5, 3, -3, 4, 4, 2, (x, y, z) => (y == 3 ? cr : undefined)),
  );
  const h = B()
    .cb(8, 0, 8, 8, sk)
    .round(8, 0, 8, 8)
    .box(-3, 4, 3, -2, 4, 3, L, 6)
    .box(1, 4, 3, 2, 4, 3, L, 6)
    .cb(8, 0, 2, 8, (x, y, z) => (z > 0 ? rd : undefined));
  for (let y = 0; y < 7; y++) {
    const r = 11.5 - y * 1.65;
    for (let x = -12; x < 12; x++)
      for (let z = -12; z < 12; z++) {
        const q = hypot(x + 0.5, z + 0.5);
        if (q < r && (q > r - 2.6 || y > 5))
          h.set(
            x,
            7 + y,
            z,
            y == 2 && q > r - 1.2 ? j : (floor(atan2(z + 0.5, x + 0.5) * 7) + y) % 3 ? st : st2,
          );
      }
  }
  h.box(-1, 14, -1, 0, 15, 0, rd);
  g('hd', h);
  g('ua', B().cb(4, -8, 1, 4, j).cb(6, -8, -2, 6, j2).round(6, -8, -2, 6));
  g(
    'fa',
    B()
      .cb(4, -10, 0, 4, sk)
      .cb(6, -3, 0, 6, j)
      .cb(8, -6, -3, 8, (x, y, z) => (y == -6 ? cr : j))
      .round(8, -6, -3, 8)
      .cb(4, -8, -7, 4, L, 0.9),
  );
  g('th', B().cb(4, -9, 1, 4, cr).cb(6, -9, -1, 6, cr).round(6, -9, -1, 6));
  g(
    'sh',
    B()
      .cb(4, -9, 0, 4, sk)
      .cb(6, -4, 0, 6, cr)
      .round(6, -4, 0, 6)
      .cb(4, -6, -5, 4, rd)
      .box(-2, -9, -2, 1, -9, 4, st2),
  );
  g('cl', B().box(-1, -5, 0, 1, 0, 0, L, 0.5));
  const f = B();
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 2.1;
    for (let r = 2; r < 14; r++) {
      const y = -1 - cos(a) * r,
        z = sin(a) * r;
      f.set(0, floor(y), floor(z), r > 11 ? L : i % 2 ? cr : j, r > 11 ? 2.4 : 0);
      if (r > 6) f.set(0, floor(y), floor(z) + 1, r > 11 ? L : cr, r > 11 ? 2.4 : 0);
    }
  }
  f.box(-1, -2, -1, 0, 1, 0, rd);
  g('wpn', f);
}
