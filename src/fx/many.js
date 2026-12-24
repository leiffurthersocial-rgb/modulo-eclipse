import * as THREE from 'three';
import { scene } from '../render/renderer.js';
// A crowd of the same small thing: bones, birds, stalks. Kits place every one of them themselves, each frame.
const o = new THREE.Object3D();

/** `put(i, position, rotation, scale)` places one, `count` says how many are shown, `hide()` puts them away. */
export function many(geo, mat, n, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.count = 0;
  m.frustumCulled = false;
  m.castShadow = shadow;
  m.receiveShadow = true;
  m.layers.enable(1);
  m.size = n;
  scene.add(m);
  m.put = (i, p, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => {
    if (i >= n) return;
    o.position.copy(p);
    o.rotation.set(x, y, z, 'YXZ');
    o.scale.set(max0(sx), max0(sy), max0(sz));
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.instanceMatrix.needsUpdate = true;
  };
  /** Points the thing's +Z at `to`. */
  m.aim = (i, p, to, s = 1, long = s) => {
    if (i >= n) return;
    o.position.copy(p);
    o.scale.set(max0(s), max0(s), max0(long));
    o.lookAt(to);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.instanceMatrix.needsUpdate = true;
  };
  m.hide = () => (m.count = 0);
  return m;
}
const max0 = (x) => Math.max(1e-4, x);
