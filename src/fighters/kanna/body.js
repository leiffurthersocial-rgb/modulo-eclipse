import { abs, hash, hypot } from '../../core/math.js';

const CLOTH = '#5c6e6b';
const CLOTH2 = '#475856';
const DEEP = '#223331';
const HAIR = '#0a0e10';
const HAIR2 = '#161d20';
const SOUL = '#38ffd8';

// A burial robe, clean at the collar and gone at the hem
const shroud = (bottom) => (x, y, z) => {
  const h = hash(x, y, z);
  if (y < bottom + 3 && hash(x, 5, z) > (y - bottom + 1.6) / 4) return undefined;
  // what is left of the hem is only light
  if (y < bottom + 3) return [SOUL, 0.8];
  return h > 0.8 ? CLOTH2 : h < 0.07 ? DEEP : CLOTH;
};
const rag = (w, len, dark) => (x, y) => {
  if (y === -len && hash(x, 3) > 0.45) return undefined;
  return dark
    ? hash(x, y) > 0.75
      ? HAIR2
      : HAIR
    : abs(x + 0.5) > w - 1
      ? DEEP
      : hash(x, y) > 0.7
        ? CLOTH2
        : CLOTH;
};

// Somebody who was laid to rest and did not care for it
export function build(g, B) {
  g(
    'pel',
    B()
      .cb(8, -4, 3, 6, shroud(-9))
      .round(8, -4, 3, 6)
      .cb(9 + 1, 1, 3, 7, DEEP),
  );
  const t = B().cb(8, 0, 4, 6, CLOTH).cb(10, 4, 11, 7, shroud(-9)).round(10, 4, 11, 7);
  // folded right over left, the way it is only done once
  for (let y = 3; y < 12; y++) {
    const k = Math.round((11 - y) * 0.5);
    t.box(-4 + k, y, 4, -3 + k, y, 4, DEEP);
    if (y > 7) t.box(3 - k, y, 4, 4 - k, y, 4, DEEP);
  }
  // where a heart was, something keeps the light on
  t.box(-1, 6, 4, 1, 8, 4, SOUL, 4).box(0, 5, 4, 0, 9, 4, SOUL, 2.4);
  g('tor', t);

  const h = B()
    .cb(6, 0, 7, 6, '#8fa5a0')
    .round(6, 0, 7, 6)
    .box(1, 3, 3, 2, 4, 3, SOUL, 7)
    .box(0, 0, 3, 1, 0, 3, HAIR);
  // hair: a curtain, with one eye behind the gap
  h.cb(8, 5, 9, 8, HAIR).round(8, 5, 9, 8).cb(6, 10, 10, 6, HAIR2);
  h.box(-4, -6, -4, -4, 5, 3, rag(9, 6, 1))
    .box(3, -6, -4, 3, 5, 3, rag(9, 6, 1))
    .box(-4, -6, -4, 3, 5, -4, HAIR);
  for (let x = -4; x < 1; x++) {
    const low = -9 - Math.floor(hash(x, 8) * 5);
    h.box(x, low, 4, x, 7, 4, (X, y) => (hash(X, y >> 1) > 0.8 ? HAIR2 : HAIR));
  }
  h.box(3, -7, 4, 3, 7, 4, HAIR).box(1, 6, 4, 2, 7, 4, HAIR);
  // the paper triangle
  for (let y = 0; y < 5; y++) h.box(-2 + (y >> 1), 7 + y, 5, 1 - (y >> 1), 7 + y, 5, '#e8f4ee', 0.35);
  g('hd', h);
  g(
    'hair',
    B()
      .box(-4, -5, 0, 3, 0, 1, rag(9, 5, 1))
      .box(-1, -5, -1, 0, -5, -1, SOUL, 2.2),
  );

  g('ua', B().cb(4, -8, 1, 4, CLOTH2).cb(6, -8, 2, 6, CLOTH).round(6, -8, 2, 6));
  g(
    'fa',
    B()
      .cb(7 + 1, -4, 0, 7, CLOTH)
      .round(8, -4, 0, 7)
      .cb(4, -8, -5, 4, '#8fa5a0')
      .cb(4, -10, -8, 3, DEEP),
  );
  g('slv', B().box(-4, -4, 0, 3, 0, 0, rag(4, 4, 0)));
  // no feet. They were not needed any more
  g(
    'th',
    B()
      .cb(7 + 1, -9, 0, 6, shroud(-14))
      .round(8, -9, 0, 6),
  );
  g('sh', B().cb(6, -7, 0, 5, shroud(-7)).box(-1, -9, -1, 0, -6, 0, SOUL, 1));
  g('cl', B().box(-5, -5, 0, 4, 0, 0, rag(5, 5, 0)));

  // a lantern on a crook. What burns in it used to be somebody
  const w = B().box(-1, -1, -9, 0, 0, 13, (x, y, z) => ((z + 40) % 6 == 0 ? '#6a7a74' : '#2c2420'));
  w.box(-1, 0, 13, 0, 3, 14, '#2c2420').box(-1, 3, 10, 0, 4, 13, '#2c2420');
  for (let y = -10; y < 3; y++)
    for (let x = -5; x < 5; x++)
      for (let z = -5; z < 5; z++) {
        const q = hypot(x + 0.5, z + 0.5),
          r = y == -10 || y == 2 ? 3 : y == -9 || y == 1 ? 4 : 4.7;
        if (q > r) continue;
        const rib = y % 3 == 0;
        w.set(
          x,
          y,
          z + 14,
          y == -10 || y == 2 ? '#20292a' : rib ? '#1c8a7a' : '#7cffe4',
          y == -10 || y == 2 ? 0 : rib ? 0.6 : 2,
        );
      }
  w.box(-1, -14, 13, 0, -11, 14, '#c03a30');
  g('wpn', w);
}
