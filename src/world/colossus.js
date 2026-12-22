import { PI, abs, floor, hash, hypot, noise, vec3 } from '../core/math.js';
import { scene } from '../render/renderer.js';
import { Vox, mesh, voxMat } from '../render/voxels.js';
import { arena } from './arenas.js';
// The one who lives under the arena: a head and shoulders behind the rim, and two hands. It wears the place it is in.

const LOOK = {
  temple: { stone: ['#5b4c4a', '#6d5f60', '#4d4450'], trim: '#a8362b', light: '#ffb25e' },
  lake: { stone: ['#6d8296', '#8fb3cb', '#5a7b98'], trim: '#e8f2f8', light: '#bff0ff' },
  forge: { stone: ['#2c262c', '#383038', '#241f25'], trim: '#6a5648', light: '#ff8a30' },
  garden: { stone: ['#5a5e58', '#6a6f68', '#4a4438'], trim: '#3f7a4c', light: '#a8ffb0' },
};
const made = {};

function build(k) {
  const L = LOOK[k] || LOOK.temple,
    rock = (x, y, z) => L.stone[floor(hash(x >> 1, y >> 1, z >> 1) * 3) % 3],
    veins = (x, y, z) => (noise(x * 0.22 + 5, y * 0.2 + z * 0.17) > 0.79 ? [L.light, 1.1] : rock(x, y, z)),
    // Rounded blocks, hollow inside
    lump = (v, cx, cy, cz, rx, ry, rz, c = veins, e = 4) => {
      for (let x = -rx; x < rx; x++)
        for (let y = -ry; y < ry; y++)
          for (let z = -rz; z < rz; z++) {
            const q = abs((x + 0.5) / rx) ** e + abs((y + 0.5) / ry) ** e + abs((z + 0.5) / rz) ** e;
            if (q < 1 && q > 0.35) v.box(cx + x, cy + y, cz + z, cx + x, cy + y, cz + z, c);
          }
      return v;
    };
  const head = new Vox();
  lump(head, 0, 0, 0, 9, 10, 8);
  // A heavy brow, a nose guard, and small eyes far back in the dark under it
  head.box(-9, 2, 6, 8, 5, 11, rock).box(-2, -4, 7, 1, 3, 11, rock).box(-9, -2, 6, 8, 1, 7, '#0c0a0e');
  // jaw plates like the bars of a helmet, lit from inside
  head.box(-7, -9, 5, 6, -4, 7, () => [L.light, 1.4]);
  for (let x = -8; x < 8; x += 3)
    head.box(x, -11 - (x === -2 || x === 1 ? 2 : 0), 5, x + 1, -3, 9, () => L.trim);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = s > 0 ? 3 + i : -4 - i;
      head.box(x, i > 1 ? 0 : -1, 8, x, i > 1 ? 1 : 0, 8, () => [L.light, 6]);
    }
    // horns, or antlers, or roots: they go up and in
    for (let i = 0; i < 26; i++) {
      const w = i < 9 ? 2 : i < 18 ? 1 : 0,
        X = floor(s * (9 + 9 * Math.sin((i / 25) * PI * 0.8))),
        Y = 4 + floor(i * 0.95);
      head.box(X - w, Y, -2 - w, X + w, Y + 1, w - 1, i % 6 ? L.trim : L.stone[1]);
    }
  }
  const body = new Vox();
  lump(body, 0, -14, -3, 26, 13, 11);
  for (const s of [-1, 1]) lump(body, s * 25, -7, -3, 11, 11, 10);
  for (let x = -20; x < 20; x++)
    if (hash(x, 3) > 0.3)
      body.box(x, -14, 8, x, -6 + floor(abs(x) * 0.2), 8, hash(x) > 0.8 ? [L.light, 1.6] : L.trim);
  const fist = new Vox();
  lump(fist, 0, 0, 0, 9, 8, 9);
  for (let i = 0; i < 4; i++) fist.box(-9 + i * 5, -5, 8, -6 + i * 5, 4, 11, veins);
  fist.box(-10, 7, -7, 9, 9, 6, L.trim);
  for (let y = 10; y < 84; y++) lumpRing(fist, y, veins);
  const mat = voxMat(0.34, { rough: 0.85, rim: '#000000' });
  mat.u.uDisC.value.set(L.light).multiplyScalar(0.35);
  const o = {
    mat,
    head: mesh(head.geo(0.34), mat),
    body: mesh(body.geo(0.34), mat),
    hands: [0, 1].map(() => mesh(fist.geo(0.24), mat)),
  };
  for (const q of [o.head, o.body, ...o.hands]) {
    q.visible = false;
    scene.add(q);
  }
  return o;
}
function lumpRing(v, y, c) {
  const r = 5 + (y % 9 < 2 ? 1 : 0);
  for (let x = -r; x < r; x++)
    for (let z = -r; z < r; z++) {
      const q = hypot(x + 0.5, z + 0.5);
      if (q < r && q > r - 2.2) v.box(x, y, z, x, y, z, c);
    }
}

export const REST = [vec3(-8.6, 3, -11.5), vec3(8.6, 3, -11.5)];

/** The colossus of this arena, hidden until something raises it. */
export function colossus() {
  const o = (made[arena] ??= build(arena));
  o.mat.u.uDis.value = 0;
  return o;
}

export function hideColossus() {
  for (const k in made) for (const q of [made[k].head, made[k].body, ...made[k].hands]) q.visible = false;
}
