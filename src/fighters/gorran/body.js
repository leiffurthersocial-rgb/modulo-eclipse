import { abs, hash } from '../../core/math.js';

const SKIN = '#524e5a';
const SKIN2 = '#45414d';
const RAG = '#1c1a22';
const RAG2 = '#29252f';
const IRON = '#70748a';
const IRON2 = '#3a3c4a';
const SHINE = '#b9bfd2';
const WOOD = '#8a5a34';
const WOOD2 = '#6b4326';
const GLOW = '#8a7cff';

const skin = (x, y, z) => (hash(x, y, z) > 0.7 ? SKIN2 : SKIN);
const rag = (x, y, z) => (hash(x, y, z) > 0.7 ? RAG2 : RAG);

/** One link, standing up. `flat` turns it a quarter. */
export const linkVox = (v, flat, s = 1, c = IRON) => {
  for (let u = -2 * s; u < 2 * s; u++)
    for (let y = -5 * s; y <= 0; y++) {
      if (abs(u + 0.5) < s && y < -s && y > -4 * s) continue;
      for (let k = -s; k < s; k++) v.set(flat ? k : u, y, flat ? u : k, hash(u, y, k) > 0.75 ? IRON2 : c);
    }
  return v;
};

/** Chain wound round a limb: slanting rows of light and dark. */
const wound = (x, y, z) => ((x + y * 2 + z + 60) % 6 < 3 ? ((x + z + 40) % 3 ? IRON : SHINE) : IRON2);

// Whoever built the cage measured twice and it was still not enough
export function build(g, B) {
  g('pel', B().cb(14, -5, 3, 10, rag).round(14, -5, 3, 10).cb(16, 1, 3, 12, wound).round(16, 1, 3, 12));
  const t = B().cb(14, 0, 4, 10, skin).cb(20, 5, 14, 13, skin).round(20, 5, 14, 13).cb(16, 8, 15, 14, skin);
  // two chains, crossed over the chest and the back
  for (let y = 0; y < 14; y++)
    for (const s of [-1, 1]) {
      const m = s * (y - 6) * 0.95;
      for (let k = -2; k < 2; k++) {
        const x = Math.round(m + k),
          c = (y + k + 20) % 4 < 2 ? IRON : SHINE;
        if (abs(x) > 9) continue;
        t.box(x, y, 7, x, y, 7, c).box(x, y, -8, x, y, -7, c);
      }
    }
  // the beam he was made to carry, still across his shoulders. One end of it has been broken off
  t.box(-23, 13, -11, 15, 17, -7, (x, y, z) => {
    if (x > 11 && hash(x, y, z) > 1.9 - x * 0.1) return undefined;
    return (y + (x >> 3)) % 3 == 0 ? WOOD2 : WOOD;
  });
  for (const x of [-22, -10, 8]) t.box(x, 12, -12, x + 1, 18, -6, IRON);
  // letters burnt into it. They still are
  for (const x of [-19, -17, -14]) t.box(x, 14, -6, x, 16, -6, GLOW, 3);
  g('tor', t);

  const h = B()
    .cb(10, 0, 9, 10, skin)
    .round(10, 0, 9, 10)
    .cb(10, 9, 10, 8, RAG)
    // an iron muzzle, and bars across it
    .cb(12, -3, 3, 12, IRON2, 0, 1)
    .round(12, -3, 3, 12, 1);
  for (let x = -5; x < 5; x += 2) h.box(x, -2, 7, x, 3, 7, SHINE);
  h.box(-1, 3, 6, 0, 10, 6, IRON).box(-6, 5, -5, 5, 5, 5, (x, y, z) =>
    abs(x + 0.5) > 5 || z > 4 || z < -4 ? IRON2 : undefined,
  );
  h.box(-4, 6, 5, -2, 7, 5, GLOW, 8).box(1, 6, 5, 3, 7, 5, GLOW, 8);
  g('hd', h);
  // a lock. Nobody has the key, and soon nobody will need one
  g(
    'lock',
    B()
      .box(-3, -3, 0, 2, 1, 2, (x, y) => (abs(x + 0.5) > 2 || y == -3 || y == 1 ? IRON : IRON2))
      .box(-1, -2, 3, 0, 0, 3, GLOW, 2.5)
      .box(-2, 2, 1, -2, 4, 1, IRON)
      .box(1, 2, 1, 1, 4, 1, IRON)
      .box(-2, 5, 1, 1, 5, 1, IRON),
  );
  // the one over the heart was made by somebody who was afraid
  g(
    'lock2',
    B()
      .box(-4, -5, 0, 3, 2, 2, (x, y) => (abs(x + 0.5) > 3 || y == -5 || y == 2 ? SHINE : IRON2))
      .box(-1, -3, 3, 0, 0, 3, GLOW, 8)
      .box(-2, -1, 3, 1, 0, 3, GLOW, 8)
      .box(-3, 3, 1, -3, 6, 1, IRON)
      .box(2, 3, 1, 2, 6, 1, IRON)
      .box(-3, 7, 1, 2, 7, 1, IRON),
  );
  g('ua', B().cb(10, -9, 2, 10, skin).round(10, -9, 2, 10).cb(12, -4, 0, 11, wound).round(12, -4, 0, 11));
  g(
    'fa',
    B()
      .cb(10, -7, 0, 10, wound)
      .round(10, -7, 0, 10)
      .cb(12, -8, -6, 12, IRON2)
      .round(12, -8, -6, 12)
      .cb(8, -13, -9, 8, skin)
      .box(-6, -7, 5, -4, -7, 6, SHINE)
      .box(3, -7, 5, 5, -7, 6, SHINE),
  );
  g('th', B().cb(10, -9, 1, 10, rag).round(10, -9, 1, 10));
  g(
    'sh',
    B()
      .cb(9 + 1, -6, 0, 9, (x, y, z) => (y < -3 ? skin(x, y, z) : rag(x, y, z)))
      .cb(12, -6, -4, 11, IRON2)
      .round(12, -6, -4, 11)
      .cb(10, -9, -7, 10, skin)
      .box(-5, -9, 5, 4, -8, 7, skin),
  );
  g('link', linkVox(B(), false));
  g('link2', linkVox(B(), true));
  g(
    'cl',
    B().box(-5, -5, 0, 4, 0, 0, (x, y) => (y == -5 && hash(x) > 0.5 ? undefined : rag(x, y, 2))),
  );
  // what he was tied to. He kept it
  const w = linkVox(B(), false);
  for (let x = -5; x < 5; x++)
    for (let y = -15; y < -5; y++)
      for (let z = -5; z < 5; z++) {
        const m = (abs(x + 0.5) > 4) + (abs(y + 10.5) > 4) + (abs(z + 0.5) > 4);
        if (!m || m == 3) continue;
        const cross = abs(x + 0.5) < 1 || abs(y + 10.5) < 1 || abs(z + 0.5) < 1;
        w.set(x, y, z, ...(m == 2 ? [SHINE, 0] : cross ? [GLOW, 2.2] : [IRON2, 0]));
      }
  g('ball', w);
}
