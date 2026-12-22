import { abs, hash, hypot } from '../../core/math.js';

// A duellist in a tailcoat, porcelain over brass, wearing half a clock
export function build(g, B) {
  const k = '#23222e',
    k2 = '#33313f',
    po = '#f2eee6',
    br = '#c8a05a',
    br2 = '#8a6a38',
    L = '#dfe4ff',
    gear = (b, X, Y, Z, r) => {
      for (let x = -r - 1; x <= r; x++)
        for (let y = -r - 1; y <= r; y++) {
          const q = hypot(x + 0.5, y + 0.5);
          if (q < r - 0.4 ? q > r - 2 || abs(x + 0.5) < 1 : q < r + 0.7 && (x + y) % 2 == 0)
            b.set(X + x, Y + y, Z, q < 1 ? L : br, q < 1 ? 3 : 0.35);
        }
      return b;
    };
  g('pel', B().cb(8, -2, 3, 6, k).cb(10, 2, 3, 7, br).round(10, 2, 3, 7));
  const t = B()
    .cb(8, 0, 4, 6, k)
    .cb(10, 4, 11, 7, (x, y, z) => (hash(x, y, z) > 0.8 ? k2 : k))
    .round(10, 4, 11, 7)
    .cb(4, 12, 12, 4, br2);
  // open waistcoat, works on show
  t.box(-3, 1, 3, 2, 10, 3, '#141018').box(-1, 10, 4, 0, 12, 4, po);
  gear(t, 0, 7, 3, 3);
  gear(t, -1, 2, 3, 2);
  for (let y = 1; y < 12; y++) t.set(-4, y, 4, po).set(3, y, 4, po);
  g('tor', t);
  const h = B().cb(8, 0, 9, 8, po).round(8, 0, 9, 8).cb(8, 0, 1, 6, br2, 0, -1);
  // half the mask is a dial
  h.box(-3, 4, 4, -2, 4, 4, '#14121c')
    .box(1, 4, 4, 2, 4, 4, L, 7)
    .set(2, 6, 4, br, 0.6)
    .set(0, 5, 4, br, 0.6)
    .set(3, 3, 4, br, 0.6)
    .box(-1, 1, 4, 0, 1, 4, '#a05a5a')
    .box(-3, 2, 4, -3, 3, 4, '#2a2838')
    // a crack, mended in gold
    .set(-2, 8, 4, br, 1.6)
    .set(-1, 7, 4, br, 1.6)
    .set(-1, 6, 4, br, 1.6)
    .set(-2, 5, 4, br, 1.6);
  h.cb(10, 9, 9, 10, k)
    .round(10, 9, 9, 10)
    .cb(8, 10, 15, 8, k)
    .round(8, 10, 15, 8)
    .cb(8, 11, 11, 8, br, 0.4)
    .round(8, 11, 11, 8);
  h.box(3, 10, -1, 4, 13, 1, br, 0.5);
  g('hd', h);
  g('ua', B().cb(4, -8, 1, 4, k).cb(6, -2, 2, 6, k2).round(6, -2, 2, 6).cb(6, 2, 2, 4, br, 0.3));
  g(
    'fa',
    B()
      .cb(4, -7, 0, 4, k)
      .cb(6, -7, -5, 6, po)
      .round(6, -7, -5, 6)
      .cb(6, -4, -4, 6, br, 0.3)
      .cb(4, -10, -8, 4, po),
  );
  g('th', B().cb(4, -10, 1, 4, k2).cb(6, -4, 0, 5, k));
  g(
    'sh',
    B()
      .cb(4, -10, 0, 4, k2)
      .cb(6, -1, 0, 6, br, 0.3)
      .cb(5 + 1, -9, -6, 6, '#15131c')
      .round(6, -9, -6, 6)
      .box(-2, -10, -2, 1, -9, 5, '#15131c')
      .box(-2, -8, 4, 1, -8, 4, br),
  );
  g(
    'cl',
    B().box(-2, -5, 0, 1, 0, 0, (x, y) => (x == -2 || x == 1 ? br2 : y % 4 == 0 ? k2 : k)),
  );
  // hour markers
  g('drum', B().box(-3, -1, -1, 2, 0, 0, L, 1.8).box(-4, -1, -1, -4, 0, 0, br, 0.6));
  // the minute hand
  const w = B().box(-1, -1, -8, 0, 0, 8, br2).box(-2, -1, -9, 1, 0, -8, br, 0.4);
  for (let z = 6; z < 40; z++) {
    const q = z < 12 ? 2 : z < 22 ? 1 : z < 28 ? 3 - abs(z - 25) * 0.7 : max0((40 - z) / 5);
    for (let x = -4; x < 4; x++) {
      const X = abs(x + 0.5);
      if (X > q + 0.6 || (z > 23 && z < 27 && X < 1)) continue;
      w.set(x, 0, z, X > q - 0.6 ? L : br, X > q - 0.6 ? 1.3 : 0.3).set(
        x,
        -1,
        z,
        X > q - 0.6 ? L : br,
        X > q - 0.6 ? 1.3 : 0.3,
      );
    }
  }
  g('wpn', w);
}

const max0 = (x) => (x > 0 ? x : 0);
