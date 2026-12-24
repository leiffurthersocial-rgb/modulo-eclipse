import { abs, hash, hypot, noise } from '../../core/math.js';

export function build(g, B) {
  const m = '#3b3542',
    m2 = '#2b2632',
    b = '#15121a',
    go = '#e0a83c',
    L = '#ffc850',
    st = (x, y, z) => {
      const n = noise(x * 0.4 + z * 0.3 + 7, y * 0.4 + z * 0.2);
      return abs(n - 0.5) < 0.012 ? [go, 0.9] : hash(x, y, z) > 0.75 ? m2 : m;
    };
  const plain = (x, y, z) => (hash(x, y, z) > 0.75 ? m2 : m);
  g('pel', B().cb(8, -1, 2, 8, b).cb(10, -1, 0, 8, st).round(10, -1, 0, 8));
  const t = B();
  for (let x = -10; x < 10; x++)
    for (let y = 0; y < 14; y++)
      for (let z = -5; z < 5; z++) {
        const w = 5 + y * 0.45;
        if (abs(x + 0.5) > w) continue;
        const q = hypot(x + 0.5, y - 7.5);
        if (q < 5.6 && z > -1) {
          if (q < 4.4 && z < 3) t.set(x, y, z, z < 1 ? '#020103' : '#050308');
          else if (q >= 4.4 && z <= 4) t.set(x, y, z, L, 3.2);
          continue;
        }
        t.set(x, y, z, ...[].concat(st(x, y, z)));
      }
  t.round(18, 13, 13, 10);
  g('tor', t);
  const h = B();
  for (let x = -5; x < 5; x++)
    for (let y = 0; y < 11; y++)
      for (let z = -5; z < 5; z++) {
        const q = abs(x + 0.5) + abs(y - 5) + abs(z + 0.5);
        if (q < 7.6) {
          const s = abs(x + 0.5) < 4 && abs(y - 5) < 1 && z > 0;
          h.set(x, y, z, ...(s ? [L, 8] : y == 9 ? [L, 1.4] : [].concat(st(x, y, z))));
        }
      }
  g('hd', h);
  g('ua', B().cb(8, -3, 4, 8, st).round(8, -3, 4, 8).cb(2, -6, -4, 2, L, 2.4));
  g(
    'fa',
    B()
      .cb(10, -13, -2, 10, st)
      .round(10, -13, -2, 10)
      .cb(6, -14, -14, 6, b)
      .cb(10, -8, -8, 10, L, 1.6)
      .cb(2, -1, 0, 2, L, 2.4),
  );
  g('th', B().cb(6, -7, -1, 6, plain));
  g('sh', B().cb(6, -7, -2, 6, plain).round(6, -7, -2, 6).cb(4, -9, -8, 4, b));
  g('drum', B().cb(4, -2, 2, 4, plain).cb(4, 0, 0, 4, go, 1.2));
}
