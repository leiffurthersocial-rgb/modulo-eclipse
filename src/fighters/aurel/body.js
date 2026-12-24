import { PI, abs, atan2, hash, hypot, sin } from '../../core/math.js';

const COAL = '#1b1722';
const COAL2 = '#262030';
const WHITE = '#2c2430';
const HOT = '#ffe2a0';
const HAIR = '#2a2028';
const SKIN = '#b98468';

// Ash-coloured cloth whose hem is on fire
const flame = (x, y, low) => {
  const tongue = 3 + ((x + 60) % 4 < 2 ? 1 : 0) + ((x + 60) % 6 == 0 ? 2 : 0);
  return y < low + tongue - 2
    ? [HOT, 1.7]
    : y < low + tongue
      ? ['#e8883c', 0.7]
      : hash(x, y) > 0.9
        ? '#3a3040'
        : WHITE;
};

// A swordsman with the sun behind their eyes, and a cloth over them so nobody gets hurt
export function build(g, B) {
  g(
    'pel',
    B().cb(8, -2, 3, 6, COAL).cb(10, 1, 3, 7, WHITE).round(10, 1, 3, 7).box(-1, -4, 4, 0, 3, 4, WHITE),
  );
  const t = B()
    .cb(8, 0, 3, 6, COAL)
    .cb(10, 4, 11, 7, (x, y, z) => (hash(x, y, z) > 0.8 ? COAL2 : COAL))
    .round(10, 4, 11, 7)
    .cb(4, 12, 12, 4, SKIN);
  // the cloak lies open over the shoulders
  t.box(-6, 5, -4, -5, 12, 3, WHITE)
    .box(4, 5, -4, 5, 12, 3, WHITE)
    .box(-6, 5, -5, 5, 12, -4, WHITE)
    .box(-6, 12, -4, -3, 12, 3, WHITE)
    .box(2, 12, -4, 5, 12, 3, WHITE);
  // the sun, eight rays
  for (let x = -4; x < 4; x++)
    for (let y = -4; y < 4; y++) {
      const X = abs(x + 0.5),
        Y = abs(y + 0.5);
      if (hypot(X, Y) < 2.3) t.set(x, y + 7, 4, HOT, 3.4);
      else if (X < 1 && Y > 3) t.set(x, y + 7, 4, HOT, 2);
      else if (Y < 1 && X > 3) t.set(x, y + 7, 4, HOT, 2);
      else if (X > 2 && X < 3 && Y > 2 && Y < 3) t.set(x, y + 7, 4, HOT, 1.4);
    }
  g('tor', t);

  const h = B().cb(8, 0, 8, 8, SKIN).round(8, 0, 8, 8).box(-1, 1, 3, 0, 1, 3, '#7a4a3c');
  // the blindfold, knotted, and the light that comes through it anyway
  h.cb(10, 4, 6, 10, '#2a2230')
    .round(10, 4, 6, 10)
    .box(-3, 5, 4, -2, 5, 4, HOT, 6)
    .box(1, 5, 4, 2, 5, 4, HOT, 6);
  h.box(-1, 0, -7, 0, 5, -6, '#2a2230').box(1, -2, -7, 2, 4, -6, '#2a2230');
  // hair: a cap, then long locks thrown up and back like flames in wind
  for (let x = -5; x < 5; x++)
    for (let z = -5; z < 4; z++)
      if (hypot((x + 0.5) / 5.2, (z + 0.5) / 5.2) < 1) h.box(x, 7, z, x, 8, z, HAIR);
  h.box(-5, 3, -5, -5, 7, -1, HAIR).box(4, 3, -5, 4, 7, -1, HAIR);
  for (const [x, z, n, lx, lz] of [
    [-4, 3, 5, -0.7, 0.1],
    [-1, 3, 7, -0.3, 0.25],
    [2, 3, 6, 0.6, 0.2],
    [-4, 0, 7, -0.6, -0.4],
    [0, 0, 9, 0.2, -0.5],
    [3, 0, 7, 0.7, -0.4],
    [-3, -3, 7, -0.5, -0.9],
    [1, -4, 8, 0.4, -1],
  ])
    for (let i = 0; i < n; i++) {
      const X = Math.round(x + lx * i),
        Z = Math.round(z + lz * i * 0.8),
        w = i < n * 0.55 ? 1 : 0;
      h.box(X - w, 9 + i, Z - w, X, 9 + i, Z, i > n - 3 ? HOT : HAIR, i > n - 3 ? 1.6 : 0);
    }
  g('hd', h);

  // black disc, white fire
  const c = B();
  for (let x = -16; x < 16; x++)
    for (let y = -16; y < 16; y++) {
      const q = hypot(x + 0.5, y + 0.5),
        a = atan2(y + 0.5, x + 0.5),
        ray = 10.6 + max0(sin(a * 8)) * 4.4;
      if (q > 8 && q < 9.4) c.set(x, y, 0, HOT, 2.8);
      else if (q >= 9.4 && q < ray && abs((((a / PI) * 8 + 16.5) % 2) - 1) < 0.75)
        c.set(x, y, 0, q > 12.6 ? '#ff9a3c' : HOT, 1.6);
    }
  g('corona', c);

  g(
    'ua',
    B()
      .cb(4, -8, 1, 4, COAL)
      .cb(6, -6, 2, 6, (x, y, z) => flame(x + z, y, -6))
      .round(6, -6, 2, 6),
  );
  g(
    'fa',
    B()
      .cb(4, -7, 0, 4, COAL)
      .cb(4, -6, -2, 4, (x, y) => (y % 2 ? '#d8cdbd' : '#b5a896'))
      .cb(4, -10, -8, 4, SKIN)
      .cb(6, -2, -2, 6, HOT, 1),
  );
  g(
    'th',
    B()
      .cb(4, -10, 1, 4, COAL)
      .cb(6, -8, 1, 6, (x, y, z) => (hash(x, y, z) > 0.8 ? COAL2 : COAL))
      .round(6, -8, 1, 6),
  );
  g(
    'sh',
    B()
      .cb(4, -10, 0, 4, COAL)
      .cb(4, -7, -2, 4, (x, y) => (y % 2 ? '#d8cdbd' : '#b5a896'))
      .cb(6, -1, 0, 6, COAL2)
      .box(-2, -10, -2, 1, -9, 5, '#d8cdbd')
      .box(-2, -10, 4, 1, -10, 4, HOT, 1),
  );
  g(
    'cl',
    B().box(-4, -5, 0, 3, 0, 0, (x, y) => (hash(x, y) > 0.9 ? '#3a3040' : WHITE)),
  );
  g(
    'hem',
    B().box(-4, -5, 0, 3, 0, 0, (x, y) => (y < -4 && x % 2 ? undefined : flame(x, y, -5))),
  );

  // a black blade that burns along one side
  const w = B()
    .box(-1, -1, -9, 0, 0, 4, (x, y, z) => ((z + 20) % 3 ? '#2a2230' : '#8f8678'))
    .box(-3, -2, 5, 2, 1, 5, '#d8a85a');
  for (let z = 6; z < 44; z++) {
    // broken twice, and the pieces never fell
    if ((z > 22 && z < 26) || (z > 32 && z < 35)) continue;
    const y = -((z - 6) ** 2) / 520;
    for (let x = -1; x < 1; x++)
      for (let k = -1; k < (z > 40 ? 0 : 2); k++)
        w.set(x, k - Math.round(y) - 1, z, k < 0 ? HOT : k ? '#120f18' : '#3a2a26', k < 0 ? 3 : 0);
  }
  g('wpn', w);
}

const max0 = (x) => (x > 0 ? x : 0);
