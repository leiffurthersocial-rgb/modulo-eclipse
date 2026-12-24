import * as THREE from 'three';
import { PARTICLE, burst } from './particles.js';
import { PI, abs, hash, hypot, min, rand, random, vec3 } from '../core/math.js';
import { Vox, voxMat } from '../render/voxels.js';
import { scene } from '../render/renderer.js';
import { sfx } from '../audio/sfx.js';
import { tmpMatrix, tmpQuat, tmpScale } from '../core/scratch.js';

// Crystals that burst from the ground, stand, then shatter
export const SPIKES = {};

{
  const add = (geo, mat, dust) => {
    const m = new THREE.InstancedMesh(geo, mat, 110);
    m.count = 0;
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    m.layers.enable(1);
    scene.add(m);
    return { m, dust, L: [] };
  };
  const mk = (A, B2, C, gl, dust) => {
    const v = new Vox();
    for (let y = 0; y < 18; y++) {
      const w = y < 5 ? 3 : y < 10 ? 2 : 1;
      for (let x = -w; x < w; x++)
        for (let z = -w; z < w; z++)
          if (w < 3 || abs(x + 0.5) + abs(z + 0.5) < 4.6)
            v.set(
              x,
              y,
              z,
              ...(hash(x, y, z) > 0.6 ? [A, gl] : hash(x, y, z) > 0.25 ? [B2, gl * 0.35] : [C, 0]),
            );
    }
    return add(v.geo(0.075), voxMat(0.075, { bev: 0, rough: 0.18, metal: 0.1, rim: A }), dust);
  };
  SPIKES.ice = mk('#d8fffa', '#7fe0e0', '#3f9cae', 0.9, 'ice');
  SPIKES.blood = mk('#ff5068', '#c01030', '#5c0416', 1.1, 'blood');
  SPIKES.grav = mk('#ffcf60', '#5a5048', '#2a2430', 1.2, 'dust');
  const sword = new Vox();
  for (let y = 0; y < 13; y++) sword.box(-1, y, 0, 0, y, 0, (x) => (x ? '#e8eef2' : '#6a7078'));
  sword
    .box(-2, 13, -1, 1, 13, 1, '#2a2c34')
    .box(-1, 14, 0, 0, 18, 0, (x, y) => (y % 2 ? '#7a1c22' : '#1a1a20'));
  SPIKES.sword = add(sword.geo(0.075), voxMat(0.075, { bev: 0, rough: 0.25, metal: 0.6 }), 'metal');
  SPIKES.iron = mk('#e8eef2', '#4a4e58', '#16171c', 0.25, 'metal');
  SPIKES.venom = mk('#ff9ae6', '#a02a90', '#2a1030', 1.1, 'venom');
  SPIKES.sun = mk('#fff4d0', '#ffd890', '#d89a4a', 1.6, 'sun');
  SPIKES.stone = mk('#66705f', '#454d47', '#262b28', 0.02, 'dust');
  SPIKES.glass = mk('#fff0ff', '#a89ae0', '#2a2748', 1, 'glass');
  SPIKES.bone = mk('#efe6cc', '#cfc19c', '#8a7a58', 0.12, 'dust');
  SPIKES.brass = mk('#fff6e0', '#a08a60', '#4a4450', 1, 'time');
}

export function spike(k, p, h = 1, o = {}) {
  const S = SPIKES[k];
  if (hypot(p.x, p.z) > 11) return;
  if (S.L.length >= 110) S.L.shift();
  const s = {
    p: p.clone(),
    h,
    t: 0,
    life: o.life || 1.6,
    q: new THREE.Quaternion()
      .setFromEuler(new THREE.Euler((o.tilt || 0) * rand(0.4, 1), 0, 0))
      .premultiply(tmpQuat.setFromAxisAngle(vec3(0, 1, 0), PI / 2 - (o.a ?? rand(6.3)))),
    w: o.w || rand(0.8, 1.2),
    g: o.g || 0.09,
  };
  S.L.push(s);
  return s;
}

export function stepSpikes(dt) {
  for (const k in SPIKES) {
    const S = SPIKES[k];
    let n = 0;
    for (let i = S.L.length; i--;) {
      const s = S.L[i];
      s.t += dt;
      if (s.t > s.life) {
        S.L.splice(i, 1);
        const q = vec3(0, s.h * 0.7, 0)
          .applyQuaternion(s.q)
          .add(s.p);
        burst(q, 7, PARTICLE[S.dust], 3, {
          size: 0.11,
          life: 0.7,
          grav: -10,
          r: 0.3 * s.h,
        });
        if (random() < 0.3) sfx.glass(0.12);
        continue;
      }
      const u = min(1, s.t / s.g),
        h = s.h * (1 - (1 - u) ** 3 * 1) * (u < 1 ? 1 : 1);
      tmpMatrix.compose(s.p, s.q, tmpScale.set(s.w * s.h * 0.8, h, s.w * s.h * 0.8));
      S.m.setMatrixAt(n++, tmpMatrix);
    }
    S.m.count = n;
    S.m.instanceMatrix.needsUpdate = true;
  }
}
