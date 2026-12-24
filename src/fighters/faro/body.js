import { dieVox } from '../../fx/dice.js';
import { abs, hash } from '../../core/math.js';

const COAT = '#101a17';
const COAT2 = '#17251f';
const VEST = '#0c4a30';
const IVORY = '#e9e2cc';
const JADE = '#4dffa0';
const BLACK = '#0b0f0e';

const coat = (x, y, z) => (hash(x, y, z) > 0.78 ? COAT2 : COAT);

// The house, in its working clothes
export function build(g, B) {
  g(
    'pel',
    B().cb(8, -3, 3, 6, coat).round(8, -3, 3, 6).cb(10, 1, 2, 7, BLACK).box(-1, 1, 4, 0, 2, 4, JADE, 2),
  );
  const t = B()
    .cb(8, 0, 4, 6, (x, y, z) => (z > 1 && abs(x + 0.5) < 3 ? VEST : coat(x, y, z)))
    .cb(12, 5, 12, 7, (x, y, z) => (z > 2 && abs(x + 0.5) < 1 + (y - 4) * 0.4 ? VEST : coat(x, y, z)))
    .round(12, 5, 12, 7);
  // buttons, lapels, and a row of light along the edge of them
  for (let y = 1; y < 12; y += 3) t.box(-1, y, 4, 0, y, 4, IVORY, 0.2);
  for (let y = 4; y < 13; y++)
    for (const s of [-1, 1]) {
      const x = Math.round(s * (1.4 + (y - 4) * 0.42) - 0.5);
      t.box(x, y, 4, x, y, 4, JADE, 1.8);
    }
  t.cb(14, 11, 13, 6, coat).round(14, 11, 13, 6);
  // the collar: seven cards, held open behind the head
  for (let i = -3; i <= 3; i++) {
    const w = i * 0.36;
    for (let l = 5; l < 24; l++)
      for (let k = -4; k <= 4; k++) {
        const x = Math.round(Math.sin(w) * l + Math.cos(w) * k),
          y = Math.round(10 + Math.cos(w) * l - Math.sin(w) * k),
          z = -6 - (((i + 4) % 2) + (abs(i) > 1 ? 1 : 0)),
          rim = abs(k) == 4 || l == 23,
          dot = l > 14 && l < 18 && abs(k) < 2;
        t.set(
          x,
          y,
          z,
          ...(rim ? [JADE, 1.5] : dot ? [i % 2 ? JADE : '#0d5a38', i % 2 ? 2.4 : 0.4] : ['#13211c', 0]),
        );
      }
  }
  g('tor', t);
  g('hd', B().cb(4, -1, 1, 4, BLACK).box(-3, -1, 2, 2, 0, 3, IVORY).box(-1, -2, 3, 0, 0, 4, JADE, 2));
  g('die', dieVox(B(), 14));
  g('ua', B().cb(5, -8, 1, 5, coat).cb(7, -1, 2, 7, COAT2).round(7, -1, 2, 7));
  g(
    'fa',
    B()
      .cb(4, -6, 0, 4, coat)
      .cb(6, -7, -5, 6, IVORY)
      .round(6, -7, -5, 6)
      .box(2, -6, 0, 2, -6, 0, JADE, 3)
      .cb(4, -10, -8, 3, BLACK),
  );
  g('th', B().cb(6, -11, 1, 6, coat).round(6, -11, 1, 6));
  g(
    'sh',
    B()
      .cb(5 + 1, -8, 0, 5, coat)
      .cb(6, -12, -9, 5, BLACK)
      .box(-3, -12, 2, 2, -10, 5, BLACK)
      .box(-3, -10, 2, 2, -10, 2, IVORY),
  );
  g(
    'cl',
    B().box(-3, -5, 0, 2, 0, 0, (x, y) =>
      x == -3 || x == 2 ? (y == -5 ? undefined : '#1f7a4c') : coat(x, y, 3),
    ),
  );
  // a croupier's stick, with something on the end that would like to be rolled
  const w = B()
    .box(-1, -1, -6, 0, 0, 22, (x, y, z) => (z % 7 == 0 ? IVORY : BLACK))
    .box(-2, -2, -8, 1, 1, -7, IVORY);
  for (let x = -3; x < 3; x++)
    for (let y = -3; y < 3; y++)
      for (let z = 23; z < 29; z++) {
        const m = (x == -3 || x == 2) + (y == -3 || y == 2) + (z == 23 || z == 28);
        if (m && m < 3) w.set(x, y, z, ...(m == 1 && (x + y + z) % 3 == 0 ? [JADE, 4] : ['#123226', 0.2]));
      }
  g('wpn', w);
}
