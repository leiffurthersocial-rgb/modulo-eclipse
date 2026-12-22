import { PI, abs, atan2, cos, floor, hash, hypot, noise, pick, sin, vec3 } from '../core/math.js';
import { scene } from '../render/renderer.js';
import { SUN } from '../render/uniforms.js';
import { Vox, mesh, voxMat } from '../render/voxels.js';

export const braziers = [];
export const pillars = [];
export let brokenRing;
export let gate;
export const isles = [];

{
  // The island, gate, pillars and the broken ring round the eclipse
  const st = voxMat(0.5, { rough: 0.85 }),
    st2 = voxMat(0.25, { rough: 0.8 });
  const r = new Vox();
  for (let x = -31; x < 31; x++)
    for (let z = -31; z < 31; z++) {
      const d = hypot(x + 0.5, z + 0.5),
        n = noise(x * 0.16 + 9, z * 0.16 + 4);
      if (d > 28.5 + n * 3) continue;
      const dep = floor((1 - d / 32) ** 0.75 * 20 * (0.55 + n * 0.8) + hash(x, z) * 2.2) + 1,
        top = d > 25.4 ? (hash(floor(x / 3), floor(z / 3)) > 0.55 ? -1 : -2) : -3;
      for (let y = top; y >= top - dep; y--)
        if (y > top - 2 || y < top - dep + 4 || d > 18)
          r.set(
            x,
            y,
            z,
            y === top ? (n > 0.55 ? '#5b4c4a' : '#4d4450') : pick(['#3a2b36', '#43303a', '#33262f']),
          );
    }
  scene.add(mesh(r.geo(0.5), st, 0));
  const pil = (h, broken) => {
    const p = new Vox();
    p.cb(8, 0, 1, 8, '#6d5f60').cb(6, 2, 3, 6, '#857468');
    for (let y = 4; y < h; y++)
      p.cb(4, y, y, 4, (x, yy, z) =>
        broken && y > h - 5 && hash(x, y, z) > (h - y) / 5 ? undefined : y % 7 == 0 ? '#8d7a70' : '#655a60',
      );
    if (!broken) {
      p.cb(6, h, h + 1, 6, '#857468').cb(8, h + 2, h + 2, 8, '#6d5f60');
    }
    p.g = p.geo(0.25);
    p.h = h * 0.25;
    return p;
  };
  const G = [pil(24), pil(15, 1), pil(19, 1), pil(28)];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2 + 0.31;
    if (abs(a - PI * 1.5) < 0.35) continue;
    const V = G[[0, 1, 3, 2, 0, 1, 2, 3, 1, 0][i]],
      o = mesh(V.g, st2, 1);
    o.position.set(cos(a) * 13.7, -0.75, sin(a) * 13.7);
    o.rotation.y = -a + hash(i) * 0.2;
    scene.add(o);
    pillars.push({ o, V, x: o.position.x, z: o.position.z, h: V.h, up: true });
  }
  const br = new Vox();
  br.cb(6, 0, 0, 6, '#3a2b30')
    .cb(2, 1, 5, 2, '#3a2b30')
    .cb(6, 6, 6, 6, '#4c383a')
    .cb(8, 7, 8, 8, (x, y, z) => (abs(x + 0.5) > 3 || abs(z + 0.5) > 3 ? '#5c4442' : ['#ff8a30', 3]));
  const bg = br.geo(0.14);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * PI * 2 + 0.0,
      o = mesh(bg, st2);
    o.position.set(cos(a) * 12.1, 0, sin(a) * 12.1);
    scene.add(o);
    const b = vec3(o.position.x, 1.35, o.position.z);
    b.o = o;
    b.s = (i + 3) % 6;
    braziers.push(b);
  }
  const t = new Vox();
  for (const s of [-1, 1]) {
    t.box(s * 17 - 2, 0, -2, s * 17 + 1, 33, 1, (x, y, z) =>
      y < 4 ? '#33262b' : hash(x, y >> 1, z) > 0.93 ? '#7c2a24' : '#a8362b',
    );
  }
  t.box(-21, 24, -1, 20, 26, 0, '#8e2d26');
  for (let x = -26; x < 26; x++) {
    const up = floor((abs(x + 0.5) / 26) ** 2.6 * 5);
    t.box(x, 33 + up, -3, x, 35 + up, 2, '#a8362b');
    t.box(x, 36 + up, -4, x, 36 + up, 3, '#2c2027');
  }
  t.box(-2, 27, -1, 1, 32, 0, (x, y) => ['#ffb25e', y % 2 ? 1.6 : 0.8]);
  const go = mesh(t.geo(0.25), st2);
  go.position.set(1.4, -0.75, -14.6);
  scene.add(go);
  gate = { o: go, V: t, x: 1.4, z: -14.6, h: 9, up: true };
  const rg = new Vox();
  for (let x = -24; x < 24; x++)
    for (let y = -24; y < 24; y++) {
      const d = hypot(x + 0.5, y + 0.5),
        a = atan2(y, x);
      if (d < 19 || d > 23.4) continue;
      const g = (((a + PI) / (2 * PI)) * 11) % 1;
      if (g > 0.84 || (floor(((a + PI) / (2 * PI)) * 11) == 6 && g > 0.3)) continue;
      for (let z = -1; z < 2; z++)
        if (hash(x, y, z) > 0.05)
          rg.set(
            x,
            y,
            z,
            abs(d - 21.2) < 0.7 && z == 1 ? '#ffc890' : pick(['#4a3844', '#554250', '#3f303b']),
            abs(d - 21.2) < 0.7 && z == 1 ? 1.4 : 0,
          );
    }
  brokenRing = mesh(rg.geo(0.85), voxMat(0.85, { rough: 0.9 }));
  brokenRing.castShadow = false;
  brokenRing.position.copy(SUN).multiplyScalar(78);
  brokenRing.lookAt(0, 2, 0);
  scene.add(brokenRing);
  for (let k = 0; k < 7; k++) {
    const f = new Vox(),
      R = 4 + floor(hash(k, 5) * 5);
    for (let x = -R; x < R; x++)
      for (let z = -R; z < R; z++) {
        const d = hypot(x + 0.5, z + 0.5);
        if (d > R) continue;
        const n = floor((R - d) * (1 + hash(x, z)));
        for (let y = 0; y >= -n; y--) f.set(x, y, z, y == 0 ? '#5b4c4a' : '#3a2b36');
      }
    if (k % 2) f.cb(4, 1, 7 + k, 4, '#655a60');
    const o = mesh(f.geo(0.6), st, 1),
      a = PI * 1.5 + (k - 3) * 0.42;
    o.castShadow = false;
    o.position.set(cos(a) * (26 + hash(k) * 26), -3 + hash(k, 2) * 10, sin(a) * (26 + hash(k) * 26));
    o.by = o.position.y;
    scene.add(o);
    isles.push(o);
  }
}
