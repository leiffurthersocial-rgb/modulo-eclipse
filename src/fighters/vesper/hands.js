import * as THREE from 'three';
import { LIGHT } from '../../fx/elements.js';
import { PARTICLE, puff } from '../../fx/particles.js';
import { Vox, mesh, voxMat } from '../../render/voxels.js';
import { abs, hash, hypot, max, noise } from '../../core/math.js';
import { scene } from '../../render/renderer.js';

export const hands = [];

{
  const m = () => voxMat(0.17, { rim: '#8a30ff', rough: 0.5 }),
    c = (x, y, z) => {
      const n = noise(x * 0.5 + z, y * 0.45 + z * 0.5);
      return abs(n - 0.5) < 0.05 ? ['#a040ff', 3] : hash(x, y, z) > 0.7 ? '#1c1328' : '#0e0915';
    };
  const palm = new Vox();
  palm
    .cb(12, -26, -1, 8, (x, y, z) =>
      hypot((x + 0.5) / (5.5 + max(0, -y - 14) * 0.12), (z + 0.5) / 3.9) < 1.05 ? c(x, y, z) : undefined,
    )
    .cb(14, 0, 13, 6, c)
    .round(14, 0, 13, 6);
  const fg = (l, w) => {
    const f = new Vox();
    f.cb(w, 0, l, w, c).round(w, 0, l, w);
    return f;
  };
  const tip = new Vox();
  tip.cb(4, 0, 4, 4, c).cb(2, 5, 8, 2, '#d8c8ff', 0.8);
  const gp = palm.geo(0.17),
    g1 = fg(7, 4).geo(0.17),
    g2 = fg(6, 4).geo(0.17),
    g3 = tip.geo(0.17);
  for (let i = 0; i < 3; i++) {
    const mt = m(),
      r = new THREE.Group(),
      J = [];
    r.add(mesh(gp, mt));
    const s = 0.17;
    const fin = (x, y, z, ry, rz) => {
      let p = new THREE.Group();
      p.position.set(x * s, y * s, z * s);
      p.rotation.set(0, ry, rz);
      r.add(p);
      const q = [];
      [g1, g2, g3].forEach((g, k) => {
        const j = new THREE.Group();
        if (k) j.position.y = [0, 8, 7][k] * s;
        j.add(mesh(g, mt));
        p.add(j);
        p = j;
        q.push(j);
      });
      J.push(q);
    };
    fin(-5.4, 13, 0, 0, 0.14);
    fin(-1.8, 14, 0, 0, 0.04);
    fin(1.8, 14, 0, 0, -0.04);
    fin(5.4, 13, 0, 0, -0.14);
    fin(8, 4, 1, -0.9, -0.85);
    r.visible = false;
    scene.add(r);
    hands.push({
      r,
      m: mt,
      show(p, yaw, k = 1) {
        r.visible = true;
        r.position.set(p.x, -3.2, p.z);
        r.rotation.y = yaw;
        r.scale.setScalar(k);
        mt.u.uDis.value = 0;
        this.off = flatOff(yaw, k);
      },
      y(v) {
        r.position.y = v - 1.2;
        r.position.x = this.p0?.x ?? r.position.x;
      },
      curl(t) {
        J.forEach((q, i) =>
          q.forEach((j, k) => (j.rotation.x = (i == 4 ? 0.7 : 1) * t * [1.0, 1.5, 1.1][k])),
        );
      },
      fade(t) {
        mt.u.uDis.value = t;
        mt.u.uDisC.value.setRGB(...LIGHT.shade);
      },
      hide() {
        r.visible = false;
      },
    });
  }
}

function flatOff() {
  return 0;
}

export const eyes = (p, s) => {
  for (const q of [-1, 1]) puff(p.x + q * s, p.y, p.z, 0, 0, 0, 0.09, 0.13, PARTICLE.shade, 0, 0);
};
