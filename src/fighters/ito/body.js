import { abs, hash } from '../../core/math.js';

const SILK = '#1b1018';
const SILK2 = '#281722';
const SHELL = '#130b11';
const BONE = '#ecdfe0';
const ROSE = '#ff6a98';
const HAIR = '#0e080c';

const silk = (x, y, z) => (hash(x, y, z) > 0.76 ? SILK2 : SILK);
const shell = (x, y, z) => (hash(x, y, z) > 0.8 ? '#24141f' : SHELL);

/** One spider's leg, going out along x: up, over, and down to a point. */
export function legVox(v, k = 1, dull = 0) {
  const go = (x0, y0, x1, y1, w0, w1) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        w = w0 + (w1 - w0) * u,
        cx = x0 + (x1 - x0) * u,
        cy = y0 + (y1 - y0) * u;
      for (let a = -Math.ceil(w); a < Math.ceil(w); a++)
        for (let z = -Math.ceil(w); z < Math.ceil(w); z++)
          v.set(
            Math.round(cx),
            Math.round(cy + a),
            z,
            ...(u > 0.94 ? [ROSE, 3] : i % 11 == 6 && i > dull + 2 ? [ROSE, 0.9] : [shell(i, a, z), 0]),
          );
    }
  };
  go(0, 0, 13 * k, 13 * k, 1.6, 1.2);
  go(13 * k, 13 * k, 25 * k, 6 * k, 1.2, 1);
  go(25 * k, 6 * k, 31 * k, -13 * k, 1, 0.5);
  return v;
}

// A seamstress. What she was wearing underneath turned out to be more arms
export function build(g, B) {
  const p = B()
    .cb(9 + 1, -4, 3, 7, silk)
    .round(10, -4, 3, 7)
    .cb(10, 1, 3, 8, '#7a2444')
    .round(10, 1, 3, 8);
  // the knot of the sash, which is not a knot
  for (let x = -7; x < 7; x++)
    for (let y = -8; y < 6; y++)
      for (let z = -19; z < -4; z++) {
        const q = Math.hypot((x + 0.5) / 6.6, (y + 1) / 6.4, (z + 11.5) / 7.4);
        if (q > 1 || q < 0.72) continue;
        const Y = y + 1,
          mark = abs(x + 0.5) < abs(Y) * 0.62 + 0.8 && abs(Y) < 5.2 && z < -11;
        p.set(x, y, z, ...(mark ? [ROSE, 2.6] : [shell(x, y, z), 0]));
      }
  g('pel', p);
  const t = B()
    .cb(8, 0, 4, 6, silk)
    .cb(11 + 1, 5, 12, 7, silk)
    .round(12, 5, 12, 7);
  // the collar of a kimono, crossed the way it is crossed for the dead
  for (let y = 2; y < 13; y++) {
    const x = Math.round((y - 4) * 0.5);
    t.box(x, y, 4, x, y, 4, BONE).box(-1 - x, y, 4, -1 - x, y, 4, BONE);
  }
  // on the chest, where others would wear a family crest
  for (const [y, m] of ['#....#', '.#..#.', '..##..', '#.##.#', '.####.', '#.##.#', '..##..'].entries())
    [...m].forEach((q, x) => q == '#' && t.set(x - 3, 11 - y, 5, ROSE, 2.6));
  t.cb(10, 0, 1, 7, '#7a2444').box(-1, 0, 4, 0, 1, 4, ROSE, 2);
  g('tor', t);

  const h = B().cb(8, 0, 9, 8, HAIR).round(8, 0, 9, 8).cb(10, 3, 8, 6, HAIR, 0, -1);
  // porcelain, and more eyes than it was made with
  h.box(-3, 0, 4, 2, 6, 4, BONE, 0.1).box(-2, -1, 4, 1, -1, 4, BONE, 0.1);
  h.box(-3, 3, 5, -2, 3, 5, ROSE, 8).box(1, 3, 5, 2, 3, 5, ROSE, 8);
  h.set(-2, 5, 5, ROSE, 7).set(1, 5, 5, ROSE, 7).set(-3, 6, 5, ROSE, 5).set(2, 6, 5, ROSE, 5);
  h.box(-1, 0, 5, 0, 0, 5, '#a02848');
  h.box(-4, 7, 3, 3, 9, 4, HAIR);
  // two needles through the hair
  for (let i = -7; i < 8; i++) h.set(i, 9 + Math.round(i * 0.4), -3, i > 5 ? ROSE : BONE, i > 5 ? 4 : 0);
  for (let i = -7; i < 8; i++) h.set(i, 9 - Math.round(i * 0.4), -4, i < -5 ? ROSE : BONE, i < -5 ? 4 : 0);
  h.cb(6, 8, 12, 6, HAIR, 0, -3).round(6, 8, 12, 6, -3);
  g('hd', h);
  g(
    'mane',
    B()
      .box(-2, -5, -1, 1, 0, 1, HAIR)
      .box(-2, -4, 0, 1, -4, 1, (x, y, z) => (hash(x, z) > 0.4 ? '#7a2444' : HAIR)),
  );
  g('mane2', B().box(-1, -5, -1, 0, 0, 0, HAIR).box(-1, -5, 0, 0, -5, 0, ROSE, 1.6));
  g('leg', legVox(B()));
  g('ua', B().cb(4, -8, 1, 5, silk).cb(6, -3, 1, 6, silk).round(6, -3, 1, 6));
  // sleeves too long for sewing
  g(
    'fa',
    B()
      .cb(6, -7, 0, 6, silk)
      .cb(8, -8, -3, 7, (x, y, z) => (y == -8 ? '#7a2444' : silk(x, y, z)))
      .round(8, -8, -3, 7)
      .cb(2, -11, -8, 2, BONE)
      .box(-2, -12, 0, -2, -9, 0, BONE)
      .box(1, -12, 0, 1, -9, 0, BONE),
  );
  g('th', B().cb(6, -10, 1, 6, silk).round(6, -10, 1, 6));
  g(
    'sh',
    B()
      .cb(4, -8, 0, 5, silk)
      .cb(4, -5, -5, 5, ROSE, 1)
      .cb(4, -11, -9, 4, SHELL)
      .box(-2, -11, 2, 1, -10, 4, SHELL),
  );
  g(
    'cl',
    B().box(-4, -5, 0, 3, 0, 0, (x, y) => (abs(x + 0.5) > 3 ? '#7a2444' : silk(x, y, 1))),
  );
}
