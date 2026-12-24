import { abs, floor, hash, hypot, max } from '../../core/math.js';

const NIGHT = '#101430';
const NIGHT2 = '#191f48';
const DEEP = '#0a0c1e';
const BRASS = '#b98a54';
const BRASS2 = '#6e4c30';
const STAR = '#ffb48c';
const HOT = '#fff0e4';

// Cloth with a sky in it
const cloth = (x, y, z) => {
  const n = hash(x, y, z);
  return n > 0.988 ? [STAR, 2.6] : n > 0.72 ? NIGHT2 : NIGHT;
};

const ringOf = (v, r, w, c, e) => {
  for (let i = 0; i < 160; i++) {
    const g = (i / 160) * 6.283;
    for (let k = 0; k < w; k++)
      v.set(floor(Math.cos(g) * (r - k * 0.7)), floor(Math.sin(g) * (r - k * 0.7)), 0, c, e);
  }
  return v;
};

/** Draws a line of voxels on whatever is in front of it. */
const line = (v, pts, z) => {
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]],
      n = max(abs(a[0] - b[0]), abs(a[1] - b[1]));
    for (let k = 0; k <= n; k++)
      v.set(
        Math.round(a[0] + ((b[0] - a[0]) * k) / n),
        Math.round(a[1] + ((b[1] - a[1]) * k) / n),
        z,
        STAR,
        0.8,
      );
  }
  for (const [x, y] of pts) v.set(x, y, z, HOT, 5).set(x, y, z + 1, STAR, 3);
};

// A coat with nobody in it. Where a head would be, a very small star, and rings to measure it with
export function build(g, B) {
  const p = B().cb(8, -2, 3, 6, cloth).round(8, -2, 3, 6).cb(10, 1, 2, 7, BRASS2).round(10, 1, 2, 7);
  p.box(-1, 0, 4, 0, 3, 4, BRASS, 0.4);
  g('pel', p);

  const t = B().cb(8, 0, 4, 6, cloth).cb(10, 4, 9, 6, cloth).cb(14, 9, 12, 7, cloth).round(14, 9, 12, 7);
  line(
    t,
    [
      [-5, 11],
      [-2, 9],
      [0, 6],
      [3, 8],
      [4, 11],
    ],
    4,
  );
  line(
    t,
    [
      [0, 6],
      [-1, 2],
    ],
    4,
  );
  // a collar that opens like a cup
  for (let y = 11; y < 21; y++) {
    const r = 3.4 + (y - 11) * 0.46;
    for (let x = -10; x < 10; x++)
      for (let z = -10; z < 10; z++) {
        const q = hypot(x + 0.5, z + 0.5);
        if (q > r || q < r - 1.3) continue;
        const front = z > 0 && abs(x + 0.5) < 2.2 + (y - 11) * 0.5;
        if (front || (y > 17 && hash(floor(Math.atan2(z, x) * 3), 4) > 0.5 + (20 - y) * 0.2)) continue;
        t.set(x, y, z, q > r - 0.7 ? cloth(x, y, z) : DEEP);
      }
  }
  for (const s of [-8, 7]) t.box(s, 11, -2, s, 13, 1, BRASS);
  g('tor', t);

  // the star
  const h = B();
  for (let x = -4; x < 4; x++)
    for (let y = 1; y < 9; y++)
      for (let z = -4; z < 4; z++) {
        const q = hypot(x + 0.5, y - 4.5, z + 0.5);
        if (q < 2.7) h.set(x, y, z, q < 1.9 ? HOT : '#ffb088', 2.6);
        else if (
          abs(x + 0.5) + abs(y - 4.5) + abs(z + 0.5) < 5 &&
          [x + 0.5, y - 4.5, z + 0.5].filter((k) => abs(k) < 1).length > 1
        )
          h.set(x, y, z, STAR, 2.4);
      }
  g('hd', h);
  g('orb1', ringOf(B(), 8.6, 2, BRASS, 0.35).set(8, 0, 0, HOT, 5).set(-9, 0, 0, HOT, 3));
  g('orb2', ringOf(B(), 7, 1, STAR, 1.3));
  g('orb3', ringOf(B(), 10.4, 1, BRASS2, 0.2).box(9, -1, -1, 10, 0, 0, HOT, 5));

  g('ua', B().cb(4, -8, 1, 4, cloth).cb(6, -2, 2, 6, cloth).round(6, -2, 2, 6).cb(6, -3, -3, 6, BRASS2));
  // sleeves with the night in them
  const f = B().cb(4, -6, 0, 4, cloth);
  for (let y = -8; y < -2; y++) {
    const w = 3 + floor((-2 - y) * 0.6);
    f.box(-w, y, -w - 1, w - 1, y, w - 1, (x, Y, z) =>
      max(abs(x + 0.5), abs(z + 1)) > w - 1.2 ? (Y == -8 ? [STAR, 0.9] : cloth(x, Y, z)) : DEEP,
    );
  }
  f.cb(2, -11, -8, 3, HOT, 1.2).box(-2, -11, 0, -2, -9, 0, STAR, 1.2).box(1, -11, 0, 1, -9, 0, STAR, 1.2);
  g('fa', f);
  g('th', B().cb(4, -10, 1, 4, NIGHT));
  g('sh', B().cb(4, -10, 0, 4, NIGHT2).cb(4, -11, -9, 6, BRASS2, 0, 1));
  // a bell of a coat, open in front
  const k = B();
  for (let y = 0; y > -15; y--) {
    const r = 4.6 - y * 0.34;
    for (let x = -11; x < 11; x++)
      for (let z = -11; z < 11; z++) {
        const q = hypot(x + 0.5, (z + 0.5) * 1.1);
        if (q > r || q < r - 1.2 || (z > 0 && abs(x + 0.5) < 0.6 - y * 0.16)) continue;
        if (y < -11 && hash(floor(Math.atan2(z, x) * 4), 9) * 4 < -y - 11) continue;
        k.set(x, y, z, ...[y == -10 ? [STAR, 0.7] : cloth(x, y, z)].flat());
      }
  }
  g('skirt', k);
  g(
    'cl',
    B().box(-6, -6, 0, 5, 0, 0, (x, y, z) => cloth(x + 30, y + ((x * 7) % 5), z)),
  );
  g(
    'cl2',
    B().box(-6, -7, 0, 5, 0, 0, (x, y) => (hash(x >> 1, 8) * 5 < -y - 2 ? undefined : cloth(x, y + 60, 0))),
  );

  // dividers, as long as he is tall: two legs from one hinge, for walking across maps
  const w = B();
  for (let z = -10; z < 34; z++) {
    const s = z < 8 ? 0 : floor((z - 8) * 0.13);
    if (z < 8) w.box(-1, -1, z, 0, 0, z, z % 5 ? BRASS2 : BRASS);
    else
      for (const x of [-1 - s, s])
        w.box(x, -1, z, x, 0, z, z > 29 ? HOT : z % 6 ? BRASS : BRASS2, z > 29 ? 4 : 0.15);
  }
  w.box(-3, -2, 6, 2, 1, 9, BRASS, 0.2).box(-1, -2, 7, 0, 1, 8, HOT, 4);
  w.box(-2, -1, -13, 1, 0, -11, BRASS);
  for (let x = -4; x < 4; x++) w.set(x, 0, 21 - floor(((x + 0.5) * (x + 0.5)) / 7), STAR, 1.6);
  g('wpn', w);
}
