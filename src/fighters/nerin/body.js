import { abs, hash, hypot } from '../../core/math.js';

const DEEP = '#111a3c';
const NAVY = '#1a2752';
const SEA = '#2f58b8';
const FOAM = '#dcebff';
const LIGHT = '#6fb0ff';

// The line a breaking wave follows from the nape over the brow: z, y, thickness
const CURL = [
  [-5, 0, 3],
  [-6, 4, 3.4],
  [-6.2, 7.5, 3.4],
  [-4.8, 10.8, 3.3],
  [-1.8, 13, 3],
  [2.5, 14.4, 2.6],
  [7, 14.6, 2.2],
  [10.6, 13, 1.8],
  [12, 10.4, 1.3],
];

// Which part of the curl a voxel belongs to, and how far out of it
function curl(z, y) {
  let best = 99,
    at = 0,
    side = 0,
    w = 0;
  for (let i = 0; i < CURL.length - 1; i++) {
    const [a, b, r] = CURL[i],
      [c, d, s] = CURL[i + 1],
      X = c - a,
      Y = d - b,
      t = Math.min(1, Math.max(0, ((z - a) * X + (y - b) * Y) / (X * X + Y * Y))),
      q = hypot(z - a - X * t, y - b - Y * t);
    if (q < best) {
      best = q;
      at = (i + t) / (CURL.length - 1);
      side = X * (y - b) - Y * (z - a);
      w = r + (s - r) * t;
    }
  }
  return { q: best, at, out: side > 0, w };
}

// The great wave, wearing armour
export function build(g, B) {
  const plateOf = (x, y, z) => (hash(x, y, z) > 0.75 ? NAVY : DEEP),
    // rows of overlapping ripples, as on old cloth
    scale = (x, y) => ((x + (y >> 1) * 2 + 40) % 4 < 1 || y % 2 == 0 ? NAVY : DEEP);

  g(
    'pel',
    B()
      .cb(8, -2, 3, 6, DEEP)
      .cb(10, 1, 3, 7, SEA)
      .round(10, 1, 3, 7)
      .box(-2, -5, 4, 1, 1, 4, scale)
      .box(-2, -6, 4, 1, -6, 4, LIGHT, 1.2),
  );
  const t = B()
    .cb(8, 0, 3, 6, DEEP)
    .cb(8, 4, 6, 6, DEEP)
    .cb(12, 7, 11, 7, (x, y) => (y == 7 ? FOAM : hash(x, y) > 0.8 ? '#2a4ea4' : '#234390'))
    .round(12, 7, 11, 7)
    .cb(6, 12, 12, 5, '#0a0f24');
  // a wave, curling, the way a child draws one
  ['..####..', '.#....#.', '#..##..#', '#.#....#', '#..####.', '##......', '.#######'].forEach((r, j) =>
    [...r].forEach((c, i) => c == '#' && t.set(i - 4, 10 - j, 4, LIGHT, 3)),
  );
  g('tor', t);

  const h = B()
    .cb(8, 0, 9, 8, plateOf)
    .round(8, 0, 9, 8)
    .box(-3, 0, 4, 2, 7, 4, (x, y) => (y < 1 && abs(x + 0.5) > 2 ? undefined : '#b9cbe4'))
    .box(-3, 4, 5, 2, 5, 5, '#0a0f24')
    .box(-3, 5, 5, -2, 5, 5, '#e4f2ff', 6)
    .box(1, 5, 5, 2, 5, 5, '#e4f2ff', 6)
    .box(-1, 1, 5, 0, 1, 5, SEA);
  for (let z = -12; z < 16; z++)
    for (let y = -4; y < 23; y++) {
      const c = curl(z + 0.5, y + 0.5);
      if (c.q > c.w) continue;
      const wide = c.at < 0.6 ? 5.5 : 5.5 + (c.at - 0.6) * 4;
      for (let x = -8; x < 8; x++) {
        const X = abs(x + 0.5);
        if (X > wide) continue;
        // the lip breaks up into claws
        const claw = c.at > 0.78 && (x + 8) % 4 > 1;
        if (claw && c.at > 0.86) continue;
        if (!c.out && c.at < 0.55 && z > -5 && y < 10) continue;
        const lip = c.at > 0.8 || (c.out && c.q > c.w - 1.2 && c.at > 0.45 && hash(x, y, z) > 0.45);
        const vein = (x + 8) % 5 == 0;
        h.set(
          x,
          y,
          z,
          lip ? FOAM : !c.out && c.at > 0.5 ? LIGHT : vein ? SEA : c.at > 0.55 ? '#24469a' : NAVY,
          lip ? 0.55 : !c.out && c.at > 0.5 ? 1.5 : vein && c.at > 0.3 ? 0.5 : 0,
        );
      }
    }
  g('hd', h);

  // shoulders like water going over a stone
  const u = B().cb(4, -8, 1, 4, '#0a0f24');
  for (let y = -4; y < 4; y++) {
    const r = 3.2 + (3 - y) * 0.28;
    for (let x = -5; x < 5; x++)
      for (let z = -5; z < 5; z++)
        if (hypot(x + 0.5, z + 0.5) < r)
          u.set(x, y, z, y == -4 ? LIGHT : y % 3 == 0 ? SEA : NAVY, y == -4 ? 1.3 : 0);
  }
  g('ua', u);
  g(
    'fa',
    B()
      .cb(4, -7, 0, 4, '#0a0f24')
      .cb(6, -7, -2, 6, plateOf)
      .round(6, -7, -2, 6)
      .cb(6, -3, -3, 6, LIGHT, 1.2)
      .cb(4, -10, -8, 4, NAVY),
  );
  g(
    'th',
    B()
      .cb(4, -9, 1, 4, '#0a0f24')
      .cb(8, -5, 1, 8, (x, y, z) => scale(x + z, y))
      .round(8, -5, 1, 8)
      .cb(8, -6, -6, 8, SEA)
      .round(8, -6, -6, 8),
  );
  g(
    'sh',
    B()
      .cb(4, -9, 0, 4, '#0a0f24')
      .cb(6, -8, -1, 6, plateOf)
      .round(6, -8, -1, 6)
      .box(-1, -6, 3, 0, -2, 3, LIGHT, 1.6)
      .box(-3, -9, -3, 2, -8, 5, NAVY),
  );
  // water running off the back of the crest
  g(
    'cl',
    B().box(-2, -5, 0, 1, 0, 0, (x, y) => (y == -5 ? [FOAM, 0.5] : abs(x + 0.5) < 1 ? [LIGHT, 1] : SEA)),
  );
  const s = B()
    .box(-1, -1, -14, 0, 0, 22, (x, y, z) => ((z + 20) % 6 == 0 ? SEA : DEEP))
    .box(-5, -1, 20, 4, 0, 21, SEA);
  for (const x of [-5, -1, 3])
    for (let z = 22; z < (x == -1 ? 36 : 32); z++) {
      const e = (x == -1 ? 36 : 32) - z;
      s.box(x, -1, z, x + (e < 3 ? 0 : 1), 0, z, e < 6 ? FOAM : LIGHT, e < 6 ? 1.2 : 1);
      if (e == 6) s.set(x - 1, 0, z, FOAM).set(x + 2, 0, z, FOAM);
    }
  g('wpn', s);
}
