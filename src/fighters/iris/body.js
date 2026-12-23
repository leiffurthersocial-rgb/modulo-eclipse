import { abs, floor, hash, hypot } from '../../core/math.js';

const BLACK = '#0c0b14';
const NIGHT = '#17152a';
const PANE = '#2a2748';
const LIT = '#f6d8ff';
const PINK = '#ff9ae0';
const CYAN = '#9af0ff';
/** What a cut edge does with light: the same white, taken apart. */
export const prism = (t) => [LIT, PINK, CYAN][((floor(t) % 3) + 3) % 3];

/** Facets: planes of slightly different black, with a bright line where some of them meet. */
const facet = (seed) => (x, y, z) => {
  const a = floor((x * 2 + y + 90) / 7),
    b = floor((y * 2 - x + z + 90) / 9),
    h = hash(a, b, seed);
  return h > 0.72 ? PANE : h > 0.36 ? NIGHT : BLACK;
};
const hem = (seed, len) => (x, y) => {
  // cut at an angle, bright along the cut
  const low = -len + floor(hash((x + 20) >> 1, seed) * 3);
  if (y < low) return undefined;
  return y === low ? [prism(x + seed), 1.5] : abs(x + 0.5) > 3.6 ? PANE : facet(seed)(x, y, 0);
};

// Whoever looks at her sees themselves, and one line that was not there before
export function build(g, B) {
  g('pel', B().cb(8, -3, 3, 6, facet(1)).round(8, -3, 3, 6).cb(8, 2, 2, 6, LIT, 0.5));
  const t = B()
    .cb(6, 0, 4, 5, BLACK)
    .cb(9 + 1, 4, 11, 6, facet(2))
    .round(10, 4, 11, 6);
  // the crack starts at the collar and goes on to the hip
  for (const [i, x] of [2, 1, 1, 0, -1, -1, 0, -1, -2, -2, -3].entries())
    t.set(x, 11 - i, 3, prism(i), i == 5 ? 5 : 2.4).set(x, 11 - i, 2, PANE);
  for (const [x, y] of [
    [2, 8],
    [3, 7],
    [-2, 6],
    [-3, 7],
    [1, 4],
    [2, 3],
  ])
    t.set(x, y, 3, prism(x), 1.6);
  g('tor', t);

  // a mirror, oval, in a thin black frame. Behind it there is only hair
  const h = B().cb(6, 0, 8, 5, BLACK, 0, -1);
  for (let x = -5; x < 5; x++)
    for (let y = -2; y < 11; y++) {
      const q = hypot((x + 0.5) / 4.6, (y - 4) / 6.4),
        crack = x == [2, 2, 1, 1, 0, 0, -1, 0, 0, 1, 2, 2, 3][y + 2] && y < 7;
      if (q > 1) continue;
      if (q > 0.8) h.box(x, y, 2, x, y, 4, '#2c2840');
      else
        h.box(x, y, 2, x, y, 2, BLACK).set(
          x,
          y,
          3,
          crack ? BLACK : y + x > 6 ? '#ffffff' : y + x > 2 ? '#e6dcff' : y + x > -1 ? '#b4a8e0' : '#8078b8',
          crack ? 0 : y + x > 6 ? 1.3 : 0.75,
        );
    }
  // eyes, a long way behind the glass
  h.box(-3, 4, 3, -2, 4, 3, '#ffffff', 9).box(1, 4, 3, 2, 4, 3, '#ffffff', 9);
  // hair, straight down, cut with something sharper than scissors
  h.cb(8, 7, 10, 7, BLACK, 0, -2)
    .round(8, 7, 10, 7, -2)
    .box(-4, -4, -5, -4, 8, 0, NIGHT)
    .box(3, -4, -5, 3, 8, 0, NIGHT);
  for (const x of [-4, 3]) for (let z = -5; z < 1; z++) h.set(x, -5, z, prism(z), 1.2);
  g('hd', h);
  g(
    'hair',
    B().box(-4, -5, -1, 3, 0, 0, (x) => (hash(x, 4) > 0.7 ? NIGHT : BLACK)),
  );
  g(
    'hair2',
    B().box(-4, -4, -1, 3, 0, 0, (x, y) => (y < -3 ? [prism(x), 1.5] : BLACK)),
  );

  // shoulders of broken plate
  const ua = B().cb(4, -8, 1, 4, facet(3));
  for (let i = 0; i < 6; i++)
    ua.box(
      -3 + (i >> 1),
      -2 + i,
      -3 + (i >> 2),
      2 - (i >> 2),
      -2 + i,
      2 - (i >> 1),
      i == 5 ? LIT : facet(4),
      i == 5 ? 1.2 : 0,
    );
  g('ua', ua);
  g(
    'fa',
    B()
      .cb(4, -5, 0, 4, facet(5))
      .cb(5 + 1, -4, -2, 5, facet(6))
      .cb(4, -10, -5, 4, '#1c1a30')
      .cb(4, -5, -5, 4, LIT, 0.8)
      .box(-2, -13, -1, -2, -11, 0, PANE)
      .box(1, -13, -1, 1, -11, 0, PANE),
  );
  g(
    'th',
    B()
      .cb(5 + 1, -10, 0, 5, facet(7))
      .round(6, -10, 0, 5),
  );
  g(
    'sh',
    B()
      .cb(4, -11, 0, 4, facet(8))
      .box(-2, -3, 2, 1, 1, 2, PANE)
      .box(-1, -2, 3, 0, 0, 3, LIT, 0.9)
      .box(-2, -11, 2, 1, -10, 4, BLACK),
  );
  g('train', B().box(-5, -5, -1, 4, 0, 0, hem(1, 9)));
  g('train2', B().box(-6, -6, -1, 5, 0, 0, hem(2, 6)));
  g('front', B().box(-3, -5, 0, 2, 0, 0, hem(3, 7)));

  // what goes round behind her: splinters, each of them still sharp
  const d = B();
  for (let y = -7; y < 9; y++) {
    const w = y < 0 ? (y + 8) * 0.36 : (9 - y) * 0.32;
    for (let x = -3; x < 3; x++)
      if (abs(x + 0.5 + y * 0.12) < w + 0.3)
        d.set(
          x,
          y,
          0,
          abs(x + 0.5 + y * 0.12) > w - 0.6 ? prism(y >> 2) : '#8c86b8',
          abs(x + 0.5 + y * 0.12) > w - 0.6 ? 1.1 : 0.25,
        );
  }
  g('drum', d);

  // the longest splinter there was, with a rag to hold it by
  const w = B().box(-1, -1, -7, 0, 0, 5, (x, y, z) => ((z + 20) % 3 ? '#3a3048' : '#1a1624'));
  for (let z = 6; z < 42; z++) {
    const up = z < 14 ? 2 + (z - 6) * 0.28 : (42 - z) * 0.155,
      lo = z < 24 ? 2 : (42 - z) * 0.11;
    for (let y = -4; y < 6; y++) {
      if (y > up || y < -lo) continue;
      const edge = y + 1 > up || y - 1 < -lo;
      w.set(
        0,
        y,
        z,
        edge ? prism(z >> 2) : hash((y + z) >> 2, 3) > 0.6 ? '#c8c0e8' : '#6a64a0',
        edge ? 2 : 0.3,
      );
      if (!edge) w.set(-1, y, z, NIGHT);
    }
  }
  g('wpn', w);
}
