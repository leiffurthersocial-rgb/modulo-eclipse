import { abs, floor, hash, hypot } from '../../core/math.js';

const PALE = '#e6dcc0';
const BONE = '#8a7c62';
const OLD = '#5c5040';
const WORN = '#75684f';
const EARTH = '#241d18';
const CLOTH = '#3b2620';
const IRON = '#3a3c40';
export const MARROW = '#c8ff78';

export const bony = (x, y, z) => {
  const h = hash(x, y, z);
  return h > 0.84 ? OLD : h > 0.45 ? BONE : WORN;
};
/** Only his own face is this clean. */
const his = (x, y, z) => (hash(x, y, z) > 0.8 ? '#cfc19c' : PALE);
const earth = (x, y, z) => (hash(x, y, z) > 0.8 ? '#342a22' : EARTH);

/** Seven wide, looking along +Z. Somebody is still in there if `e` is above 0. */
export function skull(v, cx, cy, cz, e = 4) {
  for (let x = -4; x < 3; x++)
    for (let y = 0; y < 7; y++)
      for (let z = -4; z < 3; z++) {
        const X = abs(x + 1),
          Z = z + 0.5;
        if (y > 5 && (X > 2 || abs(Z) > 2.6)) continue;
        if (X > 2 && abs(Z) > 2.6) continue;
        if (y < 2 && (X > 2 || z < -1)) continue;
        v.set(cx + x, cy + y, cz + z, bony(cx + x, cy + y, cz + z));
      }
  for (const s of [-1, 1]) {
    const x = cx - 1 + s * 2 - (s > 0 ? 1 : 0);
    v.box(x, cy + 3, cz + 2, x + 1, cy + 4, cz + 2, e ? MARROW : '#0c0a08', e);
  }
  v.set(cx - 1, cy + 2, cz + 2, '#0c0a08');
  for (const x of [-2, 0]) v.set(cx + x, cy, cz + 2, '#0c0a08');
  return v;
}

/** A long bone from y0 up to y1, with knuckles at both ends. */
const shaft = (v, x, z, y0, y1, r = 1) => {
  v.box(x - r, y0, z - r, x + r - 1, y1, z + r - 1, bony);
  for (const y of [y0, y1]) v.box(x - r - 1, y - (y == y1), z - r, x + r, y + (y == y0), z + r - 1, bony);
  return v;
};

// Everybody who was in that pit. They have agreed on a shape
export function build(g, B) {
  const p = B().cb(10, -2, 1, 7, earth);
  // hips
  for (let x = -7; x < 7; x++)
    for (let y = -3; y < 5; y++)
      for (let z = -3; z < 4; z++) {
        const q = hypot((x + 0.5) / 7, (y - 0.5) / 4.4);
        if (q > 1 || q < 0.56) continue;
        p.set(x, y, z, bony(x, y, z));
      }
  p.cb(12, 3, 4, 9, CLOTH).box(-2, 2, 5, 1, 5, 5, IRON);
  g('pel', p);

  // a cage of ribs, and what keeps them all together burning in the middle of it
  const t = B();
  t.cb(4, 0, 15, 3, bony, 0, -5);
  for (let y = 3; y < 15; y += 3) {
    const w = 6.5 + y * 0.32,
      d = 5.4 + y * 0.08;
    for (let i = 0; i < 90; i++) {
      const g = (i / 90) * 6.283,
        x = Math.cos(g) * w,
        z = Math.sin(g) * d;
      // open at the front, like a door that does not close any more
      if (z > 0 && abs(x) < 2.6 - y * 0.05) continue;
      const Y = y - floor((z + d) * 0.22);
      t.box(floor(x), Y, floor(z), floor(x), Y + 1, floor(z), bony);
    }
  }
  for (let x = -4; x < 4; x++)
    for (let y = 2; y < 11; y++)
      for (let z = -3; z < 3; z++) {
        const q = hypot(x + 0.5, (y - 6) * 0.9, z + 0.5);
        if (q < 3.4 + hash(x, y, z) * 0.8) t.set(x, y, z, q < 2.4 ? '#f4ffd8' : MARROW, q < 2.4 ? 3.4 : 1.9);
      }
  // collarbones, and the ones who carry on his shoulders
  t.cb(24, 13, 15, 5, bony, 0, -1).round(24, 13, 15, 5, -1);
  t.cb(20, 14, 16, 8, earth, 0, -2);
  skull(t, -9, 16, 2, 0);
  skull(t, -14, 14, -1, 0);
  skull(t, 11, 16, 2, 0);
  skull(t, 15, 14, -1, 0);
  // their colours, still flying
  t.box(2, 6, -9, 3, 38, -8, (x, y) => (y % 7 ? '#4a3828' : IRON));
  t.box(-6, 33, -9, 11, 34, -8, '#4a3828').box(2, 39, -9, 3, 42, -8, BONE);
  // and what they were killed with
  for (const [x, z, s] of [
    [-6, -8, -1],
    [8, -7, 1],
  ])
    for (let i = 0; i < 16; i++)
      t.set(x + s * floor(i * 0.5), 12 + i, z - floor(i * 0.3), i > 12 ? '#6a2a24' : '#6a5640').set(
        x + s * floor(i * 0.5) + 1,
        12 + i,
        z - floor(i * 0.3),
        i > 12 ? '#6a2a24' : '#6a5640',
      );
  g('tor', t);

  // the general, in half a helmet
  const h = B();
  for (let x = -5; x < 5; x++)
    for (let y = -1; y < 9; y++)
      for (let z = -5; z < 5; z++) {
        const q = hypot((x + 0.5) / 5, (y - 4.4) / 5.2, (z + 0.5) / 5.2);
        if (q > 1.04 || (y < 2 && z < -1)) continue;
        h.set(x, y, z, his(x, y, z));
      }
  h.box(-4, 3, 4, -2, 5, 5, '#0c0a08').box(1, 3, 4, 3, 5, 5, '#0c0a08');
  h.box(-3, 3, 5, -2, 4, 5, MARROW, 8).box(1, 3, 5, 2, 4, 5, MARROW, 8);
  h.box(-1, 1, 5, 0, 2, 5, '#0c0a08');
  for (let x = -3; x < 3; x += 2) h.box(x, -1, 4, x, 0, 5, '#0c0a08');
  for (let x = -7; x < 7; x++)
    for (let y = 6; y < 12; y++)
      for (let z = -7; z < 7; z++) {
        const q = hypot((x + 0.5) / 6.6, (y - 5) / 6.4, (z + 0.5) / 6.8);
        if (q > 1 || q < 0.78 || (x > 1 && y > 8 && hash(x, y, z) > 0.3)) continue;
        h.set(x, y, z, y == 6 ? '#5c4a30' : (x + 20) % 4 == 0 ? '#50535a' : IRON);
      }
  // a crescent on the brow, one horn of it broken off
  for (let i = 0; i < 9; i++)
    h.box(-3 - floor(i * 0.7), 8 + i, 6, -2 - floor(i * 0.7), 8 + i, 6, '#b89a50', 0.25);
  for (let i = 0; i < 4; i++)
    h.box(2 + floor(i * 0.7), 8 + i, 6, 3 + floor(i * 0.7), 8 + i, 6, '#b89a50', 0.25);
  g('hd', h);

  // three bones where others have one
  const u = shaft(shaft(shaft(B(), -2, 0, -8, 1), 2, 1, -7, 1), 0, -2, -8, 0);
  u.cb(10, -1, 2, 9, earth).round(10, -1, 2, 9);
  u.cb(8, 2, 4, 7, IRON).round(8, 2, 4, 7);
  g('ua', u);
  const f = shaft(shaft(shaft(B(), -3, 1, -8, 0), 3, 0, -8, 0), 0, -2, -8, 0, 2);
  f.cb(10, -4, -3, 9, CLOTH).round(10, -4, -3, 9);
  // a hand made of hands
  f.cb(10, -12, -9, 8, bony).round(10, -12, -9, 8);
  for (let i = 0; i < 4; i++) {
    const x = -5 + i * 3;
    f.box(x, -17, 1, x + 1, -12, 3, bony).box(x, -18, -1, x + 1, -16, 1, PALE);
    f.box(x, -13, 4, x + 1, -12, 4, MARROW, 1.1);
  }
  f.box(-7, -13, -3, -6, -9, -1, bony).box(6, -13, -3, 7, -9, -1, bony);
  g('fa', f);
  g('th', shaft(shaft(B(), -1, 0, -8, 1, 2), 3, -1, -7, 0).cb(8, -2, 1, 7, earth));
  const s = shaft(shaft(B(), -1, 0, -8, 0, 2), 2, -2, -8, -1);
  s.cb(8, -8, -7, 12, bony, 0, 1).cb(8, -5, -3, 8, IRON).round(8, -5, -3, 8);
  for (let i = -4; i < 4; i += 2) s.box(i, -8, 7, i, -7, 8, PALE);
  g('sh', s);
  g(
    'cl',
    B().box(-4, -5, 0, 3, 0, 0, (x, y) =>
      hash(x, y) > 0.86 ? undefined : hash(x, y, 1) > 0.7 ? '#50342a' : CLOTH,
    ),
  );
  const flag = (fn) =>
    B().box(-7, -5, 0, 6, 0, 0, (x, y) =>
      hash(x >> 1, y, 5) > 0.93 ? undefined : fn?.(x, y) || (abs(x + 0.5) > 6 ? '#54322a' : CLOTH),
    );
  g('flag', flag());
  // the same face on it as on everybody
  const face = ['..####..', '.######.', '.#..#..#', '.#..#..#', '..##.##.', '...###..'];
  g(
    'flag2',
    flag((x, y) => face[-y]?.[x + 4] == '#' && [MARROW, 0.4]),
  );
  g(
    'flag3',
    B().box(-7, -5, 0, 6, 0, 0, (x, y) => (hash(x >> 1, 2) * 7 < -y ? undefined : CLOTH)),
  );
}
