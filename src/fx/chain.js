import * as THREE from 'three';
import { PI, abs, floor, max, sin, vec3 } from '../core/math.js';
import { tmp, tmpMatrix, tmpQuat, tmpScale } from '../core/scratch.js';
import { scene } from '../render/renderer.js';
import { Vox, voxMat } from '../render/voxels.js';
// Iron chain, link by link, between any two points
const LN = 420;
const links = [];
const Y = vec3(0, 1, 0);
let iron;

function build() {
  const v = new Vox();
  for (let y = -5; y < 5; y++)
    for (let x = -3; x < 3; x++) {
      const e = abs(x + 0.5) > 2 || abs(y + 0.5) > 4,
        corner = abs(x + 0.5) > 2 && abs(y + 0.5) > 4;
      if (!e || corner) continue;
      const hot = abs(x + 0.5) > 2 && abs(y + 0.5) < 2;
      v.box(x, y, -1, x, y, 0, hot ? '#8a7cff' : y % 2 ? '#8a8ea4' : '#5a5d70', hot ? 1.1 : 0.05);
    }
  iron = new THREE.InstancedMesh(v.geo(0.1), voxMat(0.1, { rough: 0.35, metal: 0.5, rim: '#4038a0' }), LN);
  iron.count = 0;
  iron.frustumCulled = false;
  iron.castShadow = true;
  iron.layers.enable(1);
  scene.add(iron);
}

/** Draws a chain from a to b, for this frame or for `life` seconds. `sag` lets it hang, `size` 1 is a man's. */
export const chain = (a, b, { sag = 0, size = 0.3, life = 0 } = {}) => {
  links.push({ a: a.clone(), b: b.clone(), sag, size, life, t: 0 });
};

export function ageChains(dt) {
  for (let i = links.length; i--;) if ((links[i].t += dt) >= links[i].life) links.splice(i, 1);
}

export function clearChains() {
  links.length = 0;
}

export function stepChains() {
  if (!iron) {
    if (!links.length) return;
    build();
  }
  let n = 0;
  for (const { a, b, sag, size, life, t } of links) {
    const L = a.distanceTo(b),
      k = max(1, floor(L / (size * 0.78))),
      // one that has been let go falls as it fades
      loose = life ? sag + (t / life) ** 2 * 1.2 : sag;
    for (let i = 0; i < k && n < LN; i++) {
      const u = (i + 0.5) / k,
        w = 1 / k;
      from.lerpVectors(a, b, u - w / 2).y -= sin((u - w / 2) * PI) * loose;
      to.lerpVectors(a, b, u + w / 2).y -= sin((u + w / 2) * PI) * loose;
      tmp.copy(from).lerp(to, 0.5);
      to.sub(from);
      const l = to.length() || 1;
      tmpQuat.setFromUnitVectors(Y, to.multiplyScalar(1 / l));
      // every other one lies across
      if (i % 2) tmpQuat.multiply(quarter);
      const s = size * (life ? 1 - (t / life) ** 3 * 0.7 : 1);
      iron.setMatrixAt(n++, tmpMatrix.compose(tmp, tmpQuat, tmpScale.set(s, max(s, l * 1.22), s)));
    }
  }
  iron.count = n;
  iron.instanceMatrix.needsUpdate = true;
}
const from = vec3(),
  to = vec3(),
  quarter = new THREE.Quaternion().setFromAxisAngle(Y, PI / 2);
