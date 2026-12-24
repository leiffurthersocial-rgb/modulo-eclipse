import { abs, atan2, hash, hypot, sin } from '../../core/math.js';

const INK = '#0c0c11';
const WASH = '#23232b';
const GREY = '#3c3b42';
const PAPER = '#d9cdb4';
const PAPER2 = '#bdb096';
const SEAL = '#c8301c';
const SKIN = '#8e8272';

// Cloth that was dipped: paper above, ink below, and the ink is still climbing
const dipped = (top, bottom) => (x, y, z) => {
  const u = (y - bottom) / (top - bottom) + (hash(x, z) - 0.5) * 0.35;
  return u > 0.62 ? (hash(x, y, z) > 0.8 ? PAPER2 : PAPER) : u > 0.42 ? GREY : INK;
};

// Sleeves that went all the way in, once
const sleeve = (top) => (x, y, z) => (y >= top ? GREY : hash(x, y, z) > 0.82 ? WASH : '#1a181c');

export function build(g, B) {
  g(
    'pel',
    B()
      .cb(9 + 1, -5, 3, 7, (x, y) => (y > 1 ? GREY : hash(x, y) > 0.7 ? WASH : INK))
      .round(10, -5, 3, 7),
  );
  const t = B()
    .cb(8, 0, 4, 6, WASH)
    .cb(12, 4, 11, 7, (x, y, z) => (hash(x, y, z) > 0.75 ? WASH : INK))
    .round(12, 4, 11, 7);
  // one breath, one circle, and it does not close
  for (let x = -5; x < 5; x++)
    for (let y = 1; y < 11; y++) {
      const q = hypot(x + 0.5, y - 5.5),
        w = atan2(y - 5.5, x + 0.5),
        thick = 1.6 - abs(sin(w * 0.5 + 0.7)) * 0.7;
      if (abs(q - 3.3) < thick * 0.6 && !(w > 0.5 && w < 1.15)) t.set(x, y, 4, '#fff2dc', 3);
    }
  // the roll of paper on the back
  for (let x = -11; x < 11; x++)
    for (let y = -3; y < 3; y++)
      for (let z = -3; z < 3; z++)
        if (hypot(y + 0.5, z + 0.5) < (abs(x + 0.5) > 9 ? 1.6 : 3))
          t.set(x, y + 9, z - 7, abs(x + 0.5) > 9 ? GREY : x == -5 || x == 4 ? INK : PAPER);
  t.box(-2, 7, -11, 1, 10, -11, SEAL, 1.6).box(-1, 8, -12, 0, 9, -12, PAPER, 0.6);
  g('tor', t);

  const h = B().cb(6, 0, 7, 6, SKIN).round(6, 0, 7, 6);
  // a sheet of paper for a face, and what somebody painted on it
  h.box(-3, 0, 3, 2, 8, 3, PAPER, 0.3)
    .box(-3, 5, 4, -1, 5, 4, INK)
    .box(0, 5, 4, 2, 5, 4, INK)
    .box(-2, 4, 4, -2, 4, 4, '#fff2dc', 6)
    .box(1, 4, 4, 1, 4, 4, '#fff2dc', 6)
    .box(-1, 1, 4, 0, 1, 4, SEAL)
    .box(0, 7, 4, 0, 8, 4, SEAL, 1);
  // hair like the head of a brush: bound, full, and drawn to a point
  h.cb(8, 5, 8, 7, INK, 0, -1).cb(6, 9, 10, 6, SEAL, 0, -1);
  for (let y = 11; y < 27; y++) {
    const u = (y - 11) / 16,
      r = 4.4 * Math.sqrt(Math.max(0, sin((0.28 + u * 0.72) * Math.PI))) * (1 - u * 0.35);
    for (let x = -5; x < 5; x++)
      for (let z = -5; z < 5; z++)
        if (hypot(x + 0.5, z + 0.5) < r)
          h.set(x, y, z - 1 - Math.round(u * u * 5), hash(x, y, z) > 0.8 ? WASH : INK);
  }
  h.box(-4, -5, -4, -4, 5, -2, INK).box(3, -5, -4, 3, 5, -2, INK);
  g('hd', h);

  g('ua', B().cb(4, -8, 1, 4, INK).cb(8, -6, 2, 7, sleeve(2)).round(8, -6, 2, 7));
  g('fa', B().cb(8, -5, 0, 8, sleeve(0)).round(8, -5, 0, 8).cb(4, -8, -5, 4, SKIN).cb(4, -10, -8, 4, INK));
  g(
    'slv',
    B().box(-4, -4, -1, 3, 0, 0, (x, y) => (hash(x, y) > 0.7 ? WASH : INK)),
  );
  g('th', B().cb(4, -10, 1, 4, INK).cb(8, -9, 1, 7, WASH).round(8, -9, 1, 7));
  g(
    'sh',
    B()
      .cb(7 + 1, -6, 0, 7, (x, y, z) => (y < -4 ? INK : hash(x, y, z) > 0.8 ? GREY : WASH))
      .cb(4, -9, -6, 4, PAPER2)
      .box(-2, -10, -2, 1, -10, 4, INK),
  );
  g('cl', B().box(-4, -5, 0, 3, 0, 0, dipped(3, -7)));

  // a brush as tall as its owner
  const w = B().box(-1, -1, -22, 0, 0, 16, (x, y, z) => ((z + 60) % 9 == 0 ? '#8a6a3c' : '#4a2f22'));
  w.box(-2, -2, 17, 1, 1, 20, SEAL, 1.6).box(-1, -1, -25, 0, 0, -23, GREY);
  for (let z = 21; z < 38; z++) {
    const u = (z - 21) / 17,
      r = 3.6 * Math.sqrt(sin((0.25 + u * 0.75) * Math.PI) + 0.02) * (u > 0.6 ? 1 - (u - 0.6) * 1.3 : 1);
    for (let x = -4; x < 4; x++)
      for (let y = -4; y < 4; y++)
        if (hypot(x + 0.5, y + 0.5) < r) w.set(x, y, z, u < 0.25 ? PAPER : hash(x, y, z) > 0.85 ? GREY : INK);
  }
  g('wpn', w);
}
