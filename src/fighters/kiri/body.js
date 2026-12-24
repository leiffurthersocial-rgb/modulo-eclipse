import { abs, floor, hash, hypot } from '../../core/math.js';

const INK = '#141019';
const INK2 = '#1f1828';
const PLUM = '#3a1c4c';
const MASK = '#efe8f2';
const EDGE = '#e25cff';
const HOT = '#ffd8ff';
const HAIR = '#0c0910';

const cloth = (x, y, z) => (hash(x, y, z) > 0.76 ? INK2 : INK);

/** The way they were cut: everything above the line sits a little to one side, and there is a gap with light in it. */
const cutAt = (x) => 6 + floor((x + 0.5) * 0.55);

const disc = (v, y, r, c, e, r0 = 0) => {
  for (let x = -7; x < 7; x++)
    for (let z = -7; z < 7; z++) {
      const q = hypot(x + 0.5, z + 0.5);
      if (q < r && q >= r0) v.set(x, y, z, c, e);
    }
  return v;
};

// A swordsman in four pieces, all of them in roughly the right place
export function build(g, B) {
  const p = B().cb(8, -3, 2, 6, cloth).round(8, -3, 2, 6).cb(10, 1, 3, 7, PLUM).round(10, 1, 3, 7);
  // the scabbard ends in a door
  for (let i = 0; i < 24; i++)
    p.box(5, 2 - floor(i * 0.45), 8 - i, 6, 4 - floor(i * 0.45), 8 - i, i % 8 ? INK2 : PLUM);
  p.box(4, 1, 9, 7, 5, 9, EDGE, 2.4).box(5, 2, 10, 6, 4, 10, HOT, 4);
  g('pel', p);

  const t = B();
  for (let x = -8; x < 8; x++)
    for (let y = 0; y < 15; y++)
      for (let z = -4; z < 4; z++) {
        const w = y < 4 ? 4 : y < 10 ? 5 : 7,
          c = cutAt(x);
        if (y > c + 1) {
          // the upper half, one step to the side
          const X = x + 1;
          if (abs(X + 0.5) > w || abs(z + 0.5) > 3.4 || y > 12) continue;
          t.set(x, y, z, y == c + 2 ? HOT : cloth(x, y, z), y == c + 2 ? 2 : 0);
        } else if (y < c) {
          if (abs(x + 0.5) > w || abs(z + 0.5) > 3.2 || y > 12) continue;
          t.set(x, y, z, y == c - 1 ? EDGE : cloth(x, y, z), y == c - 1 ? 3 : 0);
        } else if (abs(x + 0.5) < 3 && abs(z + 0.5) < 2) t.set(x, y, z, '#30063e', 1);
      }
  // a wide collar, one side up
  t.cb(12, 12, 13, 8, PLUM, 0).round(12, 12, 13, 8);
  t.box(3, 13, -4, 6, 17, -3, PLUM).box(6, 13, -4, 6, 16, 2, PLUM);
  g('tor', t);

  // the mask went first: the right half sits lower than the left
  const h = B();
  for (let x = -5; x < 5; x++)
    for (let y = -2; y < 11; y++)
      for (let z = -5; z < 5; z++) {
        const s = x < 0 ? -1 : 0,
          X = x < 0 ? x + 0.5 : x - 0.5,
          Y = y - s,
          q = hypot(X / 4.4, (Y - 4.4) / 5.6, (z + 0.5) / 4.8);
        if (q > 1 || x == 0) continue;
        const face = z > 1 && Y < 8;
        h.set(x, y, z, face ? MASK : HAIR, face ? 0.12 : 0);
      }
  // light in the cut
  for (let y = 0; y < 9; y++) for (let z = -3; z < 5; z++) h.set(0, y, z, z > 2 ? HOT : EDGE, 4);
  // a slit on one side, and on the other something was painted once
  for (const [x, y] of [
    [-4, 4],
    [-3, 4],
    [-2, 3],
  ])
    h.set(x, y, 4, EDGE, 8).set(x, y, 3, EDGE, 8);
  for (const [x, y] of [
    [2, 5],
    [3, 5],
    [4, 6],
  ])
    h.set(x, y, 4, EDGE, 8).set(x, y, 3, EDGE, 8);
  for (let y = 0; y < 4; y++) h.set(3, y, 4, '#7a1c4c');
  // hair tied up high
  h.cb(8, 8, 10, 8, HAIR, 0, -1).round(8, 8, 10, 8, -1).box(-1, 9, -6, 3, 11, -4, PLUM);
  g('hd', h);
  g(
    'tail',
    B().box(-2, -5, -1, 1, 0, 1, (x, y) => (hash(x, y) > 0.9 ? PLUM : HAIR)),
  );
  g('tail2', B().box(-1, -5, -1, 0, 0, 0, HAIR).box(-1, -6, 0, 0, -5, 0, EDGE, 2));

  // nothing at the elbow but two rings that belong together
  const u = B().cb(4, -5, 1, 4, cloth).cb(6, -1, 2, 6, PLUM).round(6, -1, 2, 6);
  disc(u, -6, 2.9, EDGE, 2.6, 1.9);
  disc(u, -6, 1.9, '#30063e', 1);
  g('ua', u);
  const f = B().cb(4, -8, -2, 4, cloth).cb(6, -4, -3, 6, INK2).round(6, -4, -3, 6).cb(4, -10, -9, 4, MASK);
  disc(f, -1, 2.9, EDGE, 2.6, 1.9);
  disc(f, -1, 1.9, '#30063e', 1);
  g('fa', f);

  g('th', B().cb(6, -9, 1, 6, cloth).round(6, -9, 1, 6));
  // and one more just below the knee
  const s = B().cb(4, -10, -4, 4, INK2).cb(4, -10, -9, 7, PLUM, 0, 1);
  s.cb(6, -1, 0, 6, cloth).round(6, -1, 0, 6);
  disc(s, -2, 2.9, EDGE, 1.6, 1.9);
  g('sh', s);
  g(
    'cl',
    B().box(-3, -6, 0, 3, 0, 0, (x, y) => (x == -3 || x == 3 ? PLUM : cloth(x, y, 2))),
  );
  g(
    'cl2',
    B().box(-3, -7, 0, 3, 0, 0, (x, y) =>
      -y > 4 + x * 0.6 ? undefined : -y > 3 + x * 0.6 ? [EDGE, 1.2] : cloth(x, y, 2),
    ),
  );

  // long, thin, and not entirely here: the edge is a door seen from the side
  const w = B().box(-1, -1, -11, 0, 0, 2, (x, y, z) => (z % 3 ? INK2 : PLUM));
  w.box(-3, -2, 3, 2, 1, 3, PLUM).box(-3, -1, 4, 2, 0, 4, EDGE, 1.5);
  for (let z = 5; z < 46; z++) {
    const y = floor((z - 5) ** 2 * 0.0022),
      gap = z == 21 || z == 22 || z == 34;
    if (gap) continue;
    // and in three pieces, like the rest
    const o = z > 34 ? 1 : 0;
    w.box(-1, y - 2 + o, z, 0, y + o, z, z > 43 ? HOT : (z + y) % 9 ? '#241a30' : '#3a2a4a', z > 43 ? 4 : 0);
    w.set(0, y - 3 + o, z, EDGE, 2.8);
  }
  g('wpn', w);
}
