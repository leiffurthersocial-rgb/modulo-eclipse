import { sim } from '../../core/sim.js';
import * as THREE from 'three';
import { PARTICLE, puff } from '../../fx/particles.js';
import { Vox, mesh, voxMat } from '../../render/voxels.js';
import { floor, hash, max, min, rand, random, sin } from '../../core/math.js';
import { scene } from '../../render/renderer.js';

export const dragon = {};

{
  const D = new Vox(),
    R = '#c62a06',
    Y = '#ff9a2e',
    Dk = '#4a1208';
  D.cb(10, -3, 3, 14, (x, y, z) => (hash(x, y, z) > 0.5 ? R : '#e0500f'), 0.8, 0)
    .round(10, -3, 3, 14)
    .cb(6, -2, 1, 12, '#e0500f', 0.8, 12)
    .cb(8, -5, -4, 12, Dk, 0, 10)
    .cb(6, -3, -3, 10, Y, 4, 10);
  for (const s of [-1, 1]) {
    const X = (x) => (s < 0 ? -1 - x : x);
    D.box(min(X(3), X(4)), 2, 4, max(X(3), X(4)), 3, 6, '#fff6d0', 9);
    for (let i = 0; i < 13; i++)
      for (let a = 0; a < 2; a++)
        D.set(X(3 + (i >> 2)), 4 + floor(i * 0.62) + a, -3 - i, i > 9 ? Y : Dk, i > 9 ? 4 : 0);
    D.box(min(X(2), X(2)), -2, 14, X(2), -4, 17, '#fff0d8');
    for (let i = 0; i < 5; i++) D.set(X(2), -3 - (i % 2), 8 + i * 2, '#fff0d8');
    D.box(min(X(5), X(6)), -1, -6, max(X(5), X(6)), 1, -3, Y, 4);
  }
  D.box(-2, -3, 14, -2, -4, 17, '#fff0d8').box(1, -3, 14, 1, -4, 17, '#fff0d8');
  for (let i = 0; i < 7; i++) D.box(-1, 4, -6 + i * 2, 0, 5 + (i % 2), -6 + i * 2, Y, 4);
  const T = new Vox();
  T.cb(8, -4, 3, 6, (x, y, z) => (y < -2 ? [Y, 1.1] : (x + z + y) % 3 == 0 ? [Dk, 0] : [R, 0.9]))
    .round(8, -4, 3, 6)
    .box(-1, 4, -2, 0, 6, 0, Y, 2.4)
    .cb(10, -1, 0, 2, Y, 1.4);
  const m = voxMat(0.14, { bev: 0, glow: 1.15 });
  dragon.h = mesh(D.geo(0.14), m);
  dragon.h.visible = false;
  scene.add(dragon.h);
  dragon.n = 58;
  const g = T.geo(0.14);
  dragon.b = new THREE.InstancedMesh(g, m, dragon.n);
  dragon.b.castShadow = true;
  dragon.b.visible = false;
  dragon.b.frustumCulled = false;
  dragon.b.layers.enable(1);
  scene.add(dragon.b);
  dragon.set = (f, u) => {
    const p = f(u),
      q = f(u + 0.012);
    dragon.h.visible = dragon.b.visible = true;
    dragon.h.position.copy(p);
    dragon.h.lookAt(q);
    dragon.h.scale.setScalar(1.15);
    const o = new THREE.Object3D();
    for (let i = 0; i < dragon.n; i++) {
      const w = u - 0.012 - i * 0.0088;
      f(w, o.position);
      o.position.y += sin(i * 0.5 - sim.time * 7) * 0.12;
      o.lookAt(f(w + 0.01));
      const k = i < 4 ? 0.8 : 0.95 * (1 - i / dragon.n) ** 0.55 + 0.1;
      o.scale.set(k, k, k * 1.1);
      o.updateMatrix();
      dragon.b.setMatrixAt(i, o.matrix);
      if (random() < 0.5) {
        const s = o.position;
        if (s.y > -0.5)
          puff(
            s.x + rand(-0.5, 0.5) * k,
            s.y + rand(0.5) * k,
            s.z + rand(-0.5, 0.5) * k,
            rand(-0.7, 0.7),
            rand(1, 3),
            rand(-0.7, 0.7),
            rand(0.3, 0.8),
            rand(0.12, 0.32),
            PARTICLE.fire,
            2,
          );
      }
    }
    dragon.b.instanceMatrix.needsUpdate = true;
    return p;
  };
  dragon.hide = () => (dragon.h.visible = dragon.b.visible = false);
}
