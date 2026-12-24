import { abs, floor, hash, hypot } from '../../core/math.js';

const FUR = ['#17181a', '#1f2023', '#121214'];
const SKIN = '#3a2c28';
const BONE = '#e6e0cc';
const EYE = '#f0ff40';
const fur = (x, y, z) => FUR[floor(hash(x, y, z) * 3)];
/** Fur grows past the edge of what it grows on, downwards. */
const shag = (v, w, y0, y1, d, zo = 0, keep = 0.5) => {
  v.cb(w, y0, y1, d, fur, 0, zo);
  for (let x = -w / 2 - 1; x <= w / 2; x++)
    for (let z = -(d >> 1) - 1 + zo; z <= (d >> 1) + zo; z++)
      for (let y = y0 - 1; y <= y1; y++)
        // in clumps of a few hairs, each hanging a little lower than the last
        if (
          !v.has(x, y, z) &&
          hash(x >> 1, (y + ((x >> 1) & 1) * 2) >> 2, z >> 1) > keep &&
          (y & 3) < 1 + hash(x >> 1, z >> 1) * 3
        )
          v.set(x, y, z, fur(x >> 1, y, z >> 1));
  return v;
};

// A huntress in the skin of the last one that hunted her. Its jaw still rests on her forehead
export function build(g, B) {
  g(
    'pel',
    shag(B(), 8, -2, 3, 6)
      .cb(10, 2, 2, 7, '#5a3c26')
      .box(-1, -5, 3, 0, 1, 3, '#5a3c26')
      .box(-4, 1, 4, -3, 2, 4, BONE)
      .box(2, 1, 4, 3, 2, 4, BONE),
  );
  const t = B().cb(8, 0, 4, 6, SKIN).cb(10, 4, 10, 6, SKIN).round(10, 4, 10, 6);
  shag(t, 14, 9, 12, 8, -1, 0.35);
  // a ridge from the neck down, the way it stands up when something is near
  for (let i = 0; i < 5; i++)
    for (let k = 0; k < 3 + (i > 1 && i < 4); k++)
      t.box(
        -1,
        3 + i * 2 + (k >> 1),
        -5 - k,
        0,
        3 + i * 2 + (k >> 1),
        -5 - k,
        k > 1 ? EYE : '#121214',
        k > 1 ? 2.5 : 0,
      );
  // bandages, and three lines that never healed and never went dark
  t.box(-4, 0, 3, 3, 2, 3, (x, y) => ((x + y) % 4 ? '#4c3c34' : '#2c221e'));
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 7; k++) t.set(-4 + i * 2 + (k >> 1), 10 - k, 3, EYE, k == 0 || k == 6 ? 1.2 : 3.2);
  g('tor', t);

  const h = B().cb(6, 0, 7, 7, '#2a1f1c').round(6, 0, 7, 7);
  h.box(-3, 1, 4, 2, 2, 4, SKIN)
    .box(-3, 4, 4, -2, 4, 4, EYE, 7)
    .box(1, 4, 4, 2, 4, 4, EYE, 7)
    .box(-2, 1, 4, -2, 1, 4, BONE)
    .box(1, 1, 4, 1, 1, 4, BONE);
  // the hood: the skull of a wolf, snout out over her brow
  for (let x = -6; x < 6; x++)
    for (let y = 5; y < 13; y++)
      for (let z = -7; z < 6; z++) {
        const q = hypot((x + 0.5) / 5.8, (y - 7) / 5.2, (z + 0.5) / 6.4);
        if (q < 1 && !(abs(x + 0.5) < 3.6 && y < 7 && z > -3)) h.set(x, y, z, fur(x, y, z));
      }
  h.cb(6, 7, 9, 7, fur, 0, 8)
    .round(6, 9, 9, 7, 8)
    .cb(4, 10, 10, 3, fur, 0, 5)
    .box(-1, 9, 11, 0, 9, 11, '#050506');
  for (const x of [-3, -1, 0, 2]) h.box(x, 5, 10, x, 6, 10, BONE);
  h.box(-3, 5, 7, -3, 6, 7, BONE).box(2, 5, 7, 2, 6, 7, BONE);
  h.box(-5, 9, 4, -4, 9, 5, EYE, 4).box(3, 9, 4, 4, 9, 5, EYE, 4);
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++)
      for (let k = 0; k < 3 - (i >> 1); k++)
        for (let z = -2; z < 0; z++)
          h.set(s > 0 ? 3 + k : -4 - k, 11 + i, z, z == -1 && k == 0 && i < 3 ? '#4a2c2c' : fur(k, i, z));
  // the rest of it hangs down beside her face
  for (let y = 5; y > -5; y--)
    for (const x of [-6, -5, 4, 5])
      if (hash(x, y, 7) > 0.12) h.box(x, y, -5 - (y < 0 ? 1 : 0), x, y, 0 - (y < 0 ? 1 : 0), fur);
  g('hd', h);

  g('ua', shag(B().cb(4, -8, 1, 4, SKIN), 6, -3, 3, 6, 0, 0.4));
  const f = B().cb(4, -4, 0, 4, SKIN);
  shag(f, 6, -9, -4, 6, 0, 0.45);
  // claws, as long as a hand
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 7; k++)
      f.set(
        -3 + i * 2,
        -10 - k,
        2 + (k > 1 ? 1 : 0) - (k > 4 ? 1 : 0),
        k > 3 ? EYE : BONE,
        k > 3 ? 2.6 : 0.1,
      );
  g('fa', f);
  g('th', shag(B(), 6, -8, 1, 6, 0, 0.55));
  g(
    'sh',
    shag(B().cb(4, -8, 0, 4, SKIN), 4, -6, 0, 5)
      .box(-3, -8, -3, 2, -7, 4, fur)
      .box(-3, -8, 5, -3, -8, 6, BONE)
      .box(-1, -8, 5, 0, -8, 6, BONE)
      .box(2, -8, 5, 2, -8, 6, BONE),
  );
  g('tail', shag(B(), 4, -4, 0, 4, 0, 0.4));
  g('tail2', shag(B(), 6, -4, 0, 5, 0, 0.4));
  g(
    'tail3',
    B()
      .cb(4, -4, 0, 4, (x, y, z) => (y < -2 ? '#8a8a70' : fur(x, y, z)))
      .cb(2, -6, -5, 2, '#b8b890'),
  );
  g(
    'pelt',
    B().box(-7, -5, -1, 6, 0, 0, (x, y, z) => (hash(x, y) > 0.95 ? undefined : z ? fur(x, y, z) : '#2c221e')),
  );
  g(
    'pelt2',
    B().box(-6, -7, -1, 5, 0, 0, (x, y, z) =>
      y < -2 && hash(x) * 5 < -y - 2 ? undefined : z ? fur(x, y, z) : '#2c221e',
    ),
  );
}
