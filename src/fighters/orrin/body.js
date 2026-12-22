import { PI, abs, atan2, hash, hypot } from '../../core/math.js';

const NIGHT = '#161c40';
const NIGHT2 = '#1e2650';
const GOLD = '#b8893c';
const GOLD2 = '#6e4e26';
const IVORY = '#f4ecdc';
const MOON = '#c6d2ff';
const SAND = MOON;

// Midnight cloth with a few stars sewn in
const cloth = (x, y, z) => {
  const n = hash(x, y, z);
  return n > 0.975 ? [MOON, 1.6] : n > 0.7 ? NIGHT2 : NIGHT;
};

const disc = (v, y0, y1, r, c, e = 0) => {
  for (let x = -9; x < 9; x++)
    for (let z = -9; z < 9; z++) {
      if (hypot(x + 0.5, z + 0.5) >= r) continue;
      v.box(x, y0, z, x, y1, z, c, e);
    }
  return v;
};

const ring = (v, r0, r1, z, c) => {
  for (let x = -20; x < 20; x++)
    for (let y = -20; y < 20; y++) {
      const q = hypot(x + 0.5, y + 0.5);
      if (q < r0 || q > r1) continue;
      const o = c(q, atan2(x + 0.5, y + 0.5) / (PI * 2) + 0.5, x, y);
      if (o) Array.isArray(o) ? v.set(x, y, z, o[0], o[1]) : v.set(x, y, z, o);
    }
  return v;
};

// An astronomical clock that learned to fence: an hourglass for a waist, the heavens on its back
export function build(g, B) {
  // the lower bulb, and the skirt of the coat
  const p = disc(B(), 3, 3, 5.2, GOLD);
  disc(p, 1, 2, 4.4, cloth);
  disc(p, -3, 0, 5.4, cloth);
  g('pel', p);

  // glass: wide, a neck no thicker than a finger, wide again
  const t = B(),
    R = [4.3, 3.6, 2.6, 1.5, 1.5, 2.6, 3.8];
  for (let y = 0; y < 7; y++) disc(t, y, y, R[y], SAND, y == 3 || y == 4 ? 3 : 0.55);
  for (const x of [-6, 5]) t.box(x, 0, -1, x, 7, 0, GOLD);
  disc(t, 7, 7, 6.2, GOLD);
  // the chest, square shoulders tapering to the glass
  t.cb(12, 8, 12, 7, cloth).round(12, 8, 12, 7);
  t.cb(10, 13, 13, 6, NIGHT2).round(10, 13, 13, 6);
  // a collar that stands up behind the head
  for (let x = -7; x < 7; x++)
    for (let y = 13; y < 20; y++) {
      const X = abs(x + 0.5);
      if (X > 3.4 + (y - 13) * 0.55 || y > 19 - (X < 3 ? 2 : 0)) continue;
      t.set(x, y, X > 5 ? -3 : -5, X > 2.7 + (y - 13) * 0.55 ? GOLD2 : NIGHT);
    }
  g('tor', t);

  // a mask with no mouth: day on one side, night on the other
  const h = B();
  for (let x = -4; x < 4; x++)
    for (let y = 0; y < 11; y++)
      for (let z = -4; z < 4; z++) {
        const X = (x + 0.5) / 4.1,
          Y = (y - 5.6) / (y > 5 ? 5.7 : 6.8),
          Z = (z + 0.5) / 4.2;
        if (X * X + Y * Y + Z * Z > 1.12) continue;
        const night = x >= 0;
        h.set(x, y, z, z < -1 ? GOLD2 : night ? NIGHT : IVORY);
      }
  const front = (x, y, c, e = 0) => {
    for (let z = 4; z > -4; z--)
      if (h.has(x, y, z)) {
        h.set(x, y, z, c, e);
        return;
      }
  };
  for (let y = 0; y < 11; y++) front(0, y, GOLD);
  // the day eye is a slit, the night eye a crescent
  for (const x of [-3, -2]) front(x, 6, '#2a2030');
  for (const [x, y] of [
    [2, 7],
    [1, 7],
    [1, 6],
    [1, 5],
    [2, 5],
  ])
    front(x, y, MOON, 5);
  // a sundial's blade in place of a hat
  for (let z = -5; z < 4; z++)
    for (let y = 9; y < 11 + (4 - z) * 0.95; y++)
      h.box(-1, y, z, 0, y, z, y > 9.4 + (4 - z) * 0.95 ? GOLD : GOLD2);
  g('hd', h);

  // slim porcelain arms out of wide cuffs
  g(
    'ua',
    disc(disc(B(), 1, 2, 3.6, GOLD), -1, 0, 3.4, cloth)
      .cb(4, -7, -2, 4, cloth)
      .set(-1, 3, 0, MOON, 2),
  );
  g(
    'fa',
    disc(disc(B(), -2, 0, 3.2, cloth), -3, -3, 3.6, GOLD)
      .cb(4, -7, -4, 4, IVORY)
      .cb(4, -10, -8, 4, IVORY)
      .box(-2, -8, -2, 1, -8, 1, GOLD2),
  );
  g('th', B().cb(4, -11, 1, 5, NIGHT).cb(4, -5, 1, 6, cloth));
  g(
    'sh',
    disc(B(), -1, 0, 3.1, GOLD)
      .cb(4, -8, -2, 4, IVORY)
      .cb(4, -5, -5, 4, GOLD2)
      .box(-2, -11, -2, 1, -9, 4, NIGHT)
      .box(-1, -11, 5, 0, -10, 6, GOLD),
  );
  g(
    'cl',
    B().box(-3, -6, 0, 2, 0, 0, (x, y, z) => (y == -6 ? GOLD2 : cloth(x, y + 40, z))),
  );

  // On his back: the fixed dial of hours, a small eclipse for a sun, and the moon
  g(
    'dial',
    ring(B(), 12.6, 17.6, 0, (q, a) =>
      q > 16.7 ? GOLD : q < 13.6 ? GOLD2 : abs(((a * 24 + 0.5) % 1) - 0.5) < 0.09 ? MOON : NIGHT,
    ),
  );
  const arm = (L) => B().box(-1, -3, 0, 0, L, 0, GOLD);
  const sun = arm(12);
  // black, with the light getting out round the edge
  for (let x = -6; x < 6; x++)
    for (let y = -6; y < 6; y++) {
      const q = hypot(x + 0.5, y + 0.5);
      if (q < 5.6) sun.box(x, y + 15, 0, x, y + 15, 1, q < 4 ? '#07070c' : MOON, q < 4 ? 0 : 2.4);
    }
  g('sun', sun);
  const moon = arm(8);
  for (let x = -3; x < 3; x++)
    for (let y = -3; y < 3; y++)
      for (let z = -2; z < 3; z++)
        if (hypot(x + 0.5, y + 0.5, z) < 3)
          x + y * 0.4 > 0.3 ? moon.set(x, y + 10, z, '#20243c') : moon.set(x, y + 10, z, MOON, 1.3);
  g('moon', moon);
  // the twelve hours he has left
  g('drum', B().box(-1, -1, 0, 0, 0, 1, MOON, 2.6));

  // the hand of a great clock, hollow moon and all
  const w = B().box(-1, -1, -12, 0, 0, 14, GOLD2);
  disc2(w, -13, 2.2, GOLD);
  for (let z = 6; z < 9; z++) w.box(-3, -1, z, 2, 0, z, GOLD);
  for (let z = 9; z < 46; z++)
    for (let x = -7; x < 7; x++) {
      const m = hypot(x + 0.5, z - 27.5),
        blade = z > 32 ? (46 - z) / 5 : z < 23 ? 1.1 : 0,
        rim = m < 6.6 && hypot(x + 0.5, z - 28.6) > 4;
      if (!rim && abs(x + 0.5) >= blade) continue;
      const edge = rim ? m > 5.4 : abs(x + 0.5) > blade - 1;
      w.box(x, -1, z, x, 0, z, edge ? MOON : GOLD, edge ? 1.5 : 0.15);
    }
  g('wpn', w);
}

const disc2 = (v, z, r, c) => {
  for (let x = -3; x < 3; x++)
    for (let y = -3; y < 3; y++) if (hypot(x + 0.5, y + 0.5) < r) v.box(x, y, z, x, y, z + 1, c);
};
