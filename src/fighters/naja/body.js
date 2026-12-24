import { abs, hash, hypot, sin } from '../../core/math.js';

const INK = '#150f1c';
const DARK = '#241832';
const HIDE = '#3a2450';
const BONE = '#d8cdc4';
const HOT = '#ff6adc';
const HOOD = '#5c3a80';

const scales = (x, y, z) => ((x + z + (y >> 1) * 2 + 80) % 4 == 0 ? HIDE : hash(x, y, z) > 0.7 ? DARK : INK);

// An assassin under a cobra's hood. The face on the back of it is the friendlier one
export function build(g, B) {
  g('pel', B().cb(8, -2, 3, 6, INK).cb(8, 1, 3, 7, HIDE).round(8, 1, 3, 7).box(-1, 1, 4, 0, 3, 4, BONE));
  const t = B()
    .cb(6, 0, 3, 5, INK)
    .cb(8, 3, 6, 6, scales)
    .cb(10, 7, 11, 6, scales)
    .round(10, 7, 11, 6)
    .cb(4, 12, 12, 4, INK);
  // an eye that does not blink
  ['...##...', '..#..#..', '.#.##.#.', '#..##..#', '#..##..#', '.#.##.#.', '..#..#..', '...##...'].forEach(
    (r, j) => [...r].forEach((c, i) => c == '#' && t.set(i - 4, 11 - j, 3, HOT, 3)),
  );
  g('tor', t);

  const h = B().cb(6, 0, 7, 7, INK);
  // smooth mask: two slits that lean together, two fangs
  h.box(-4, 2, 4, 3, 8, 4, BONE, 0.35)
    .box(-3, 0, 4, 2, 1, 4, BONE, 0.35)
    .box(-2, -1, 4, 1, -1, 4, BONE, 0.35);
  h.box(-3, 5, 4, -3, 5, 4, HOT, 9).set(-2, 4, 4, HOT, 9).set(2, 5, 4, HOT, 9).set(1, 4, 4, HOT, 9);
  h.box(-2, 0, 5, -2, 1, 5, '#fff', 0.8).box(1, 0, 5, 1, 1, 5, '#fff', 0.8).box(-1, 6, 5, 0, 7, 5, HOT, 1.4);
  // the hood: narrow at the crown, widest at the jaw, and it curves forward round the face
  for (let y = -5; y < 13; y++) {
    const u = (y + 5) / 17,
      w = 3.6 + 9.4 * Math.max(0, sin(Math.min(1, u * 1.04) * 2.9)) * (u < 0.55 ? 1 : 1 - (u - 0.55) * 0.75);
    for (let x = -14; x < 14; x++) {
      const X = abs(x + 0.5);
      if (X > w) continue;
      const back = -4 + Math.round((X / 11) ** 2 * 5) + (y > 8 ? Math.round((y - 8) * 0.9) : 0);
      const edge = X > w - 1.1;
      // eye spots on the back, ribs on the inside
      const eye = hypot(X - 5, y - 4),
        rib = (y + 40) % 3 == 0 && X > 3;
      h.set(x, y, back - 1, ...(eye < 1.2 ? [INK, 0] : eye < 2.6 ? [HOT, 1.8] : [scales(x, y, 0), 0]));
      h.set(x, y, back, ...(edge ? [HOT, 1.1] : rib ? ['#4a2c66', 0.15] : [HOOD, 0.5]));
      if (edge) h.set(x, y, back + 1, HIDE);
    }
  }
  // the crown closes over the top
  for (let x = -4; x < 4; x++)
    for (let z = -4; z < 6; z++)
      if (hypot((x + 0.5) / 4.3, (z - 0.5) / 5.8) < 1) h.box(x, 8, z, x, z > 3 ? 8 : 9, z, scales);
  g('hd', h);
  g('tail', B().box(-1, -4, -1, 0, 0, 0, scales).box(-1, -2, -1, 0, -2, 0, HIDE));
  g('tip', B().box(-1, -4, -1, 0, 0, 0, HOT, 1.2).box(-1, -7, 0, 0, -5, 0, BONE));

  g('ua', B().cb(4, -8, 1, 4, INK).cb(6, -2, 2, 6, scales).round(6, -2, 2, 6).cb(4, -5, -5, 5, HIDE));
  g(
    'fa',
    B()
      .cb(4, -7, 0, 4, scales)
      .cb(5 + 1, -7, -4, 5, HIDE)
      .round(6, -7, -4, 5)
      .cb(4, -10, -8, 4, INK),
  );
  g('th', B().cb(4, -10, 1, 4, INK).cb(6, -4, 1, 6, scales).round(6, -4, 1, 6));
  g(
    'sh',
    B()
      .cb(4, -10, 0, 4, INK)
      .cb(4, -8, -2, 5, HIDE)
      .box(-1, -7, 2, 0, -3, 2, HOOD)
      .box(-2, -10, -2, 1, -9, 4, INK),
  );
  g(
    'cl',
    B().box(-3, -5, 0, 2, 0, 0, (x, y) =>
      y < -3 && (x + 9) % 3 == 0 ? undefined : y == -4 ? HOOD : scales(x, y, 0),
    ),
  );

  // a wavy knife, wet
  const w = B()
    .box(-1, -1, -5, 0, 0, 2, (x, y, z) => (z % 2 ? HIDE : INK))
    .box(-3, -1, 3, 2, 0, 3, BONE);
  for (let z = 4; z < 24; z++) {
    const c = Math.round(sin(z * 0.62) * 1.5),
      q = z > 19 ? 1 : 2;
    for (let x = -q; x < q; x++)
      w.set(x + c, 0, z, x == -q || x == q - 1 ? HOT : '#4a3a5c', x == -q || x == q - 1 ? 2 : 0);
  }
  g('wpn', w);
}
