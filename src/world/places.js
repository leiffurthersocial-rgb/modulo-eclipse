// Three more places to fight in. arenas.js has the parts they are put together from.
import { PI, abs, floor, hash, hypot, max, min, noise, sin, sqrt } from '../core/math.js';
import { Vox } from '../render/voxels.js';
import { arch, backdrop, circle, drifting, fires, island, model, some, tower } from './arenas.js';

const GOLD = '#ffc070';

/** Windows: a grid on a wall, some of them with somebody still awake behind them. */
const windows = (x, y, z, wall, seed = 0) => {
  const u = floor((x + z + 200) / 3),
    v = floor((y + 400) / 4);
  if ((x + z + 200) % 3 == 0 || (y + 400) % 4 < 2) return wall;
  const h = hash(u + seed, v, seed);
  return h > 0.72 ? [h > 0.9 ? '#ff9a6a' : GOLD, 1.7] : h > 0.45 ? '#141a26' : '#1c2433';
};

/** A roof with corners that turn up, `w` cubes to each side of the middle. */
const eave = (v, w, d, y, c, trim) => {
  for (let i = 0; i < 5; i++)
    for (let x = -w - 3 + i * 2; x < w + 3 - i * 2; x++)
      for (let z = -d - 3 + i * 2; z < d + 3 - i * 2; z++) {
        const ex = abs(x + 0.5) / (w + 3),
          ez = abs(z + 0.5) / (d + 3),
          up = i ? 0 : floor((ex * ez) ** 3 * 4);
        v.set(x, y + i + up, z, !i && max(ex, ez) > 0.9 ? trim : (x + z) % 3 ? c : '#1d2634');
      }
  return v;
};

// The top of the tallest tower. The city goes on below, under the clouds
export function roofs(g) {
  tower(g, windows);
  const chimney = (h) => {
    const p = new Vox();
    for (let y = 0; y < h; y++)
      p.cb(8, y, y, 8, (x, Y, z) =>
        y > h - 3
          ? '#5a4a4c'
          : (y % 3 ? x + (y >> 1) : 0) % 4 == 0
            ? '#2c2428'
            : some(['#6a3c36', '#5a332f', '#744339'], x, Y, z),
      );
    return model(p.cb(4, h, h, 4, '#0c0a0c'), h);
  };
  const shrine = (h) => {
    const p = new Vox().cb(12, 0, 1, 12, '#3a4252');
    for (const x of [-5, 4]) for (const z of [-5, 4]) p.box(x, 2, z, x, h, z, '#8e2d26');
    p.cb(8, 2, h - 1, 8, (x, y, z) =>
      abs(x + 0.5) < 3 && y > 3 && y < h - 3 && (x + y) % 3 ? [GOLD, 1.3] : '#2a2028',
    );
    return model(eave(p, 6, 6, h, '#2f3d52', '#c8a060'), h + 5);
  };
  const tank = (h) => {
    const p = new Vox();
    for (const x of [-4, 3]) for (const z of [-4, 3]) p.box(x, 0, z, x, h - 10, z, '#3c3438');
    p.box(-4, 5, -4, 3, 5, -4, '#3c3438').box(-4, 5, 3, 3, 5, 3, '#3c3438');
    for (let y = h - 10; y < h; y++)
      for (let x = -6; x < 6; x++)
        for (let z = -6; z < 6; z++)
          if (hypot(x + 0.5, z + 0.5) < 5.8)
            p.set(x, y, z, (y - h) % 4 == 0 ? '#2c2a30' : some(['#6a4a3a', '#5c4034', '#7a5644'], x, 1, z));
    for (let i = 0; i < 4; i++) p.cb(12 - i * 3 - (i % 2), h + i, h + i, 12 - i * 3 - (i % 2), '#3a4252');
    return model(p, h + 3);
  };
  const pillars = circle(g, [shrine(14), chimney(15), tank(22), chimney(23)]);
  // paper lanterns on poles
  const braziers = fires(
    g,
    new Vox()
      .cb(4, 0, 0, 4, '#2c3444')
      .cb(2, 1, 5, 2, '#2c2428')
      .cb(4, 6, 6, 4, '#2c2428')
      .cb(6, 7, 11, 6, (x, y) => (y % 2 ? ['#ff8a50', 1.7] : ['#ffb070', 1.1]))
      .cb(4, 12, 12, 4, '#2c2428'),
  );
  // a gate with a roof of its own, and lanterns all along the beam
  const t = new Vox();
  for (const s of [-1, 1])
    t.box(s * 17 - 2, 0, -2, s * 17 + 1, 31, 1, (x, y, z) =>
      y % 8 == 7 ? '#c8a060' : some(['#5a2420', '#6a2a24'], x, y >> 2, z),
    );
  t.box(-20, 25, -1, 19, 27, 0, '#4a1e1c');
  eave(t, 21, 5, 32, '#2f3d52', '#c8a060');
  for (let i = -2; i <= 2; i++)
    t.box(i * 6 - 1, 24, 0, i * 6, 24, 0, '#1a1418').box(i * 6 - 2, 20, -1, i * 6 + 1, 23, 1, (x, y) => [
      '#ff7a48',
      y % 2 ? 2 : 1.1,
    ]);
  // other towers that are tall enough to be seen up here
  for (const [i, [x, z, h, w]] of [
    [-34, -44, 74, 9],
    [36, -50, 92, 11],
    [-58, -22, 60, 8],
    [62, -30, 70, 9],
    [14, -78, 104, 12],
  ].entries()) {
    const v = new Vox();
    for (let k = 0; k < 3; k++) {
      const q = w - k * 2,
        y0 = floor((h / 3) * k),
        y1 = floor((h / 3) * (k + 1));
      v.cb(q * 2, y0, y1 - 1, q * 2, (a, y, b) =>
        abs(a + 0.5) > q - 1 || abs(b + 0.5) > q - 1 ? windows(a, y, b, '#232c3c', i + k * 7) : undefined,
      );
      eave(v, q, q, y1, '#2b374a', '#5a4a48');
    }
    v.cb(2, h + 5, h + 14, 2, '#8a4438').set(-1, h + 15, 0, '#ff4a3a', 5);
    backdrop(g, v, 0.62, x, -32, z, i);
  }
  const isles = drifting(g, '#2f3d52', '#232c3c', (f, k, R) => {
    for (let y = -3; y > -16; y--)
      f.cb((R - 1) * 2, y, y, (R - 1) * 2, (x, Y, z) =>
        abs(x + 0.5) > R - 2 || abs(z + 0.5) > R - 2 ? windows(x, Y, z, '#232c3c', k) : undefined,
      );
    if (k % 2) f.cb(2, 1, 7, 2, '#5a4a4c').set(0, 8, 0, '#ff4a3a', 4);
  });
  return { pillars, braziers, isles, gate: arch(g, t) };
}

const COVERS = ['#6a2a30', '#2c4a5a', '#5a4a24', '#3a2c50', '#2f4a36', '#6a4628'];

/** A row of books seen from the front, on shelves seven cubes apart. */
const books = (x, y, z, seed = 0) => {
  const Y = y % 7;
  if (Y == 0) return '#3a2418';
  const i = floor((x + 100) / 2),
    s = floor(y / 7) + seed * 9,
    tall = 3 + floor(hash(i, s) * 4);
  if (Y > tall || hash(i, s, 4) > 0.93) return '#120b0a';
  return Y == tall - 1 ? '#c8a050' : COVERS[floor(hash(i, s, 2) * 6)];
};

// Every book there is. Then the ground let go of it, and it has been rising ever since
export function library(g) {
  island(g, ['#4a3022', '#3c261c'], ['#3a2418', '#c9b894', '#6a2a30', '#2c3a4a', '#c9b894']);
  const shelf = (h, lean) => {
    const p = new Vox();
    for (let y = 0; y < h; y++)
      p.box(-7, y, -2, 6, y, 2, (x, Y, z) => {
        if (abs(x + 0.5) > 6 || y >= h - 1) return some(['#4a2e1e', '#553626'], x, y >> 1, z);
        if (lean && y > h - 9 && hash(x >> 1, y >> 2) > 0.55) return undefined;
        return abs(z) == 2 ? books(x, y, z, h) : '#3a2418';
      });
    return model(p, h);
  };
  const stack = (h) => {
    const p = new Vox();
    let y = 0;
    for (let i = 0; y < h; i++) {
      const w = 4 + floor(hash(i, h) * 3),
        d = 3 + floor(hash(i, h, 2) * 3),
        t = 2 + floor(hash(i, h, 3) * 2),
        ox = floor(hash(i, 5) * 3) - 1,
        c = COVERS[floor(hash(i, h, 9) * 6)];
      p.box(ox - w, y, -d, ox + w - 1, y + t, d - 1, (x, Y) =>
        Y == y || Y == y + t || x == ox - w ? c : some(['#e4d6b4', '#cfbf98'], 1, Y, 1),
      );
      y += t + 1;
    }
    return model(p, h);
  };
  const pillars = circle(g, [shelf(28), stack(16), shelf(21, true), stack(23)]);
  // candles that have run all over the stand
  const braziers = fires(
    g,
    new Vox()
      .cb(6, 0, 0, 6, '#3a2a1c')
      .cb(2, 1, 4, 2, '#8a6a30')
      .cb(8, 5, 5, 8, '#8a6a30')
      .box(-3, 6, -3, -2, 8, -2, '#efe4cc', 0.2)
      .box(1, 6, 0, 2, 10, 1, '#efe4cc', 0.2)
      .box(-2, 6, 1, -1, 9, 2, '#efe4cc', 0.2)
      .box(-3, 9, -3, -2, 10, -2, GOLD, 4)
      .box(1, 11, 0, 2, 12, 1, GOLD, 4)
      .box(-2, 10, 1, -1, 11, 2, GOLD, 4),
  );
  // two shelves, and a book lying open across the top of them
  const t = new Vox();
  for (const s of [-1, 1])
    t.box(s * 17 - 4, 0, -3, s * 17 + 3, 29, 2, (x, y, z) =>
      x == s * 17 - 4 || x == s * 17 + 3 ? '#4a2e1e' : z == 2 || z == -3 ? books(x, y, z, s) : '#3a2418',
    );
  for (let x = -24; x < 24; x++) {
    const X = abs(x + 0.5),
      y = 31 + floor(sin(min(1, X / 24) * PI * 0.8) * 4);
    t.box(x, y - 2, -7, x, y - 2, 6, '#6a2a30');
    t.box(x, y - 1, -6, x, y + 1, 5, (a, Y, z) =>
      X < 1 ? '#8a7650' : Y > y && z % 2 && X < 20 && X > 3 ? '#a8946c' : '#efe4c8',
    );
  }
  t.box(-2, 20, -2, 1, 30, -2, '#a8323a').box(-2, 19, -2, -1, 19, -2, '#a8323a');
  // behind it all, shelves nobody has ever reached the end of
  for (const [i, [x, z, h, turn]] of [
    [-40, -40, 92, 0.7],
    [40, -44, 110, -0.7],
    [-8, -74, 128, 0.1],
    [-66, -10, 70, 1.3],
  ].entries()) {
    const v = new Vox();
    for (let y = 0; y < h; y++)
      v.box(-14, y, 0, 13, y, 2, (X, Y, Z) =>
        abs(X + 0.5) > 13
          ? '#4a2e1e'
          : Z == 2
            ? hash(X >> 1, y / 7, i) > 0.985
              ? [GOLD, 1.4]
              : books(X, y, Z, i)
            : Z
              ? undefined
              : '#2a1a12',
      );
    backdrop(g, v, 0.7, x, -34, z, turn);
  }
  const isles = drifting(g, '#4a3022', '#3a2418', (f, k, R) => {
    if (k % 2) f.box(-3, 1, -1, 2, 14, 1, (x, y, z) => (abs(x + 0.5) > 2 ? '#4a2e1e' : books(x, y, z, k)));
    else
      for (let x = -R; x < R; x++)
        f.box(
          x,
          1 + floor(sin(min(1, abs(x + 0.5) / R) * PI * 0.8) * 2),
          -R + 2,
          x,
          1 + floor(sin(min(1, abs(x + 0.5) / R) * PI * 0.8) * 2),
          R - 3,
          '#efe4c8',
        );
  });
  return { pillars, braziers, isles, gate: arch(g, t) };
}

// Behind the moon, where the other half of it still is, in pieces
export function moon(g) {
  island(g, ['#b8b6c0', '#96949f'], ['#5c5a68', '#6e6c7a', '#4a4856', '#83818e']);
  const slab = (h, w, on) => {
    const p = new Vox();
    for (let y = 0; y < h; y++)
      p.cb(w, y, y, 4, (x, Y, z) => {
        if (y > h - 4 && !on && hash(x, y) > 0.4) return undefined;
        // writing, for whoever comes next
        const sign =
          abs(z + 0.5) > 1 &&
          y > 4 &&
          y < h - 4 &&
          abs(x + 0.5) < w / 2 - 1.4 &&
          hash(x + 40, y >> 1, h) > 0.66;
        return sign ? (on ? ['#8fb4ff', 2.2] : '#2c3040') : some(['#15161e', '#1b1c26', '#101118'], x, y, z);
      });
    for (let i = 0; i < 26; i++)
      p.set(floor(hash(i, h) * 12) - 6, 0, floor(hash(i, h, 2) * 8) - 4, '#96949f');
    return model(p, h);
  };
  const rock = (h) => {
    const p = new Vox();
    for (let y = 0; y < h; y++) {
      const r = 6.5 * sqrt(max(0.02, 1 - (y / h) ** 1.6));
      for (let x = -7; x < 7; x++)
        for (let z = -7; z < 7; z++)
          if (hypot(x + 0.5, z + 0.5) + noise(x * 0.4 + h, z * 0.4 + y * 0.3) * 3 - 1.5 < r)
            p.set(x, y, z, some(['#96949f', '#83818e', '#6e6c7a'], x, y, z));
    }
    return model(p, h);
  };
  const pillars = circle(g, [slab(25, 8, 1), rock(11), slab(17, 8), rock(16)]);
  const braziers = fires(
    g,
    new Vox()
      .cb(6, 0, 1, 6, '#1b1c26')
      .cb(2, 2, 4, 2, '#1b1c26')
      .cb(4, 5, 9, 4, (x, y) => ['#9fc0ff', y == 7 ? 3 : 1.5])
      .cb(6, 10, 10, 6, '#1b1c26'),
  );
  // a ring that used to lead somewhere
  const t = new Vox();
  for (let x = -20; x < 20; x++)
    for (let y = 0; y < 40; y++) {
      const X = x + 0.5,
        q = hypot(X, y - 18.5),
        a = Math.atan2(y - 18.5, X);
      if (q > 19.8 || q < 15.4 || (a > 0.75 && a < 1.15)) continue;
      const lit = abs(q - 17.4) < 0.8 && floor((a + PI) * 5.7) % 3 != 0;
      for (let z = -2; z < 2; z++)
        t.set(
          x,
          y,
          z,
          ...(lit && abs(z + 0.5) > 1
            ? ['#8fb4ff', 2.6]
            : [some(['#15161e', '#1f202c'], x >> 1, y >> 1, z), 0]),
        );
    }
  t.box(-20, 0, -3, -13, 3, 2, '#1b1c26').box(12, 0, -3, 19, 3, 2, '#1b1c26');
  // the planet, with a bite out of it
  const P = new Vox(),
    R = 25;
  for (let x = -R; x < R; x++)
    for (let y = -R; y < R; y++)
      for (let z = -R; z < R; z++) {
        const q = hypot(x + 0.5, y + 0.5, z + 0.5),
          bite = hypot(x - 19, y - 15, z - 12) + noise(x * 0.3, y * 0.3 + z) * 4;
        if (q > R - 0.4 || (q < R - 2.4 && bite > 19) || bite < 17) continue;
        const land = noise(x * 0.11 + 4, y * 0.11 + z * 0.09) > 0.54,
          cloud = noise(x * 0.09 + 30, y * 0.3 + z * 0.05) > 0.66;
        P.set(
          x,
          y,
          z,
          ...(q < R - 2.4
            ? hash(x, y, z) > 0.45
              ? ['#ff7a30', 1.7]
              : ['#5a2418', 0]
            : cloud
              ? ['#e8f0f8', 0.6]
              : land
                ? ['#4a8a60', 0.5]
                : [some(['#2c5a9a', '#34689f', '#254f8c'], x, y, z), 0.75]),
        );
      }
  for (let i = 0; i < 26; i++) {
    const s = 1 + floor(hash(i, 3) * 3),
      x = 16 + floor(hash(i, 4) * 22),
      y = 10 + floor(hash(i, 5) * 22),
      z = 4 + floor(hash(i, 6) * 14);
    P.box(x, y, z, x + s, y + s, z + s, (a, b, c) => (hash(a, b, c) > 0.75 ? ['#ff7a30', 1.2] : '#4a4856'));
  }
  backdrop(g, P, 1, -46, 22, -78, 0.35);
  const isles = drifting(g, '#a8a6b2', '#5c5a68', (f, k) => k % 2 && f.cb(4, 1, 5 + k, 2, '#15161e'));
  return { pillars, braziers, isles, gate: arch(g, t) };
}

// They came to see a fight, and nobody ever told them it was over
export function stands(g) {
  const sand = ['#b0885e', '#9c7650'],
    rock = ['#5c4a42', '#4c3c38', '#6a564a', '#40322f'],
    iron = ['#2a262c', '#38323a'];
  island(g, sand, ['#4a3630', '#5a443a', '#382824']);
  /** One who won. `up` is how much of them is left. */
  const statue = (h, up, lit) => {
    const p = new Vox().cb(12, 0, 2, 12, '#40322f').cb(10, 3, 3, 10, '#8a6a3a', 0.1),
      c = (x, y, z) => some(rock, x, y, z),
      cut = (y) => y < 4 + (h - 4) * up;
    const put = (x0, y0, z0, x1, y1, z1, k = c) => {
      for (let y = y0; y <= y1; y++) if (cut(y)) p.box(x0, y, z0, x1, y, z1, k);
    };
    put(-4, 4, -1, -2, 11, 1);
    put(1, 4, 0, 3, 11, 2);
    put(-5, 11, -2, 4, 14, 2, (x, y, z) => ((x + 9) % 2 ? '#7a5a34' : c(x, y, z)));
    put(-4, 15, -2, 3, 22, 1);
    put(-4, 20, 2, 3, 22, 2);
    // the shield in front, the sword held high
    put(3, 9, 2, 9, 20, 3, (x, y) => {
      const q = hypot(x - 6, (y - 14.5) * 0.7);
      return q > 4.2 ? undefined : q > 3.2 ? '#8a6a3a' : q < 1 ? [lit, 2.4] : c(x, y, 1);
    });
    put(-7, 19, -1, -5, 27, 1);
    put(-7, 28, 0, -5, 28, 0, '#8a6a3a');
    put(-6, 29, 0, -6, h + 6, 0, '#b8a898');
    // a helmet with a comb on top and only a slit to look through
    put(-3, 23, -2, 2, 28, 3, (x, y, z) =>
      z == 3 && y == 26 ? [lit, 4] : z == 3 && x == 0 && y < 26 ? '#1a1216' : '#7a5a34',
    );
    put(-1, 29, -4, 0, 32, 3, '#8a2028');
    return model(p, 4 + (h - 4) * up);
  };
  /** What the others left behind. */
  const trophies = (h) => {
    const p = new Vox().cb(8, 0, 1, 8, '#40322f').cb(2, 2, h, 2, '#4a3428');
    for (const [y, w] of [
      [h - 3, 7],
      [h - 10, 5],
    ]) {
      p.box(-w, y, 0, w - 1, y, 0, '#4a3428');
      for (const s of [-w, w - 4])
        p.box(s, y - 4, -1, s + 3, y - 1, 2, some(['#7a5a34', '#6a6068', '#5a5058'], s, y, 0))
          .box(s, y - 3, 2, s + 3, y - 3, 2, '#120c10')
          .box(s + 1, y, -1, s + 2, y + 1, 1, '#8a2028');
    }
    for (let i = 0; i < 5; i++)
      p.box(i * 2 - 5, 2, 3, i * 2 - 5, 8 + floor(hash(i, h) * 6), 3, '#a89a94').box(
        i * 2 - 6,
        2,
        3,
        i * 2 - 4,
        2,
        3,
        '#7a5a34',
      );
    return model(p, h);
  };
  const pillars = circle(g, [
    statue(31, 1, '#ff5a3c'),
    trophies(22),
    statue(31, 0.52, '#ff5a3c'),
    statue(28, 1, '#ffb04a'),
  ]);
  const braziers = fires(
    g,
    new Vox()
      .cb(8, 0, 0, 8, '#40322f')
      .cb(4, 1, 5, 4, iron[0])
      .cb(8, 6, 6, 8, iron[1])
      .cb(6, 7, 8, 6, ['#ff7a30', 1.6])
      .box(-4, 7, -4, -4, 10, -4, iron[0])
      .box(3, 7, -4, 3, 10, -4, iron[0])
      .box(-4, 7, 3, -4, 10, 3, iron[0])
      .box(3, 7, 3, 3, 10, 3, iron[0]),
  );
  // the gate they came through. It opens from the other side
  const t = new Vox();
  for (const s of [-1, 1]) {
    t.box(s * 16 - 4, 0, -3, s * 16 + 3, 30, 2, (x, y, z) => some(rock, x >> 1, y >> 1, z));
    t.box(s * 16 - 5, 0, -4, s * 16 + 4, 2, 3, '#40322f').box(
      s * 16 - 5,
      30,
      -4,
      s * 16 + 4,
      32,
      3,
      '#7a5a34',
    );
    // a bull on either side
    t.box(s * 16 - 3, 20, 3, s * 16 + 2, 25, 6, '#4c3c38').box(
      s * 16 - 2,
      18,
      5,
      s * 16 + 1,
      21,
      8,
      '#5c4a42',
    );
    for (const e of [-1, 1]) {
      const x = s * 16 + (e < 0 ? -3 : 2);
      t.set(x - (e > 0 ? 1 : -1), 23, 7, '#ff5a3c', 4);
      t.box(min(x, x + e * 3), 25, 4, max(x, x + e * 3), 26, 5, '#d8c8b0').box(
        x + e * 4,
        26,
        4,
        x + e * 4,
        30,
        5,
        '#d8c8b0',
      );
    }
    t.box(s * 16 - 2, 5, 3, s * 16 + 1, 16, 3, (x, y) =>
      y < 7 && hash(x, y) > 0.5 ? undefined : y == 13 ? '#c8983e' : '#8a2028',
    );
  }
  t.box(-20, 33, -3, 19, 36, 2, (x, y, z) =>
    y == 34 && z == 2 && x % 3 ? '#c8983e' : some(rock, x >> 1, y >> 1, z),
  );
  for (let i = 0; i < 60; i++) {
    const w = (i / 59) * PI;
    t.box(
      floor(Math.cos(w) * 12) - 1,
      20 + floor(sin(w) * 12),
      -2,
      floor(Math.cos(w) * 12),
      32,
      1,
      (x, y, z) => some(rock, x >> 1, y >> 1, z),
    );
  }
  // the grating hangs half way
  for (let x = -11; x < 12; x += 3) {
    const y0 = 17 + (x % 2 ? 1 : 0);
    t.box(x, y0, 0, x, 20 + floor(sqrt(max(0, 144 - x * x))), 0, iron[1]).set(x, y0 - 1, 0, '#8a8088');
  }
  for (const y of [21, 26]) t.box(-11, y, 0, 11, y, 0, iron[0]);
  // the sun they fought under
  for (let x = -7; x < 7; x++)
    for (let y = -7; y < 7; y++) {
      const q = hypot(x + 0.5, y + 0.5),
        ray = Math.cos(Math.atan2(y + 0.5, x + 0.5) * 8) > 0.2;
      if (q < 6.8 && q > 2.9 && (q < 4.6 || ray))
        t.box(x, y + 40, -1, x, y + 40, 0, q < 4 ? '#ffb04a' : '#c8983e', q < 4 ? 2.4 : 0.15);
    }
  // and all around, row above row, everybody who ever bought a seat. It stands open towards the eclipse
  const w = new Vox(),
    s = 0.9;
  for (let i = 0; i < 540; i++) {
    const a = (i / 540) * PI * 2,
      open = abs(Math.atan2(Math.sin(a + PI / 2), Math.cos(a + PI / 2))),
      ruin = noise(a * 3.1, 2) * 16 + noise(a * 11, 7) * 6,
      top = floor(min(46, (open - 0.42) * 46) - ruin * 0.55) + 8;
    if (top < 3) continue;
    const bay = i % 9;
    for (let r = 0; r < 7; r++) {
      const y = 4 + r * 5;
      if (y > top) break;
      // a step to sit on
      for (let k = 0; k < 3; k++) {
        const R = 52 + r * 3 + k,
          x = floor(Math.cos(a) * R),
          z = floor(sin(a) * R);
        w.set(x, y, z, some(rock, x >> 1, y, z >> 1));
        if (!k) w.box(x, y - 5, z, x, y - 1, z, bay == 0 ? '#6a564a' : some(rock, x >> 1, r, z >> 1));
      }
      if (hash(i >> 2, r, 5) > 0.2 && i % 4 == 1) {
        const R = 53.4 + r * 3,
          x = floor(Math.cos(a) * R),
          z = floor(sin(a) * R),
          e = hash(i, r) > 0.55,
          tx = -sin(a),
          tz = Math.cos(a),
          up = y + 2 + (hash(i, r, 2) > 0.7 ? 1 : 0),
          coat = ['#1a1218', '#2a1c20', '#241a26'][floor(hash(i, r, 7) * 3)],
          eye = hash(i, r, 8) > 0.4 ? '#ff8a4a' : '#c8a070';
        // shoulders, a head, and in some of them a pair of eyes
        for (let k = -1; k < 2; k++)
          w.box(floor(x + tx * k), y + 1, floor(z + tz * k), floor(x + tx * k), up, floor(z + tz * k), coat);
        for (const k of [-0.7, 0.7]) {
          const X = floor(x + tx * k),
            Z = floor(z + tz * k);
          w.box(X, up + 1, Z, X, up + 2, Z, coat);
          if (e) w.set(X, up + 2, Z, eye, 1.4);
        }
        // some of them have brought something to wave
        if (hash(i, r, 9) > 0.93)
          w.box(x, y + 4, z, x, y + 8, z, '#4a3428').box(x, y + 7, z, x + 1, y + 8, z + 1, '#a02830');
      }
    }
    // arches in the outer wall, and cloth hanging from it
    if (top > 36)
      for (let y = 37; y < top + 6; y++) {
        const R = 74,
          x = floor(Math.cos(a) * R),
          z = floor(sin(a) * R);
        if (bay > 2 && bay < 7 && y > 39 && y < 46) continue;
        w.set(x, y, z, some(rock, x >> 1, y >> 1, z >> 1));
      }
    if (i % 27 > 21 && top > 9)
      for (let y = -6; y < 3; y++)
        if (y > -5 + floor(hash(i, 3) * 3))
          w.set(floor(Math.cos(a) * 51), y, floor(sin(a) * 51), y == 0 ? '#c8983e' : '#8a2028');
  }
  backdrop(g, w, s, 0, -9, 0);
  const isles = drifting(g, sand[1], '#4a3630', (f, k, R) => {
    if (k % 2) f.cb(4, 1, 7, 4, (x, y, z) => some(rock, x, y, z)).cb(6, 8, 8, 6, '#7a5a34');
    else f.box(0, 1, 0, 0, 10, 0, '#4a3428').box(1, 5, 0, R - 2, 10, 0, '#8a2028');
  });
  return { pillars, braziers, isles, gate: arch(g, t) };
}

// The tide went out one evening and did not come back. Everything it had taken is still lying here
export function drySea(g) {
  island(g, ['#b09a78', '#9a8464'], ['#7a6850', '#8c7a5c', '#5c4e40', '#8a6a5a']);
  const wood = ['#5a4a3c', '#4c3e34', '#665444'],
    weed = '#4a5a3c';
  const mast = (h) => {
    const p = new Vox().cb(10, 0, 1, 10, '#9a8464').round(10, 0, 1, 10);
    p.box(-1, 0, -1, 0, h, 0, (x, y, z) => some(wood, x, y >> 2, z));
    p.box(-8, h - 7, -1, 7, h - 6, 0, wood[1]).box(-5, h - 15, -1, 4, h - 14, 0, wood[1]);
    for (let x = -7; x < 7; x++)
      for (let y = h - 14 + floor(hash(x >> 1, h) * 5); y < h - 7; y++)
        if (hash(x >> 1, y >> 1, h) > 0.2) p.set(x, y, 0, hash(x, y) > 0.7 ? '#8a8070' : '#a49a86');
    return model(p, h);
  };
  // the front of a ship, as if it were just coming up for air
  const bow = (h) => {
    const p = new Vox();
    for (let y = 0; y < h; y++) {
      const w = 2 + (y / h) * 5;
      for (let z = -7; z < 8; z++) {
        const r = floor(w * (1 - max(0, (z + 7) / 15) ** 1.6));
        if (hash(z >> 1, y >> 1, h) > 0.92) continue;
        for (const s of [-1 - r, r])
          p.set(s, y, z - floor((h - y) * 0.15), y % 5 == 0 ? '#3a3028' : some(wood, y >> 1, z >> 2, s));
      }
    }
    p.box(-1, 0, 5, 0, h + 3, 7, '#3a3028').box(-1, h + 2, 8, 0, h + 5, 13, '#b89a50', 0.15);
    for (let i = 0; i < 14; i++)
      p.set(floor(hash(i, h) * 8) - 4, floor(hash(i, h, 2) * h), 3 - floor(hash(i, 1) * 8), weed);
    return model(p, h + 3);
  };
  const ribsOf = (h) => {
    // a whale. She waited as long as she could
    const p = new Vox();
    for (const z of [-6, -2, 2, 6])
      for (let i = 0; i < 34; i++) {
        const w = (i / 33) * PI,
          x = Math.cos(w) * 7.4,
          y = sin(w) * h * (1 - abs(z) * 0.03);
        if (z == 2 && i > 20) continue;
        p.box(
          floor(x),
          floor(y),
          z,
          floor(x),
          floor(y) + 1,
          z + 1,
          some(['#e0d8c4', '#cfc4aa', '#b8ab90'], x | 0, y | 0, z),
        );
      }
    return model(p.box(-1, h - 1, -8, 0, h, 8, '#cfc4aa'), h);
  };
  const buoy = (h) => {
    const p = new Vox();
    for (let y = 0; y < h; y++) {
      const w = y < 6 ? 10 : max(2, 9 - floor((y - 6) * 0.7));
      p.cb(w, y, y, w, y > 5 && y < h - 4 ? ((y >> 2) % 2 ? '#b0483a' : '#c8b8a0') : '#4a4038').round(
        w,
        y,
        y,
        w,
      );
    }
    return model(p.cb(4, h, h + 1, 4, '#4a4038').cb(2, h + 2, h + 3, 2, '#8affd8', 3), h + 3);
  };
  const pillars = circle(g, [mast(30), bow(16), ribsOf(16), buoy(17)]);
  // lamps from the wrecks
  const braziers = fires(
    g,
    new Vox()
      .cb(6, 0, 0, 6, '#5c4e40')
      .cb(2, 1, 5, 2, '#4c3e34')
      .cb(6, 6, 6, 6, '#8a6a3a')
      .cb(4, 7, 10, 4, (x, y) => (y % 2 ? ['#a0ffe0', 1.9] : ['#d8fff0', 1.3]))
      .cb(6, 11, 11, 6, '#8a6a3a')
      .cb(2, 12, 13, 2, '#8a6a3a'),
  );
  // the jaws of something that used to be the reason nobody came here
  const t = new Vox();
  for (const s of [-1, 1])
    for (let i = 0; i < 60; i++) {
      const k = i / 59,
        x = s * (17 - k ** 2.2 * 15),
        y = floor(k * 42 - k * k * 6),
        r = 2 - floor(k * 1.2);
      t.box(floor(x) - r, y, -r, floor(x) + r - 1, y + 1, r - 1, (a, b, c) =>
        some(['#e0d8c4', '#cfc4aa', '#b8ab90'], a, b, c),
      );
      if (i % 6 == 3 && i > 14)
        t.box(floor(x - s * 4), y, -1, floor(x - s * 2), y + 1, 0, '#efe8d8').box(
          floor(x - s * 6),
          y,
          0,
          floor(x - s * 4),
          y,
          0,
          '#efe8d8',
        );
    }
  t.box(-1, 34, -1, 0, 36, 0, '#4a4038').box(-3, 26, -3, 2, 33, 2, (x, y, z) =>
    max(abs(x + 0.5), abs(z + 0.5)) > 2 && (y == 26 || y == 33)
      ? '#8a6a3a'
      : max(abs(x + 0.5), abs(z + 0.5)) > 2
        ? undefined
        : ['#8affd8', 2],
  );
  // one that was too large to sink, standing on its stern
  const v = new Vox();
  for (let z = -60; z < 60; z++) {
    const k = (z + 60) / 120,
      w = 13 * sin(min(1, k * 1.5 + 0.15) * PI * 0.5) * (k > 0.72 ? 1 - ((k - 0.72) / 0.28) ** 1.7 : 1);
    for (let y = 0; y < 24; y++) {
      const r = floor(w * (0.35 + 0.65 * min(1, y / 13)));
      if (hash(z >> 2, y >> 2, 3) > 0.93) continue;
      for (const s of [-1 - r, r])
        v.set(
          s,
          y,
          z,
          y == 17
            ? '#8a6a3a'
            : y > 13 && z % 9 == 0 && y < 16
              ? hash(z, 4) > 0.5
                ? ['#8affd8', 1.8]
                : '#120e0c'
              : y < 8
                ? hash(z, y) > 0.6
                  ? weed
                  : '#3a3028'
                : some(wood, z >> 3, y >> 1, 1),
        );
    }
    if (w > 2) v.box(-floor(w), 20, z, floor(w) - 1, 20, z, wood[z & 1]);
  }
  for (const [z, h] of [
    [-32, 58],
    [2, 74],
    [34, 52],
  ]) {
    v.box(-1, 20, z, 0, 20 + h, z + 1, '#3a3028');
    for (const [y, w] of [
      [h * 0.45, 19],
      [h * 0.78, 13],
    ]) {
      const Y = floor(20 + y);
      v.box(-w, Y, z, w - 1, Y, z, '#3a3028');
      for (let x = -w + 1; x < w - 1; x++)
        for (let q = 1; q < 15; q++)
          if (q < 13 - hash(x >> 1, z) * 11) v.set(x, Y - q, z, hash(x, q) > 0.7 ? '#6a6254' : '#7c7464');
    }
  }
  const hull = backdrop(g, v, 0.72, -34, -18, -62, 0.9);
  hull.rotation.z = 0.32;
  hull.rotation.x = -0.12;
  // and far off, a lighthouse with nothing left to warn
  const L = new Vox();
  for (let y = 0; y < 86; y++)
    L.cb(floor(14 - y * 0.07), y, y, floor(14 - y * 0.07), (y / 12) % 2 < 1 ? '#8a7f70' : '#7a3a30').round(
      floor(14 - y * 0.07),
      y,
      y,
      floor(14 - y * 0.07),
    );
  L.cb(14, 86, 87, 14, '#3a3028')
    .cb(8, 88, 94, 8, ['#c8fff0', 3])
    .cb(12, 95, 96, 12, '#3a3028')
    .cb(6, 97, 100, 6, '#7a3a30');
  backdrop(g, L, 0.6, 46, -32, -56, 0.2);
  const isles = drifting(g, '#b09a78', '#6a5a48', (f, k, R) => {
    if (k % 3 == 0) f.box(0, 1, 0, 0, 11, 0, wood[0]).box(-3, 8, 0, 3, 8, 0, wood[1]);
    else if (k % 3 == 1)
      for (let i = 0; i < 12; i++)
        f.set(floor(Math.cos((i / 11) * PI) * (R - 1)), 1 + floor(sin((i / 11) * PI) * 6), 0, '#cfc4aa');
    else f.box(-2, 1, -R + 1, 1, 3, R - 2, wood[1]);
  });
  return { pillars, braziers, isles, gate: arch(g, t) };
}
