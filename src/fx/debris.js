import * as THREE from 'three';
import { FLOOR_RADIUS } from '../world/floor.js';
import { PI, abs, clamp, color, cos, exp, hypot, max, pick, rand, random, sin, vec3 } from '../core/math.js';
import { attractor } from './particles.js';
import { boxG } from './instancing.js';
import { camera, scene } from '../render/renderer.js';
import { screen } from '../render/screen.js';
import { tmp, tmpEuler, tmpMatrix, tmpQuat, tmpScale } from '../core/scratch.js';

// Stone chunks with real weight
export const DN = 900;
export const debris = [];

export const debrisMesh = new THREE.InstancedMesh(
  boxG,
  new THREE.MeshStandardMaterial({ roughness: 0.8 }),
  DN,
);

debrisMesh.castShadow = debrisMesh.receiveShadow = true;
debrisMesh.frustumCulled = false;
debrisMesh.layers.enable(1);
debrisMesh.setColorAt(0, color(0));
scene.add(debrisMesh);
const STONE = ['#4b434d', '#5d525a', '#8d7a70', '#3a2f38'].map(color);

/** What the arena is made of decides what flies about in it. */
export function quarry(f) {
  [f.pave, f.pave, f.band, f.joint].forEach((c, i) => STONE[i].set(c).multiplyScalar(i == 1 ? 1.3 : 1));
}

export function rubble(p, n, sp = 6, up = 7, size = 0.22) {
  for (let i = 0; i < n; i++) {
    if (debris.length >= DN) debris.shift();
    const a = random() * PI * 2,
      q = sp * (0.2 + random());
    debris.push({
      p: vec3(p.x + cos(a) * 0.3, max(p.y, 0.1), p.z + sin(a) * 0.3),
      v: vec3(cos(a) * q, up * (0.3 + random()), sin(a) * q),
      r: [random() * 6, random() * 6, random() * 6],
      w: rand(-9, 9),
      s: size * (0.3 + random() * random() * 1.3),
      t: 0,
      l: rand(3, 7),
      c: pick(STONE),
    });
  }
}

/** Loose stones jump away from a blast. */
export function shove(p, r, f) {
  for (const d of debris) {
    const x = d.p.x - p.x,
      z = d.p.z - p.z,
      l = hypot(x, z) + 0.3;
    if (l > r) continue;
    const k = (f * (1 - l / (r + 0.3))) / l;
    d.v.x += x * k;
    d.v.y += f * 0.6 * (1 - l / (r + 0.3));
    d.v.z += z * k;
    d.w += rand(-6, 6);
  }
}

export function stepDeb(dt) {
  let n = 0;
  for (let i = debris.length; i--;) {
    const d = debris[i];
    d.t += dt;
    if (d.t > d.l || d.p.y < -25) {
      debris.splice(i, 1);
      continue;
    }
    if (attractor.on) {
      tmp.copy(attractor.p).sub(d.p);
      const r = tmp.length() + 0.6;
      if (screen.hole && r < screen.hole.r + 0.7) d.t = 99;
      d.v.addScaledVector(tmp, (attractor.on * 70 * dt) / r);
      d.v.x -= (tmp.z * attractor.on * 22 * dt) / r;
      d.v.z += (tmp.x * attractor.on * 22 * dt) / r;
      d.v.multiplyScalar(exp(-dt * 1.4));
      d.t -= dt * 0.7;
    } else d.v.y -= 20 * dt;
    d.p.addScaledVector(d.v, dt);
    const h = d.s * 0.45;
    if (d.p.y < h && d.p.y > -1.5 && hypot(d.p.x, d.p.z) < FLOOR_RADIUS) {
      d.p.y = h;
      d.v.y = abs(d.v.y) > 1 ? abs(d.v.y) * 0.36 : 0;
      d.v.x *= 0.7;
      d.v.z *= 0.7;
      d.w *= 0.5;
    }
    d.r[0] += d.w * dt;
    d.r[2] += d.w * 0.7 * dt;
    const k = d.s * clamp((d.l - d.t) * 2) * clamp((d.p.distanceTo(camera.position) - 0.7) / 2);
    tmpMatrix.compose(d.p, tmpQuat.setFromEuler(tmpEuler.set(...d.r)), tmpScale.set(k, k, k));
    debrisMesh.setMatrixAt(n, tmpMatrix);
    debrisMesh.setColorAt(n++, d.c);
  }
  debrisMesh.count = n;
  debrisMesh.instanceMatrix.needsUpdate = debrisMesh.instanceColor.needsUpdate = true;
}
