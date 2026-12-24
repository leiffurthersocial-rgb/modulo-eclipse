import { PI, abs, atan2, hash, hypot } from '../../core/math.js';

const NIGHT = '#222c66';
const NIGHT2 = '#303c86';
const GOLD = '#b8893c';
const GOLD2 = '#6e4e26';
const MOON = '#8f9dff';
const SAND = MOON;

// Midnight cloth with a few stars sewn in
const cloth = (x, y, z) => {
  const n = hash(x, y, z);
  return n > 0.992 ? [MOON, 1.6] : n > 0.7 ? NIGHT2 : NIGHT;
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

// An astronomical clock that learned to fence: an hourglass for a waist, the hours on its back
export function build(g, B) {
  // the lower bulb, and the skirt of the coat
  const p = disc(B(), 3, 3, 5.2, GOLD);
  disc(p, 1, 2, 4.4, cloth);
  disc(p, -3, 0, 5.4, cloth);
  g('pel', p);

  // glass: wide, a neck no thicker than a finger, wide again
  const t = B(),
    R = [5.4, 4.6, 3.2, 1.5, 1.5, 3.2, 4.8];
  for (let y = 0; y < 7; y++) disc(t, y, y, R[y], SAND, y == 3 || y == 4 ? 4 : 0.5);
  for (const x of [-7, 6]) t.box(x, 0, -1, x, 7, 0, GOLD);
  disc(t, 7, 7, 6.2, GOLD);
  // the chest, square shoulders tapering to the glass
  t.cb(12, 8, 12, 7, cloth).round(12, 8, 12, 7);
  // and the same glass again on the chest, where it can be read
  for (let y = 7; y < 13; y++) {
    const w = [4, 3, 1, 1, 3, 4][y - 7];
    t.box(-w, y, 3, w - 1, y, 4, MOON, y == 9 || y == 10 ? 4 : 1.5);
  }
  t.cb(10, 13, 13, 6, NIGHT2).round(10, 13, 13, 6);
  // a collar that stands up behind the head
  for (let x = -7; x < 7; x++)
    for (let y = 13; y < 20; y++) {
      const X = abs(x + 0.5);
      if (X > 3.4 + (y - 13) * 0.55 || y > 15) continue;
      t.set(x, y, X > 5 ? -3 : -5, X > 2.7 + (y - 13) * 0.55 ? GOLD2 : NIGHT);
    }
  g('tor', t);

  // a mask with no mouth: day on one side, night on the other
  const h = B();
  for (let x = -5; x < 5; x++)
    for (let y = -1; y < 12; y++)
      for (let z = -4; z < 4; z++) {
        const X = (x + 0.5) / 4.6,
          Y = (y - 5.6) / (y > 5 ? 6 : 7.4),
          Z = (z + 0.5) / 4.2;
        if (X * X + Y * Y + Z * Z > 1.12) continue;
        const night = x >= 0;
        h.set(x, y, z, z < -1 ? GOLD2 : night ? NIGHT : '#5a5148');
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
  for (const x of [-4, -3, -2]) front(x, 6, MOON, 6);
  for (const [x, y] of [
    [2, 8],
    [3, 8],
    [1, 7],
    [1, 6],
    [1, 5],
    [2, 4],
    [3, 4],
  ])
    front(x, y, MOON, 6);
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
    disc(disc(B(), -2, 0, 2.7, cloth), -3, -3, 3.1, GOLD2)
      .cb(4, -7, -4, 4, NIGHT2)
      .cb(4, -10, -8, 4, '#5a5148')
      .box(-2, -8, -2, 1, -8, 1, GOLD2),
  );
  g('th', B().cb(4, -11, 1, 5, NIGHT).cb(4, -5, 1, 6, cloth));
  g(
    'sh',
    disc(B(), -1, 0, 3.1, GOLD)
      .cb(4, -8, -2, 4, NIGHT2)
      .cb(4, -5, -5, 4, GOLD2)
      .box(-2, -11, -2, 1, -9, 4, NIGHT)
      .box(-1, -11, 5, 0, -10, 6, GOLD),
  );
  g(
    'cl',
    B().box(-3, -6, 0, 2, 0, 0, (x, y, z) => (y == -6 ? GOLD : cloth(x, y + 40, z))),
  );

  // On his back: the fixed dial of hours, one bright ring round the head
  g(
    'dial',
    ring(B(), 11.6, 14.4, 0, (q, a) =>
      q > 13.4 ? [MOON, 1.7] : abs(((a * 12 + 0.5) % 1) - 0.5) < 0.1 ? [MOON, 1.2] : undefined,
    ),
  );
  // the twelve hours he has left
  g('drum', B().box(-1, -1, 0, 0, 0, 1, MOON, 2.6));

  // the hand of a great clock, spade and all
  const w = B().box(-1, -1, -12, 0, 0, 14, GOLD2);
  disc2(w, -13, 2.2, GOLD);
  for (let z = 6; z < 9; z++) w.box(-3, -1, z, 2, 0, z, GOLD);
  for (let z = 9; z < 46; z++)
    for (let x = -7; x < 7; x++) {
      // thin, then a spade, then a point
      const blade = z > 26 ? (z > 32 ? (46 - z) * 0.33 : (z - 25) * 0.66) : 1.1;
      if (abs(x + 0.5) >= blade) continue;
      const edge = z > 26 && abs(x + 0.5) > blade - 1;
      w.box(x, -1, z, x, 0, z, edge ? MOON : GOLD, edge ? 1.5 : 0.15);
    }
  g('wpn', w);
}

const disc2 = (v, z, r, c) => {
  for (let x = -3; x < 3; x++)
    for (let y = -3; y < 3; y++) if (hypot(x + 0.5, y + 0.5) < r) v.box(x, y, z, x, y, z + 1, c);
};
