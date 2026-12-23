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
