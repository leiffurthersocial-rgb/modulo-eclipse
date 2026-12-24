import { abs, hash, hypot } from '../../core/math.js';

const IRON = '#23262e';
const IRON2 = '#31353f';
const STEEL = '#b8c0c8';
const EDGE = '#f0f5fa';
const CORD = '#8a1c24';
const INK = '#0d0e12';

// Lacquered plates, laced in rows
const lames = (x, y, z) =>
  (y + 60) % 3 == 0 ? ((x + z + 60) % 3 ? INK : CORD) : hash(x, y, z) > 0.8 ? IRON2 : IRON;

// Armour with nobody in it, walking because the iron remembers how
export function build(g, B) {
  g('pel', B().cb(10, -2, 3, 7, INK).cb(12, 1, 3, 8, CORD).round(12, 1, 3, 8).box(-3, -7, 5, 2, 1, 5, lames));
  const t = B()
    .cb(10, 0, 3, 7, lames)
    .cb(14, 4, 11, 9, (x, y, z) => (hash(x, y, z) > 0.8 ? IRON2 : IRON))
    .round(14, 4, 11, 9)
    .cb(8, 12, 12, 6, INK);
  // two poles and the pull between them
  for (let x = -5; x < 5; x++)
    for (let y = 0; y < 8; y++) {
      const q = hypot(x + 0.5, y - 4);
      if ((q > 2.6 && q < 4.4 && y <= 4) || (y > 4 && abs(x + 0.5) > 2.4 && abs(x + 0.5) < 4.4))
        t.set(x, y + 4, 5, EDGE, y > 5 ? 3.4 : 0.9);
    }
  g('tor', t);

  const h = B().cb(8, 0, 8, 8, INK);
  // the iron face
  h.box(-4, 0, 4, 3, 3, 4, IRON2)
    .box(-3, 1, 5, 2, 1, 5, '#e8e2d4')
    .box(-1, 2, 5, 0, 4, 5, IRON2)
    .box(-3, 5, 4, -2, 5, 4, EDGE, 7)
    .box(1, 5, 4, 2, 5, 4, EDGE, 7)
    .box(-4, 6, 4, -1, 6, 5, IRON)
    .box(0, 6, 4, 3, 6, 5, IRON);
  // bowl, brim, and a neck guard that spreads like a skirt
  for (let y = 7; y < 13; y++) {
    const r = 6.2 * Math.sqrt(1 - ((y - 7) / 6.6) ** 2);
    for (let x = -7; x < 7; x++)
      for (let z = -7; z < 7; z++)
        if (hypot(x + 0.5, z + 0.5) < r) h.set(x, y, z, (x + z + 40) % 4 == 0 ? IRON2 : IRON);
  }
  for (let y = 0; y < 8; y++) {
    const r = 6 + (7 - y) * 0.55;
    for (let x = -11; x < 11; x++)
      for (let z = -11; z < 5; z++) {
        const q = hypot(x + 0.5, z + 0.5);
        if (q < r && q > r - 1.5 && (z < 2 || abs(x + 0.5) > 5.4) && z < 4) h.set(x, y, z, lames(x, y, z));
      }
  }
  // the horns: a great open crescent
  for (let x = -12; x < 12; x++)
    for (let y = 8; y < 27; y++) {
      const X = abs(x + 0.5),
        o = hypot(X, (y - 18) * 0.92),
        i = hypot(X, (y - 20.5) * 0.96);
      if (o < 10.6 && i > 8.3 && y < 26) h.box(x, y, 5, x, y, 5, i < 9.2 ? EDGE : STEEL, i < 9.2 ? 2.2 : 0.1);
    }
  h.box(-2, 8, 5, 1, 11, 6, CORD);
  g('hd', h);

  // shoulder boards that hang like doors
  g(
    'ua',
    B()
      .cb(6, -8, 1, 6, INK)
      .cb(10, -7, 3, 9, (x, y, z) => (abs(x + 0.5) > 3 || y > 1 ? lames(x, y, z) : undefined))
      .cb(10, 3, 3, 9, STEEL),
  );
  g(
    'fa',
    B()
      .cb(6, -7, 0, 6, INK)
      .cb(8, -8, -2, 8, lames)
      .round(8, -8, -2, 8)
      .cb(6, -11, -8, 6, IRON2)
      .cb(8, -2, -2, 8, STEEL)
      .round(8, -2, -2, 8),
  );
  g(
    'th',
    B()
      .cb(6, -9, 1, 6, INK)
      .cb(9 + 1, -6, 1, 9, lames)
      .round(10, -6, 1, 9),
  );
  g(
    'sh',
    B()
      .cb(6, -9, 0, 6, INK)
      .cb(8, -8, -1, 8, (x, y, z) => (x == -1 || x == 0 ? IRON2 : lames(x, y, z)))
      .round(8, -8, -1, 8)
      .box(-4, -9, -3, 3, -8, 6, IRON2)
      .cb(8, 0, 1, 8, STEEL)
      .round(8, 0, 1, 8),
  );
  g(
    'cl',
    B().box(-5, -5, 0, 4, 0, 0, (x, y) => (y == -5 ? '#5c1016' : hash(x, y) > 0.85 ? '#6e1620' : CORD)),
  );

  // one of the wheel's swords lies along its spoke
  const d = B()
    .box(-9, 0, 0, -4, 0, 0, (x) => (x % 2 ? CORD : INK))
    .box(-3, -1, -1, -3, 1, 1, '#8a6a3c');
  for (let x = -2; x < 14; x++)
    d.box(x, x > 11 ? 0 : -1, 0, x, x > 12 ? 0 : 1, 0, (X, y) => (y < 0 ? EDGE : STEEL), 0.25);
  g('drum', d);

  // the big one
  const w = B()
    .box(-1, -1, -13, 0, 0, 5, (x, y, z) => ((z + 40) % 4 < 2 ? CORD : INK))
    .box(-4, -3, 6, 3, 2, 6, '#8a6a3c');
  for (let z = 7; z < 46; z++) {
    const c = Math.round((z - 7) ** 2 / 420),
      e = z > 42 ? 46 - z : 5;
    for (let k = 0; k < e; k++)
      w.box(-1, k + c - 3, z, 0, k + c - 3, z, k == 0 ? EDGE : k == 1 ? STEEL : IRON2, k == 0 ? 1.7 : 0.05);
  }
  g('wpn', w);
}
