import { abs, hash, hypot, min, noise, vec3 } from '../core/math.js';
import { scene } from '../render/renderer.js';
import { Vox, mesh, voxMat } from '../render/voxels.js';
// Doors cut into the air. What goes in at one comes out at another.
const EDGE = '#e25cff';
const geo = (() => {
  const v = new Vox();
  for (let x = -13; x < 13; x++)
    for (let y = -19; y < 19; y++) {
      const X = (x + 0.5) / 11,
        Y = (y + 0.5) / 17,
        // torn, not drawn
        r = hypot(X, Y) + (noise(x * 0.5 + 30, y * 0.5 + 30) - 0.5) * 0.24;
      if (r > 1.06) continue;
      if (r > 0.86) v.set(x, y, 0, r > 0.96 ? EDGE : '#ffd6ff', r > 0.96 ? 2.6 : 3.4);
      else {
        // somewhere else: dark, with lights a long way off
        const h = hash(x, y);
        v.set(x, y, 0, ...(h > 0.955 ? ['#ffc8ff', 2.2] : r > 0.7 ? ['#3a0c4e', 0.7] : ['#08010e', 0.1]));
      }
      if (r > 0.9 && hash(x, y, 3) > 0.62) v.set(x, y, hash(x, y) > 0.5 ? 1 : -1, EDGE, 2);
    }
  return v.geo(0.055);
})();
const mat = voxMat(0.055, { bev: 0.3 });
const gates = [];
const to = vec3();

/**
 * Opens one at p that looks towards `dir`. It is 1.4 wide and 2 high at size 1, stays for `life` seconds and
 * shuts by itself. `shut()` closes it early. With `flat` it lies in the floor or hangs from the sky.
 */
export function gate(p, dir, { s = 1, life = 0.6, flat = false } = {}) {
  let g = gates.find((q) => !q.on);
  if (!g) {
    if (gates.length > 15) return null;
    g = { o: mesh(geo, mat) };
    g.o.castShadow = false;
    g.shut = () => (g.life = min(g.life, g.t + 0.12));
    gates.push(g);
    scene.add(g.o);
  }
  Object.assign(g, { on: true, t: 0, life, s, spin: 0 });
  g.o.position.copy(p);
  g.o.rotation.set(0, 0, 0);
  if (flat) g.o.rotation.x = Math.PI / 2;
  else g.o.lookAt(to.copy(p).add(dir));
  g.o.scale.setScalar(0.001);
  g.o.visible = true;
  g.flat = flat;
  return g;
}

export function stepGates(dt) {
  for (const g of gates) {
    if (!g.on) continue;
    g.t += dt;
    if (g.t > g.life) {
      g.on = g.o.visible = false;
      continue;
    }
    // a cut first, and then it is pulled open
    const a = min(1, g.t / 0.05),
      k = min(1, max0(g.t - 0.04) / 0.1, (g.life - g.t) / 0.12),
      w = abs(Math.sin(g.t * 31)) * 0.03;
    g.o.scale.set(g.s * (0.04 + (k * (2 - k) + w) * 0.96) * (g.flat ? 1.4 : 1), g.s * a, g.s);
  }
}
const max0 = (x) => Math.max(0, x);

export function clearGates() {
  for (const g of gates) g.on = g.o.visible = false;
}
