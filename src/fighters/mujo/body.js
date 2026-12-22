import { abs, hash } from '../../core/math.js';

const BLACK = '#131116';
const BLACK2 = '#1f1b22';
const HAORI = '#4a4348';
const HAORI2 = '#38323a';
const BONE = '#d8ccb4';
const BONE2 = '#b0a288';
const WAX = '#e0cfae';
const WAX2 = '#bda985';
const FLAME = '#ff7a30';
const ROPE = '#a8884e';

const cloth = (x, y, z) => (hash(x, y, z) > 0.8 ? BLACK2 : BLACK);
const coat = (x, y, z) => (hash(x, y, z) > 0.72 ? HAORI2 : HAORI);

/** A candle, its flame, and what has already run down. */
const candle = (v, x, y, z, h, w = 2) => {
  v.box(x, y, z, x + w - 1, y + h, z + w - 1, (a, b, c) => (hash(a, b, c) > 0.7 ? WAX2 : WAX), 0.12);
  v.box(x + (w >> 1) - 1, y + h + 1, z + (w >> 1) - 1, x + (w >> 1), y + h + 2, z + (w >> 1), '#ffd890', 7);
  v.box(x + (w >> 1), y + h + 3, z + (w >> 1), x + (w >> 1), y + h + 3, z + (w >> 1), FLAME, 5);
};

// An altar that got up. Every flame on it is somebody
export function build(g, B) {
  g(
    'pel',
    B()
      .cb(10, -4, 3, 8, cloth)
      .round(10, -4, 3, 8)
      .cb(12, 1, 3, 9, (x, y) => ((x + y + 40) % 4 < 2 ? ROPE : '#7c6236')),
  );
  const t = B()
    .cb(9 + 1, 0, 4, 7, cloth)
    .cb(12, 4, 9, 8, (x, y, z) => (abs(x + 0.5) > 3 ? coat(x, y, z) : cloth(x, y, z)))
    .cb(18, 9, 13, 10, coat)
    .round(18, 9, 13, 10);
  // the count: how many are left, painted where a crest would be
  for (let k = 0; k < 3; k++) t.box(-2, 3 + k * 3, 4, 1, 3 + k * 3, 4, FLAME, 3);
  t.box(-1, 2, 4, 0, 10, 4, FLAME, 2);
  // wax over the shoulders, years of it
  for (let x = -9; x < 9; x++)
    for (let z = -5; z < 5; z++) {
      if (abs(x + 0.5) < 3.5) continue;
      t.set(x, 14, z, hash(x, z) > 0.6 ? WAX2 : WAX, 0.05);
      const edge = z == 4 || z == -5 || abs(x + 0.5) > 8;
      if (edge)
        t.box(
          x,
          14 - Math.floor(hash(x, 4, z) * 7),
          z > 0 ? z + 1 : z - 1,
          x,
          14,
          z > 0 ? z + 1 : z - 1,
          WAX,
        );
    }
  candle(t, -9, 15, -1, 9);
  candle(t, -7, 15, -4, 5);
  candle(t, -6, 15, 1, 3);
  candle(t, 6, 15, -3, 6);
  candle(t, 4, 15, 0, 2);
  candle(t, 7, 15, 1, 11);
  g('tor', t);

  // a long mask of bone, narrower towards the end
  const h = B().cb(8, 1, 9, 8, BLACK).round(8, 1, 9, 8);
  for (let y = -5; y < 10; y++) {
    const w = y > 5 ? 4 : y > 0 ? 4 : y > -3 ? 3 : 2;
    h.box(-w, y, 4, w - 1, y, y > 0 ? 5 : 6, (x, Y, z) => (hash(x, Y, z) > 0.8 ? BONE2 : BONE), 0.08);
  }
  for (const s of [-1, 1]) {
    const X = (x) => (s < 0 ? -1 - x : x);
    const put = (x0, y0, z0, x1, y1, z1, c, e) =>
      h.box(Math.min(X(x0), X(x1)), y0, z0, Math.max(X(x0), X(x1)), y1, z1, c, e);
    put(1, 3, 5, 3, 5, 6, '#0a0608');
    h.box(X(1), 3, 6, X(1), 3, 6, '#0a0608').box(
      Math.min(X(1), X(2)),
      4,
      6,
      Math.max(X(1), X(2)),
      4,
      6,
      FLAME,
      8,
    );
    put(3, 0, 6, 3, 2, 6, '#a02818');
    // antlers, or roots: they go up and then change their mind
    for (let i = 0; i < 9; i++) {
      const x = 3 + Math.round(i * 0.9),
        y = 9 + Math.round(Math.sqrt(i) * 3);
      put(x, y, 0, x, y + 1, 1, i % 3 ? BONE2 : BONE);
    }
    for (let i = 0; i < 5; i++) put(6 - (i >> 1), 15 + i, 0, 6 - (i >> 1), 16 + i, 1, BONE2);
    for (let i = 0; i < 5; i++) put(11, 17 + i, 0, 11, 18 + i, 1, BONE);
  }
  // teeth
  h.box(-2, -3, 7, 1, -3, 7, (x) => (x % 2 ? '#0a0608' : BONE));
  g('hd', h);
  g(
    'mane',
    B().box(-5, -5, -1, 4, 0, 1, (x, y, z) =>
      y == -5 && hash(x, z) > 0.5 ? undefined : hash(x, y, z) > 0.8 ? '#39343c' : '#0d0b10',
    ),
  );

  g('ua', B().cb(6, -8, 1, 6, cloth).cb(10, -7, 2, 9, coat).round(10, -7, 2, 9));
  g(
    'fa',
    B()
      .cb(10, -5, 0, 10, (x, y, z) => (y < -4 ? BLACK : coat(x, y, z)))
      .round(10, -5, 0, 10)
      .cb(4, -10, -5, 4, BONE2)
      .box(-2, -12, 0, -2, -10, 1, BONE)
      .box(0, -12, 0, 0, -10, 1, BONE),
  );
  g('th', B().cb(8, -11, 1, 8, cloth).round(8, -11, 1, 8));
  g(
    'sh',
    B()
      .cb(8 + 2, -8, 0, 9, cloth)
      .round(10, -8, 0, 9)
      .cb(4, -11, -8, 4, BONE2)
      .box(-3, -11, -3, 2, -11, 4, '#5a3a26'),
  );
  // paper on a rope: folded, folded back
  g(
    'tag',
    B().box(-4, -5, 0, 3, 0, 0, (x, y) => {
      const k = (y + 10) % 5 < 2 ? 0 : 1;
      return x == -4 + k || x == -3 + k || x == 1 + k || x == 2 + k ? '#efe6d4' : undefined;
    }),
  );
  g(
    'cl',
    B().box(-6, -5, 0, 5, 0, 0, (x, y) =>
      hash(x, y) > 0.75 ? HAORI2 : y == -5 && hash(x) > 0.6 ? undefined : HAORI,
    ),
  );

  // the shears: two black blades, one pin
  const w = B();
  for (const s of [-1, 1]) {
    for (let a = 0; a < 26; a++) {
      const q = (a / 26) * 6.283,
        x = Math.round(s * 3.6 + Math.cos(q) * 2.8 - 0.5),
        z = Math.round(-7 + Math.sin(q) * 4.4);
      w.box(x, -1, z, x, 0, z, a % 5 ? '#3a2c28' : ROPE);
    }
    for (let z = -3; z < 7; z++) {
      const x = Math.round(s * (2.6 - (z + 3) * 0.26) - 0.5);
      w.box(x, -1, z, x + 1, 0, z, '#2a2228');
    }
    for (let z = 7; z < 42; z++) {
      const u = (z - 7) / 35,
        o = s * (0.4 + u * 6.2),
        wide = 4.2 * (1 - u ** 3) + 0.6;
      for (let k = 0; k < wide; k++) {
        const x = Math.round(o + s * k - 0.5),
          y = s < 0 ? 0 : -1;
        w.set(x, y, z, ...(k < 1 ? ['#ff5a24', 2.6] : k < 2 ? ['#8a2a14', 0.5] : ['#17141a', 0]));
      }
    }
  }
  w.box(-1, -2, 6, 0, 1, 7, ROPE, 0.6);
  g('wpn', w);
}
