import { abs, hash, hypot } from '../../core/math.js';

const DEEP = '#565f54';
const ROCK = '#7f8a7a';
const PALE = '#a5ae9c';
const MOSS = '#5f9238';
const JADE = '#8cff58';

// Layers of slate, lighter where they broke
const stone = (x, y, z) => {
  const h = hash(x, y, z);
  return (y + (x >> 2) + 60) % 5 == 0 ? DEEP : h > 0.86 ? PALE : ROCK;
};
// Moss grows on whatever looks up
const mossy = (top) => (x, y, z) => (y >= top - (hash(x, z) > 0.6 ? 1 : 0) ? MOSS : stone(x, y, z));

// A grave with somebody home: two uprights, a capstone, and eyes in the doorway
export function build(g, B) {
  g(
    'pel',
    B().cb(12, -3, 3, 9, stone).round(12, -3, 3, 9).cb(14, 1, 3, 10, '#4a3a2a').box(-2, 0, 5, 1, 4, 6, PALE),
  );
  const t = B()
    .cb(14, 0, 4, 9, stone)
    .cb(20, 4, 9, 12, stone)
    .round(20, 4, 9, 12)
    .cb(24, 8, 14, 14, mossy(14))
    .round(24, 8, 14, 14);
  // rings pecked into the chest, older than the rest of him
  for (let x = -5; x < 5; x++)
    for (let y = 2; y < 12; y++) {
      const q = hypot(x + 0.5, y - 6.5);
      if (q < 1.3 || (q > 2.4 && q < 3.5) || (abs(x + 0.5) < 1 && y < 4)) t.box(x, y, 6, x, y, 7, JADE, 2.4);
    }
  // two standing stones he has never put down
  for (const [x0, x1, y1] of [
    [-11, -5, 25],
    [5, 10, 19],
  ]) {
    for (let y = 2; y <= y1; y++) {
      const k = y > y1 - 3 ? y - (y1 - 3) : 0;
      t.box(x0 + k, y, -12, x1 - (k >> 1), y, -8, mossy(y1));
    }
    const m = (x0 + x1) >> 1;
    for (let y = 15; y < y1 - 3; y += 3) t.box(m - 1, y, -13, m + 1, y, -13, JADE, 1.6);
  }
  g('tor', t);

  const h = B();
  h.box(-7, -1, -4, -4, 7, 3, stone).box(3, -1, -4, 6, 7, 3, stone).box(-4, -1, -4, 3, 7, -3, '#070908');
  h.box(-4, -2, -4, 3, -1, 3, DEEP);
  h.box(-3, 3, 0, -2, 4, 0, JADE, 7).box(1, 3, 0, 2, 4, 0, JADE, 7);
  h.box(-10, 8, -6, 9, 10, 6, mossy(10)).round(20, 8, 10, 13);
  h.box(-8, 11, -4, 5, 11, 4, (x, y, z) => (hash(x, z) > 0.35 ? MOSS : stone(x, y, z)));
  g('hd', h);

  g(
    'ua',
    B()
      .cb(7 + 1, -8, 1, 7, stone)
      .cb(12, -2, 4, 12, mossy(4))
      .round(12, -2, 4, 12),
  );
  // boulders for hands
  const f = B()
    .cb(8, -4, 0, 8, stone)
    .cb(14, -15, -3, 14, stone)
    .round(14, -15, -3, 14)
    .cb(12, -16, -16, 12, DEEP);
  for (let y = -13; y < -4; y++) {
    if (y % 4 == 0) f.box(-3, y, 7, 2, y, 7, JADE, 1.5);
  }
  g('fa', f);
  g('th', B().cb(8, -7, 1, 8, stone).round(8, -7, 1, 8));
  g('sh', B().cb(8, -7, 0, 8, stone).cb(10, -7, -4, 11, mossy(-4)).round(10, -7, -4, 11));
  g(
    'cl',
    B().box(-3, -5, 0, 2, 0, 0, (x, y) => (hash(x, y) > 0.6 ? MOSS : '#4a3a2a')),
  );
}
